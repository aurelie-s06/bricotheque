/**
 * Rebrickable API v3 (free key: https://rebrickable.com/users/<you>/settings/#api).
 * Only used to find the real address of a picture: the CSV files give an address built from
 * the number, which does not exist for the pictures added under another name. The API gives
 * the address shown on rebrickable.com.
 */
export type PictureKind = 'sets' | 'minifigs'

/** What the picture check needs from Rebrickable; replaced by a fake in the tests */
export interface RebrickablePictures {
  /** The picture address, or null when Rebrickable has none */
  picture(kind: PictureKind, number: string): Promise<string | null>
}

/** One line of a set inventory, as the parts list needs it */
export type RebrickablePartLine = {
  partNum: string
  partName: string
  imgUrl: string | null
  colorId: number
  colorName: string
  colorRgb: string | null
  isTrans: boolean
  elementId: string | null
  bricklinkPart: string | null
  bricklinkColor: number | null
  quantity: number
  isSpare: boolean
}

/** What the parts list needs from Rebrickable; replaced by a fake in the tests */
export interface RebrickableParts {
  /** Every line of the set, minifig parts included; [] when the set is unknown */
  setParts(setNum: string): Promise<RebrickablePartLine[]>
}

/** Error that makes further calls pointless (wrong key, quota) */
export class RebrickableStop extends Error {}

/** Rebrickable asks for about one call per second */
const MIN_GAP_MS = 1100
const TIMEOUT_MS = 15_000

export default class RebrickableApi implements RebrickablePictures, RebrickableParts {
  #key: string
  #queue: Promise<void> = Promise.resolve()

  /** Replaced in the tests */
  static fetcher: typeof fetch = (input, init) => fetch(input, init)
  /** Replaced in the tests */
  static gapMs = MIN_GAP_MS

  constructor(key: string) {
    if (!key) throw new Error('REBRICKABLE_API_KEY manquante dans .env')
    this.#key = key
  }

  async picture(kind: PictureKind, number: string) {
    await this.#turn()
    let response: Response
    try {
      response = await RebrickableApi.fetcher(
        `https://rebrickable.com/api/v3/lego/${kind}/${encodeURIComponent(number)}/`,
        {
          headers: { Authorization: `key ${this.#key}`, Accept: 'application/json' },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        }
      )
    } catch {
      return null
    }
    if (response.status === 404) return null
    if ([401, 403, 429].includes(response.status)) {
      throw new RebrickableStop(`Rebrickable a répondu ${response.status}`)
    }
    if (!response.ok) return null
    const body = (await response.json().catch(() => null)) as { set_img_url?: unknown } | null
    const url = typeof body?.set_img_url === 'string' ? body.set_img_url : ''
    return url.startsWith('https://') ? url : null
  }

  async setParts(setNum: string) {
    const lines: RebrickablePartLine[] = []
    let url: string | null =
      `https://rebrickable.com/api/v3/lego/sets/${encodeURIComponent(setNum)}/parts/` +
      '?page_size=1000&inc_part_details=1&inc_minifig_parts=1'
    // A big set has a few pages of 1 000 lines; the limit guards against a loop
    for (let page = 0; url && page < 30; page++) {
      if (!url.startsWith('https://rebrickable.com/')) break
      await this.#turn()
      const response = await RebrickableApi.fetcher(url, {
        headers: { Authorization: `key ${this.#key}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      if (response.status === 404) return []
      if (!response.ok) throw new RebrickableStop(`Rebrickable a répondu ${response.status}`)
      const body = (await response.json()) as { next?: unknown; results?: unknown }
      if (Array.isArray(body.results)) {
        for (const result of body.results) {
          const line = parsePartLine(result)
          if (line) lines.push(line)
        }
      }
      url = typeof body.next === 'string' ? body.next : null
    }
    return lines
  }

  /** One call at a time, spaced out, whatever the number of workers */
  #turn() {
    const turn = this.#queue
    this.#queue = turn.then(
      () => new Promise((resolve) => setTimeout(resolve, RebrickableApi.gapMs))
    )
    return turn
  }
}

const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null)

/** One result of /sets/{set_num}/parts/, or null when it is unusable */
export function parsePartLine(raw: unknown): RebrickablePartLine | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, any>
  const part = item.part ?? {}
  const color = item.color ?? {}
  const partNum = text(part.part_num)
  const quantity = Number(item.quantity)
  if (!partNum || typeof color.id !== 'number' || !Number.isInteger(quantity) || quantity < 1) {
    return null
  }
  const brickLinkPart = Array.isArray(part.external_ids?.BrickLink)
    ? text(part.external_ids.BrickLink[0])
    : null
  const brickLinkColor = color.external_ids?.BrickLink?.ext_ids?.[0]
  const rgb = text(color.rgb)
  const img = text(part.part_img_url)
  return {
    partNum,
    partName: text(part.name) ?? partNum,
    imgUrl: img?.startsWith('https://') ? img : null,
    colorId: color.id,
    colorName: text(color.name) ?? '?',
    colorRgb: rgb && /^[0-9a-f]{6}$/i.test(rgb) ? rgb.toUpperCase() : null,
    isTrans: color.is_trans === true,
    elementId: text(item.element_id),
    bricklinkPart: brickLinkPart,
    bricklinkColor: typeof brickLinkColor === 'number' ? brickLinkColor : null,
    quantity,
    isSpare: item.is_spare === true,
  }
}
