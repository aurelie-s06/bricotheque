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

  /**
   * Every missing part of a member, one line per part and colour (the
   * counts of the sets added up), sorted by colour then by name
   */
  static async missingDetails(userId: number) {
    const rows = await db
      .from('user_missing_parts')
      .join('user_sets', 'user_sets.id', 'user_missing_parts.user_set_id')
      .join('set_parts', 'set_parts.id', 'user_missing_parts.set_part_id')
      .where('user_sets.user_id', userId)
      .where('user_sets.status', 'owned')
      .groupBy(
        'set_parts.part_num',
        'set_parts.color_id',
        'set_parts.part_name',
        'set_parts.color_name',
        'set_parts.color_rgb',
        'set_parts.is_trans',
        'set_parts.bricklink_part',
        'set_parts.bricklink_color'
      )
      .select(
        'set_parts.part_num as partNum',
        'set_parts.color_id as colorId',
        'set_parts.part_name as name',
        'set_parts.color_name as colorName',
        'set_parts.color_rgb as colorRgb',
        'set_parts.is_trans as isTrans',
        'set_parts.bricklink_part as bricklinkPart',
        'set_parts.bricklink_color as bricklinkColor'
      )
      .max('set_parts.img_url as imgUrl')
      .sum('user_missing_parts.quantity as quantity')
      .orderBy('set_parts.color_name')
      .orderBy('set_parts.part_name')
    return rows.map((row) => ({
      partNum: String(row.partNum),
      colorId: Number(row.colorId),
      name: String(row.name),
      colorName: String(row.colorName),
      colorRgb: row.colorRgb as string | null,
      isTrans: Boolean(row.isTrans),
      imgUrl: row.imgUrl as string | null,
      quantity: Number(row.quantity),
      buyUrl: brickLinkPartUrl({
        bricklinkPart: row.bricklinkPart,
        partNum: String(row.partNum),
        bricklinkColor: row.bricklinkColor === null ? null : Number(row.bricklinkColor),
      }),
    }))
  }

  /**
   * A part found or received: no longer missing in any set of the
   * collection. Returns how many parts it removes.
   */
  static async removeFound(userId: number, partNum: string, colorId: number) {
    const rows = await db
      .from('user_missing_parts')
      .join('user_sets', 'user_sets.id', 'user_missing_parts.user_set_id')
      .join('set_parts', 'set_parts.id', 'user_missing_parts.set_part_id')
      .where('user_sets.user_id', userId)
      .where('user_sets.status', 'owned')
      .where('set_parts.part_num', partNum)
      .where('set_parts.color_id', colorId)
      .select('user_missing_parts.id', 'user_missing_parts.quantity')
    if (rows.length === 0) return 0
    await UserMissingPart.query()
      .whereIn(
        'id',
        rows.map((row) => row.id)
      )
      .delete()
    return rows.reduce((sum, row) => sum + Number(row.quantity), 0)
  }

  /** Number of parts missing in one set of a collection */
  static async missingCount(userSetId: number) {
    const rows = await db
      .from('user_missing_parts')
      .where('user_set_id', userSetId)
      .sum('quantity as total')
    return Number(rows[0]?.total ?? 0)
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
 * BrickLink page of a part, on the colour when it is known, opened on the
 * "For Sale" tab: where to buy it.
 */
export function brickLinkPartUrl(line: {
  bricklinkPart: string | null
  partNum: string
  bricklinkColor: number | null
}) {
  const id = encodeURIComponent(line.bricklinkPart ?? line.partNum)
  const base = `https://www.bricklink.com/v2/catalog/catalogitem.page?P=${id}`
  return line.bricklinkColor === null
    ? `${base}#T=S`
    : `${base}&idColor=${line.bricklinkColor}#T=S&C=${line.bricklinkColor}`
}

/** One part and colour of a wanted list, the counts of every set added up */
export type WantedItem = { id: string; color: number; quantity: number }

/**
 * The missing lines merged per part and BrickLink colour. Lines without a
 * BrickLink colour cannot be ordered there: counted apart.
 */
export function wantedItems(lines: WantedLine[]) {
  const items = new Map<string, WantedItem>()
  let skipped = 0
  for (const line of lines) {
    const id = line.bricklinkPart ?? line.partNum
    if (line.bricklinkColor === null) {
      skipped += Number(line.quantity)
      continue
    }
    const key = `${id}|${line.bricklinkColor}`
    const known = items.get(key)
    if (known) known.quantity += Number(line.quantity)
    else items.set(key, { id, color: line.bricklinkColor, quantity: Number(line.quantity) })
  }
  return { items: [...items.values()], skipped }
}

/** BrickLink wanted list (Want › Upload): one ITEM per part and colour */
export function brickLinkXml(lines: WantedLine[]) {
  const { items, skipped } = wantedItems(lines)
  const body = items
    .map(
      (item) =>
        `  <ITEM><ITEMTYPE>P</ITEMTYPE><ITEMID>${escapeXml(item.id)}</ITEMID>` +
        `<COLOR>${item.color}</COLOR><MINQTY>${item.quantity}</MINQTY></ITEM>`
    )
    .join('\n')
  return { xml: `<INVENTORY>\n${body}\n</INVENTORY>\n`, items: items.length, skipped }
}
