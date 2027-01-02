import db from '@adonisjs/lucid/services/db'
import env from '#start/env'
import { nowForSql } from '#services/rebrickable/bulk'
import DeeplApi, { DeeplError, type DeeplTranslationApi } from '#services/translation/deepl_api'
import { sha1 } from '#services/translation/description_translator'

/**
 * Descriptions translated each night at most (about 1,300 characters each):
 * enough to use the whole free quota, the margin stops the run before it
 */
export const DEFAULT_PER_NIGHT = 400
/** Characters of the free quota never used (one long description) */
const SAFETY_MARGIN = 3_000
/** The text itself is refused: the next ones can still work */
const TEXT_ERRORS = [400, 413]

export type NightlyStats = { translated: number; characters: number; used: number; limit: number }

/**
 * A few descriptions translated each night with the free quota of DeepL:
 * the sets of the collections and wishlists first, then the biggest ones,
 * whatever their year (the latest sets often have no description yet).
 * Only the sets without a French text: a translation typed or corrected
 * in the back office is never replaced.
 */
export default class NightlyTranslator {
  /** Lets the tests inject a fake API */
  static apiFactory: (() => DeeplTranslationApi) | undefined

  static isConfigured() {
    return Boolean(this.apiFactory ?? env.get('DEEPL_API_KEY')?.release())
  }

  /** Characters used so far on the free quota (a total, never reset); null without a key or when DeepL does not answer */
  static async usage(): Promise<{ used: number; limit: number } | null> {
    if (!this.isConfigured()) return null
    try {
      const api = this.apiFactory?.() ?? new DeeplApi(env.get('DEEPL_API_KEY')?.release() ?? '')
      return await api.usage()
    } catch {
      return null
    }
  }

  static perNight(): number {
    return env.get('DEEPL_SETS_PER_NIGHT') ?? DEFAULT_PER_NIGHT
  }

  static async run(
    limit = this.perNight(),
    onWarning: (message: string) => void = () => {}
  ): Promise<NightlyStats> {
    const api = this.apiFactory?.() ?? new DeeplApi(env.get('DEEPL_API_KEY')?.release() ?? '')
    const { used, limit: quota } = await api.usage()
    const stats: NightlyStats = { translated: 0, characters: 0, used, limit: quota }
    if (limit <= 0) return stats

    for (const set of await this.#candidates(limit)) {
      if (used + stats.characters + set.description.length > quota - SAFETY_MARGIN) {
        onWarning(
          'Quota gratuit DeepL presque épuisé (il ne se renouvelle pas) : plus de traduction automatique'
        )
        break
      }
      try {
        const french = await api.translate(set.description, set.name)
        stats.characters += set.description.length
        if (french.trim() && (await this.#save(set, french))) stats.translated++
      } catch (error) {
        onWarning(`Set ${set.set_num} non traduit : ${(error as Error).message}`)
        // Quota, key or network: the next ones would fail too
        if (!(error instanceof DeeplError && TEXT_ERRORS.includes(error.status))) break
      }
    }
    return stats
  }

  static #candidates(
    limit: number
  ): Promise<{ id: number; set_num: string; name: string; description: string }[]> {
    return db
      .from('sets')
      .whereNotNull('description')
      .where('description', '<>', '')
      .where((query) => query.whereNull('description_fr').orWhere('description_fr', ''))
      .select('id', 'set_num', 'name', 'description')
      .select(
        db.raw('(SELECT COUNT(*) FROM user_sets WHERE user_sets.set_id = sets.id) as collected')
      )
      .orderBy('collected', 'desc')
      .orderByRaw("`kind` = 'set' DESC")
      .orderBy('num_parts', 'desc')
      .orderBy('id', 'desc')
      .limit(limit)
  }

  /** Not saved when someone typed a translation in the meantime */
  static async #save(set: { id: number; description: string }, french: string) {
    const updated = await db
      .from('sets')
      .where('id', set.id)
      .where((query) => query.whereNull('description_fr').orWhere('description_fr', ''))
      .update({
        description_fr: french,
        description_fr_source_hash: sha1(set.description),
        description_fr_translated_at: nowForSql(),
      })
    return Number(updated) > 0
  }
}
