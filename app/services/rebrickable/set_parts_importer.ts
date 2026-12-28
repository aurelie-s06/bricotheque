import { readFile } from 'node:fs/promises'
import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import { readCsv } from '#services/rebrickable/csv'
import {
  downloadDump,
  dumpIsFresh,
  dumpPath,
  type RebrickableDump,
} from '#services/rebrickable/dumps'
import { emptyStats, nowForSql, type ImportStats } from '#services/rebrickable/bulk'
import { toInteger } from '#services/rebrickable/parsing'
import { mergeLines, type PartLine } from '#services/parts/set_inventory'

/** Sets filled per night at most (the rest waits for the next nights) */
export const PARTS_PER_NIGHT = 3000
/** Lists filled ahead each night, before anyone asks for them */
export const PARTS_AHEAD_PER_NIGHT = 20

export type PartsDumps = {
  inventories: string
  inventoryMinifigs: string
  inventoryParts: string
  colors: string
  parts: string
}

/** Files read for the parts lists */
export const PARTS_DUMPS: RebrickableDump[] = [
  'inventories',
  'inventory_minifigs',
  'inventory_parts',
  'colors',
  'parts',
]

/** Where the nightly update keeps the Rebrickable files */
export const DUMPS_DIRECTORY = 'tmp/rebrickable'

/** A list asked for on the site reuses the files of the last nights */
const ON_DEMAND_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

export function partsDumps(directory: string): PartsDumps {
  return {
    inventories: dumpPath(directory, 'inventories'),
    inventoryMinifigs: dumpPath(directory, 'inventory_minifigs'),
    inventoryParts: dumpPath(directory, 'inventory_parts'),
    colors: dumpPath(directory, 'colors'),
    parts: dumpPath(directory, 'parts'),
  }
}

type Target = { id: number; setNum: string }

/** One list at a time on the site: reading the files takes a few seconds */
let running: Promise<unknown> = Promise.resolve()
type RawLine = {
  partNum: string
  colorId: number
  quantity: number
  isSpare: boolean
  imgUrl: string | null
}

/** Rebrickable colour id → BrickLink colour id (fetched once from the API) */
async function brickLinkColors() {
  const file = app.makePath('database/data/bricklink_colors.json')
  const map = JSON.parse(await readFile(file, 'utf8')) as Record<string, number>
  return new Map(Object.entries(map).map(([id, bl]) => [Number(id), bl]))
}

/**
 * Parts lists of the sets, from the Rebrickable files: only for the sets
 * asked for on the site and the sets of the members' collections (all of
 * them would weigh too much in the database). Minifig parts are included,
 * spare parts left out. A list is kept once filled.
 *
 * - inventories.csv: id, version, set_num (a set or a minifig)
 * - inventory_minifigs.csv: minifigs of an inventory
 * - inventory_parts.csv: inventory_id, part_num, color_id, quantity, is_spare, img_url
 * - colors.csv, parts.csv: names
 */
export default class SetPartsImporter {
  /** Replaced in the tests */
  static directory = () => app.makePath(DUMPS_DIRECTORY)
  /** Replaced in the tests */
  static download = downloadDump

  /**
   * Sets waiting for their list (asked for on the site, then in a
   * collection), plus a few filled ahead so that "See the parts list"
   * opens at once: the wishlists first, then the latest and biggest sets.
   */
  static async pending(limit = PARTS_PER_NIGHT, ahead = PARTS_AHEAD_PER_NIGHT): Promise<Target[]> {
    const waiting = await this.#waiting(limit)
    if (ahead <= 0) return waiting
    const extra: Target[] = await db
      .from('sets')
      .whereNull('parts_fetched_at')
      .where('num_parts', '>', 0)
      .where('kind', 'set')
      .whereNotIn(
        'id',
        waiting.map((set) => set.id)
      )
      .select('id', 'set_num as setNum')
      .select(
        db.raw(
          "(SELECT COUNT(*) FROM user_sets WHERE user_sets.set_id = sets.id AND user_sets.status <> 'owned') as wanted"
        )
      )
      .orderBy('wanted', 'desc')
      .orderByRaw('`year` IS NULL')
      .orderBy('year', 'desc')
      .orderBy('num_parts', 'desc')
      .orderBy('id')
      .limit(ahead)
    return [...waiting, ...extra.map(({ id, setNum }) => ({ id, setNum }))]
  }

  static #waiting(limit: number): Promise<Target[]> {
    return db
      .from('sets')
      .whereNull('parts_fetched_at')
      .where((query) =>
        query
          .whereNotNull('parts_requested_at')
          .orWhereIn('id', db.from('user_sets').where('status', 'owned').select('set_id'))
      )
      .orderByRaw('parts_requested_at IS NULL')
      .orderBy('parts_requested_at')
      .orderBy('id')
      .limit(limit)
      .select('id', 'set_num as setNum')
  }

  /**
   * The list of one set right away, from the files kept by the nightly
   * update (downloaded first when missing or older than a week).
   * True when the set has its list (possibly empty) afterwards.
   */
  static async loadNow(set: Target): Promise<boolean> {
    const job = running.then(async () => {
      const done = await db
        .from('sets')
        .where('id', set.id)
        .whereNotNull('parts_fetched_at')
        .first()
      if (done) return true
      const directory = this.directory()
      for (const dump of PARTS_DUMPS) {
        if (!(await dumpIsFresh(directory, dump, ON_DEMAND_MAX_AGE_MS))) {
          await this.download(directory, dump)
        }
      }
      await this.run(partsDumps(directory), [set])
      return true
    })
    running = job.catch(() => {})
    return job
  }

  static async run(dumps: PartsDumps, targets?: Target[]): Promise<ImportStats> {
    const stats = emptyStats()
    const sets = targets ?? (await this.pending())
    if (sets.length === 0) return stats
    const bySetNum = new Map(sets.map((set) => [set.setNum, set.id]))

    // 1. Latest inventory version of the sets and of every minifig
    const latest = new Map<string, { id: number; version: number }>()
    for await (const record of readCsv(dumps.inventories, ['id', 'version', 'set_num'] as const)) {
      const id = toInteger(record.id)
      if (id === null) continue
      if (!bySetNum.has(record.set_num) && !record.set_num.startsWith('fig-')) continue
      const version = toInteger(record.version) ?? 1
      const known = latest.get(record.set_num)
      if (!known || version > known.version) latest.set(record.set_num, { id, version })
    }
    const setOfInventory = new Map<number, number>()
    for (const [setNum, setId] of bySetNum) {
      const inventory = latest.get(setNum)
      if (inventory) setOfInventory.set(inventory.id, setId)
    }

    // 2. Minifigs of those sets, and their own inventories
    const figsOfSet = new Map<number, { inventoryId: number; quantity: number }[]>()
    const figInventories = new Set<number>()
    const minifigColumns = ['inventory_id', 'fig_num', 'quantity'] as const
    for await (const record of readCsv(dumps.inventoryMinifigs, minifigColumns)) {
      const setId = setOfInventory.get(toInteger(record.inventory_id) ?? -1)
      const figInventory = latest.get(record.fig_num)
      const quantity = toInteger(record.quantity)
      if (setId === undefined || !figInventory || !quantity || quantity < 1) continue
      const list = figsOfSet.get(setId) ?? []
      list.push({ inventoryId: figInventory.id, quantity })
      figsOfSet.set(setId, list)
      figInventories.add(figInventory.id)
    }

    // 3. Parts of the needed inventories
    const linesOf = new Map<number, RawLine[]>()
    const partNums = new Set<string>()
    const colorIds = new Set<number>()
    const partColumns = [
      'inventory_id',
      'part_num',
      'color_id',
      'quantity',
      'is_spare',
      'img_url',
    ] as const
    for await (const record of readCsv(dumps.inventoryParts, partColumns)) {
      const inventoryId = toInteger(record.inventory_id)
      if (inventoryId === null) continue
      if (!setOfInventory.has(inventoryId) && !figInventories.has(inventoryId)) continue
      stats.read++
      const colorId = toInteger(record.color_id)
      const quantity = toInteger(record.quantity)
      if (!record.part_num || colorId === null || !quantity || quantity < 1) {
        stats.errors++
        continue
      }
      const imgUrl = record.img_url?.startsWith('https://') ? record.img_url : null
      const list = linesOf.get(inventoryId) ?? []
      list.push({
        partNum: record.part_num,
        colorId,
        quantity,
        isSpare: record.is_spare === 'True',
        imgUrl,
      })
      linesOf.set(inventoryId, list)
      partNums.add(record.part_num)
      colorIds.add(colorId)
    }

    // 4. Names of the parts and the colours
    const colors = new Map<number, { name: string; rgb: string | null; isTrans: boolean }>()
    const colorColumns = ['id', 'name', 'rgb', 'is_trans'] as const
    for await (const record of readCsv(dumps.colors, colorColumns)) {
      const id = toInteger(record.id)
      if (id === null || !colorIds.has(id)) continue
      const rgb = /^[0-9a-f]{6}$/i.test(record.rgb) ? record.rgb.toUpperCase() : null
      colors.set(id, { name: record.name || '?', rgb, isTrans: record.is_trans === 'True' })
    }
    const names = new Map<string, string>()
    for await (const record of readCsv(dumps.parts, ['part_num', 'name'] as const)) {
      if (partNums.has(record.part_num)) names.set(record.part_num, record.name)
    }
    const brickLink = await brickLinkColors()

    // 5. One list per set: its parts, plus the parts of its minifigs
    const toLine = (raw: RawLine, times: number): PartLine => {
      const color = colors.get(raw.colorId)
      return {
        partNum: raw.partNum,
        partName: (names.get(raw.partNum) ?? raw.partNum).slice(0, 255),
        imgUrl: raw.imgUrl && raw.imgUrl.length <= 255 ? raw.imgUrl : null,
        colorId: raw.colorId,
        colorName: color?.name ?? '?',
        colorRgb: color?.rgb ?? null,
        isTrans: color?.isTrans ?? false,
        elementId: null,
        bricklinkPart: null,
        bricklinkColor: brickLink.get(raw.colorId) ?? null,
        quantity: raw.quantity * times,
        isSpare: raw.isSpare,
      }
    }
    const inventoryOfSet = new Map([...setOfInventory].map(([inventory, set]) => [set, inventory]))

    for (const set of sets) {
      const inventoryId = inventoryOfSet.get(set.id)
      const raw = [
        ...(inventoryId === undefined ? [] : (linesOf.get(inventoryId) ?? [])).map((line) =>
          toLine(line, 1)
        ),
        ...(figsOfSet.get(set.id) ?? []).flatMap((fig) =>
          (linesOf.get(fig.inventoryId) ?? []).map((line) => toLine(line, fig.quantity))
        ),
      ]
      const lines = mergeLines(raw)
      await db.transaction(async (trx) => {
        await trx.from('set_parts').where('set_id', set.id).delete()
        for (let start = 0; start < lines.length; start += 500) {
          await trx.table('set_parts').multiInsert(
            lines.slice(start, start + 500).map((line) => ({
              set_id: set.id,
              part_num: line.partNum,
              part_name: line.partName,
              color_id: line.colorId,
              color_name: line.colorName,
              color_rgb: line.colorRgb,
              is_trans: line.isTrans,
              img_url: line.imgUrl,
              element_id: line.elementId,
              bricklink_part: line.bricklinkPart,
              bricklink_color: line.bricklinkColor,
              quantity: line.quantity,
            }))
          )
        }
        await trx
          .from('sets')
          .where('id', set.id)
          .update({ parts_fetched_at: nowForSql(), parts_requested_at: null })
      })
      if (lines.length > 0) stats.created++
      else stats.skipped++ // no inventory on Rebrickable
    }
    return stats
  }
}
