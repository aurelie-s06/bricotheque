import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import { nowForSql } from '#services/rebrickable/bulk'
import { sha1 } from '#services/translation/description_translator'

export type PendingDescription = { number: string; name: string; description: string }

/** One translation of a file: the hash tells which English text was translated */
export type DescriptionEntry = {
  number: string
  name?: string
  source_hash: string
  description_fr: string
}

export type DescriptionImportStats = { saved: number; unchanged: number; skipped: number }

/** Sets looked up at once */
const CHUNK = 200

/**
 * French descriptions translated in Claude Code sessions, kept as JSON
 * files in database/data/descriptions_fr (a list of number, name,
 * source_hash, description_fr). The files ship with the site and are
 * imported each night before DeepL, which then skips these sets.
 *
 * Only a set without a French text gets one, and only while its English
 * text is still the one translated: nothing typed in the back office or
 * already translated is ever replaced.
 */
export default class DescriptionFiles {
  static directory = app.makePath('database/data/descriptions_fr')

  /** Descriptions without a French text, in the order of the nightly translation */
  static async pending(limit: number): Promise<PendingDescription[]> {
    const rows: PendingDescription[] = await this.#needsTranslation(db.from('sets'))
      .select('set_num as number', 'name', 'description')
      .select(
        db.raw('(SELECT COUNT(*) FROM user_sets WHERE user_sets.set_id = sets.id) as collected')
      )
      .orderBy('collected', 'desc')
      .orderByRaw("`kind` = 'set' DESC")
      .orderBy('num_parts', 'desc')
      .orderBy('id', 'desc')
      .limit(limit)
    return rows.map(({ number, name, description }) => ({ number, name, description }))
  }

  static async count(): Promise<number> {
    const row = await this.#needsTranslation(db.from('sets')).count('* as total').first()
    return Number(row?.total ?? 0)
  }

  /** Imports every file of the folder, in name order */
  static async importAll(directory = this.directory): Promise<DescriptionImportStats> {
    const stats: DescriptionImportStats = { saved: 0, unchanged: 0, skipped: 0 }
    let files: string[]
    try {
      const entries = await readdir(directory)
      // Not the hidden "._" copies of macOS on exFAT disks
      files = entries.filter((file) => file.endsWith('.json') && !file.startsWith('.')).sort()
    } catch {
      return stats
    }
    for (const file of files) {
      const entries = JSON.parse(
        await readFile(join(directory, file), 'utf8')
      ) as DescriptionEntry[]
      const filled = entries.filter((entry) => entry.description_fr?.trim())
      for (let index = 0; index < filled.length; index += CHUNK) {
        await this.#save(filled.slice(index, index + CHUNK), stats)
      }
    }
    return stats
  }

  static async #save(entries: DescriptionEntry[], stats: DescriptionImportStats) {
    const stored: {
      id: number
      number: string
      description: string | null
      description_fr: string | null
    }[] = await db
      .from('sets')
      .whereIn(
        'set_num',
        entries.map((entry) => entry.number)
      )
      .select('id', 'set_num as number', 'description', 'description_fr')
    const byNumber = new Map(stored.map((row) => [row.number, row]))
    const translatedAt = nowForSql()

    for (const entry of entries) {
      const current = byNumber.get(entry.number)
      const french = entry.description_fr.trim()
      if (current?.description_fr === french) {
        stats.unchanged++
        continue
      }
      // Unknown, English text changed since, or already translated
      if (
        !current?.description ||
        sha1(current.description) !== entry.source_hash ||
        current.description_fr?.trim()
      ) {
        stats.skipped++
        continue
      }
      await db.from('sets').where('id', current.id).update({
        description_fr: french,
        description_fr_source_hash: entry.source_hash,
        description_fr_translated_at: translatedAt,
      })
      stats.saved++
    }
  }

  static #needsTranslation<Query extends { where: Function; whereNotNull: Function }>(
    query: Query
  ) {
    return query
      .whereNotNull('description')
      .where('description', '<>', '')
      .where((sub: any) => sub.whereNull('description_fr').orWhere('description_fr', '')) as Query
  }
}
