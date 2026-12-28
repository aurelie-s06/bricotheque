import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import { nowForSql } from '#services/rebrickable/bulk'
import { readCsv } from '#services/rebrickable/csv'

type Table = 'sets' | 'minifigs'

const TABLES = {
  set: { table: 'sets', number: 'set_num' },
  minifig: { table: 'minifigs', number: 'fig_num' },
} as const

export type NameType = keyof typeof TABLES

export type PendingName = {
  type: NameType
  number: string
  name: string
  theme: string | null
  year: number | null
}

type NameRow = { type: string; number: string; name: string; name_fr: string; check: string }

export type ImportStats = { saved: number; unchanged: number; skipped: number }

/** Numbers looked up at once */
const CHUNK = 500

/** "a,b" → "\"a,b\"": a field of a CSV line */
export const csvField = (value: string | number | null) => {
  const text = value === null ? '' : String(value)
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

/**
 * French names of the sets and minifigs, translated in Claude Code sessions
 * and kept as CSV files in database/data/names_fr (columns type, number,
 * name, name_fr). The files ship with the site: each night the names are
 * imported again, so a deployment is enough.
 *
 * A name is saved only while the English name is still the one translated,
 * and never over a name corrected in the back office (locked).
 *
 * An optional "check" column tells why a name is doubtful: it is listed in
 * the back office (Corriger le catalogue › Noms à vérifier) until corrected
 * or confirmed there (which locks it).
 */
export default class NameFiles {
  static directory = app.makePath('database/data/names_fr')

  /** Names without a French name, the most useful first: sets, then minifigs */
  static async pending(limit: number): Promise<PendingName[]> {
    const sets = await this.#pending('sets', limit)
    const minifigs = sets.length < limit ? await this.#pending('minifigs', limit - sets.length) : []
    return [...sets, ...minifigs]
  }

  static async count(): Promise<{ sets: number; minifigs: number }> {
    const count = async (table: Table) => {
      const row = await this.#needsName(db.from(table), table).count('* as total').first()
      return Number(row?.total ?? 0)
    }
    return { sets: await count('sets'), minifigs: await count('minifigs') }
  }

  /** Imports every file of the folder, in name order */
  static async importAll(directory = this.directory): Promise<ImportStats> {
    const stats: ImportStats = { saved: 0, unchanged: 0, skipped: 0 }
    let files: string[]
    try {
      const entries = await readdir(directory)
      // Not the hidden "._" copies of macOS on exFAT disks
      files = entries.filter((file) => file.endsWith('.csv') && !file.startsWith('.')).sort()
    } catch {
      return stats
    }
    // A later file wins: a name corrected or flagged again in a newer file
    const byNumber = new Map<string, NameRow>()
    for (const file of files) {
      for await (const row of readCsv(join(directory, file), [
        'type',
        'number',
        'name',
        'name_fr',
      ] as const)) {
        const check = (row as { check?: string }).check ?? ''
        byNumber.set(`${row.type}:${row.number}`, { ...row, check })
      }
    }
    const rows = [...byNumber.values()]
    for (const type of Object.keys(TABLES) as NameType[]) {
      const ofType = rows.filter((row) => row.type === type && row.name_fr.trim())
      for (let index = 0; index < ofType.length; index += CHUNK) {
        await this.#save(type, ofType.slice(index, index + CHUNK), stats)
      }
    }
    return stats
  }

  static async #save(type: NameType, rows: NameRow[], stats: ImportStats) {
    const { table, number } = TABLES[type]
    const stored: {
      id: number
      number: string
      name: string
      name_fr: string | null
      name_fr_check: string | null
      locked_fields: string | null
    }[] = await db
      .from(table)
      .whereIn(
        number,
        rows.map((row) => row.number)
      )
      .select('id', `${number} as number`, 'name', 'name_fr', 'name_fr_check', 'locked_fields')
    const byNumber = new Map(stored.map((row) => [row.number, row]))
    const translatedAt = nowForSql()

    for (const row of rows) {
      const current = byNumber.get(row.number)
      const french = row.name_fr.trim().slice(0, 255)
      const check = row.check.trim().slice(0, 255) || null
      // Unknown, renamed since, or corrected by hand
      if (
        !current ||
        current.name !== row.name ||
        (current.locked_fields ?? '').split(',').includes('name_fr')
      ) {
        stats.skipped++
        continue
      }
      if (current.name_fr === french && current.name_fr_check === check) {
        stats.unchanged++
        continue
      }
      await db
        .from(table)
        .where('id', current.id)
        .update(
          current.name_fr === french
            ? { name_fr_check: check }
            : {
                name_fr: french,
                name_fr_check: check,
                name_fr_source: current.name,
                name_fr_translated_at: translatedAt,
              }
        )
      stats.saved++
    }
  }

  static async #pending(table: Table, limit: number): Promise<PendingName[]> {
    const query = this.#needsName(db.from(table), table)
    if (table === 'sets') {
      query
        .leftJoin('themes', 'themes.id', 'sets.theme_id')
        .select('sets.set_num as number', 'sets.name', 'sets.year', 'themes.name as theme')
        .select(
          db.raw('(SELECT COUNT(*) FROM user_sets WHERE user_sets.set_id = sets.id) as collected')
        )
        .orderBy('collected', 'desc')
        .orderByRaw("`sets`.`kind` = 'set' DESC")
        .orderBy('sets.year', 'desc')
        .orderBy('sets.theme_id')
        .orderBy('sets.set_num')
    } else {
      query
        .leftJoin('themes', 'themes.id', 'minifigs.main_theme_id')
        .select(
          'minifigs.fig_num as number',
          'minifigs.name',
          'minifigs.year_first as year',
          'themes.name as theme'
        )
        .select(
          db.raw(
            '(SELECT COUNT(*) FROM user_minifigs WHERE user_minifigs.minifig_id = minifigs.id) as collected'
          )
        )
        .orderBy('collected', 'desc')
        .orderBy('minifigs.year_first', 'desc')
        .orderBy('minifigs.main_theme_id')
        .orderBy('minifigs.fig_num')
    }
    const rows: Omit<PendingName, 'type'>[] = await query.limit(limit)
    const type: NameType = table === 'sets' ? 'set' : 'minifig'
    return rows.map(({ number, name, theme, year }) => ({ type, number, name, theme, year }))
  }

  /** Not locked, and never translated or renamed since (BINARY: a change of case counts) */
  static #needsName<Query extends { where: Function; whereRaw: Function }>(
    query: Query,
    table: Table
  ) {
    return query
      .where((sub: any) =>
        sub
          .whereNull(`${table}.locked_fields`)
          .orWhereRaw(`FIND_IN_SET('name_fr', \`${table}\`.\`locked_fields\`) = 0`)
      )
      .whereRaw(
        `(\`${table}\`.\`name_fr_source\` IS NULL OR BINARY \`${table}\`.\`name_fr_source\` <> BINARY \`${table}\`.\`name\`)`
      ) as Query
  }
}
