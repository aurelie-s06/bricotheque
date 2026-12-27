import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import type BrickSet from '#models/brick_set'
import SetPart from '#models/set_part'
import UserMissingPart from '#models/user_missing_part'
import type UserSet from '#models/user_set'

/** One line of a set inventory, as the parts list needs it */
export type PartLine = {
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

/** One wanted list line: what BrickLink needs to find the part */
export type WantedLine = {
  bricklinkPart: string | null
  partNum: string
  bricklinkColor: number | null
  quantity: number
}

/**
 * Parts inventory of the sets. The lists come from the Rebrickable files
 * of the nightly update (SetPartsImporter): the Rebrickable API does not
 * answer the server. A set asked for on the site waits for the next night;
 * the sets of the collections are filled without asking.
 */
export default class SetInventory {
  /** Puts the set on the list of the next night (nothing when already filled) */
  static async request(set: BrickSet) {
    if (set.partsFetchedAt || set.partsRequestedAt) return
    set.partsRequestedAt = DateTime.now()
    await set.save()
  }

  /** The lines of a set, sorted by colour then by name */
  static lines(setId: number) {
    return SetPart.query().where('set_id', setId).orderBy('color_name').orderBy('part_name')
  }

  /** set_part_id → number missing, for one set of a collection */
  static async missingOf(entry: UserSet) {
    const rows = await UserMissingPart.query().where('user_set_id', entry.id)
    return Object.fromEntries(rows.map((row) => [row.setPartId, row.quantity]))
  }

  /**
   * Replaces the missing parts of a set of the collection. Lines of other
   * sets are ignored; a count is capped at what the copies hold.
   */
  static async saveMissing(entry: UserSet, counts: Record<string, number>) {
    const lines = await SetPart.query().where('set_id', entry.setId).select('id', 'quantity')
    const max = new Map(lines.map((line) => [line.id, line.quantity * entry.quantity]))
    const rows = Object.entries(counts).flatMap(([id, count]) => {
      const limit = max.get(Number(id))
      const quantity = Math.min(Math.floor(count), limit ?? 0)
      return limit && quantity > 0 ? [{ userSetId: entry.id, setPartId: Number(id), quantity }] : []
    })
    await db.transaction(async (trx) => {
      await UserMissingPart.query({ client: trx }).where('user_set_id', entry.id).delete()
      if (rows.length > 0) await UserMissingPart.createMany(rows, { client: trx })
    })
    return rows.reduce((sum, row) => sum + row.quantity, 0)
  }

  /** Missing lines of some sets of one member (all of them by default) */
  static async wanted(userId: number, userSetId?: number): Promise<WantedLine[]> {
    const query = db
      .from('user_missing_parts')
      .join('user_sets', 'user_sets.id', 'user_missing_parts.user_set_id')
      .join('set_parts', 'set_parts.id', 'user_missing_parts.set_part_id')
      .where('user_sets.user_id', userId)
      .where('user_sets.status', 'owned')
      .select(
        'set_parts.bricklink_part as bricklinkPart',
        'set_parts.part_num as partNum',
        'set_parts.bricklink_color as bricklinkColor',
        'user_missing_parts.quantity as quantity'
      )
    if (userSetId) query.where('user_sets.id', userSetId)
    return query
  }

  /** Sets of the collection with missing parts: set id → number of parts */
  static async missingBySet(userId: number) {
    const rows = await db
      .from('user_missing_parts')
      .join('user_sets', 'user_sets.id', 'user_missing_parts.user_set_id')
      .where('user_sets.user_id', userId)
      .where('user_sets.status', 'owned')
      .groupBy('user_sets.set_id')
      .select('user_sets.set_id as setId')
      .sum('user_missing_parts.quantity as total')
    return new Map(rows.map((row) => [Number(row.setId), Number(row.total)]))
  }
}

/**
 * Rebrickable gives one line per part and colour, plus the spare parts and
 * the minifig parts on lines of their own: the spare parts are left out
 * (they are extras) and the rest is added up.
 */
export function mergeLines(raw: PartLine[]) {
  const merged = new Map<string, PartLine>()
  for (const line of raw) {
    if (line.isSpare) continue
    const key = `${line.partNum}|${line.colorId}`
    const known = merged.get(key)
    if (known) known.quantity += line.quantity
    else merged.set(key, { ...line })
  }
  return [...merged.values()]
}

const escapeXml = (value: string) => value.replace(/[<>&'"]/g, (char) => `&#${char.charCodeAt(0)};`)

/**
 * BrickLink wanted list (Want › Upload): one ITEM per part and colour.
 * Lines without a BrickLink colour cannot be ordered there: counted apart.
 */
export function brickLinkXml(lines: WantedLine[]) {
  const items = new Map<string, { id: string; color: number; quantity: number }>()
  let skipped = 0
  for (const line of lines) {
    const id = line.bricklinkPart ?? line.partNum
    if (line.bricklinkColor === null) {
      skipped += line.quantity
      continue
    }
    const key = `${id}|${line.bricklinkColor}`
    const known = items.get(key)
    if (known) known.quantity += line.quantity
    else items.set(key, { id, color: line.bricklinkColor, quantity: line.quantity })
  }
  const body = [...items.values()]
    .map(
      (item) =>
        `  <ITEM><ITEMTYPE>P</ITEMTYPE><ITEMID>${escapeXml(item.id)}</ITEMID>` +
        `<COLOR>${item.color}</COLOR><MINQTY>${item.quantity}</MINQTY></ITEM>`
    )
    .join('\n')
  return { xml: `<INVENTORY>\n${body}\n</INVENTORY>\n`, items: items.size, skipped }
}
