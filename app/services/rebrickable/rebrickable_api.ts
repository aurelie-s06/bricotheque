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

/** Error that makes further calls pointless (wrong key, quota) */
export class RebrickableStop extends Error {}

/** Rebrickable asks for about one call per second */
const MIN_GAP_MS = 1100
const TIMEOUT_MS = 15_000

export default class RebrickableApi implements RebrickablePictures {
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

  /** One call at a time, spaced out, whatever the number of workers */
  #turn() {
    const turn = this.#queue
    this.#queue = turn.then(
      () => new Promise((resolve) => setTimeout(resolve, RebrickableApi.gapMs))
    )
    return turn
  }
}
