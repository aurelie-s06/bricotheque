import db from '@adonisjs/lucid/services/db'
import { sha1 } from '#services/translation/description_translator'
import { splitDescription } from '#helpers/description_blocks'

export type TranslationIssue = 'same' | 'short' | 'code' | 'paragraphs' | 'features' | 'titles'

const BATCH = 500
/** A French text is a little longer than the English one: well below, a part is missing */
const MIN_LENGTH_RATIO = 0.6
/** Tags or entities shown as they are on the page */
const CODE = /<\/?[a-z][^>]*>|&(?:amp|lt|gt|quot|apos|nbsp|#\d+);/i

/** Fingerprint of a pair of texts accepted by hand */
export function checkedHash(english: string, french: string) {
  return sha1(`${english}\u0000${french}`)
}

/** Issues of a set, or none when an administrator accepted this exact pair */
export function setIssues(english: string, french: string, accepted: string | null) {
  return accepted === checkedHash(english, french) ? [] : translationIssues(english, french)
}

/**
 * What would look wrong on the set page, compared with the English text.
 * Uses the same splitting as the page itself.
 */
export function translationIssues(english: string, french: string): TranslationIssue[] {
  if (english.trim() === french.trim()) return ['same']
  const issues: TranslationIssue[] = []
  const source = splitDescription(english)
  const result = splitDescription(french)
  const titles = (blocks: typeof source) => blocks.features.filter(({ title }) => title).length

  if (french.length < english.length * MIN_LENGTH_RATIO) issues.push('short')
  if (CODE.test(french) && !CODE.test(english)) issues.push('code')
  if (source.intro.length !== result.intro.length || source.notes.length !== result.notes.length) {
    issues.push('paragraphs')
  }
  if (source.features.length !== result.features.length) issues.push('features')
  else if (titles(result) < titles(source)) issues.push('titles')
  return issues
}

/**
 * Checks every translation of the site. The answers are kept in memory:
 * only the texts changed since the last check are read again.
 */
export default class TranslationCheck {
  static #known = new Map<number, { version: string; issues: TranslationIssue[] }>()

  static #translated() {
    return db.from('sets').where('description', '<>', '').where('description_fr', '<>', '')
  }

  /** Ids of the sets whose translation has at least one problem */
  static async setsToCheck(): Promise<number[]> {
    const rows = await this.#translated().select(
      'id',
      'updated_at',
      'description_fr_translated_at',
      'description_fr_checked_hash',
      db.raw('CRC32(description) as english_crc'),
      db.raw('CRC32(description_fr) as french_crc')
    )
    const versions = new Map<number, string>(
      rows.map((row) => [
        Number(row.id),
        [
          Number(row.updated_at),
          Number(row.description_fr_translated_at),
          row.english_crc,
          row.french_crc,
          row.description_fr_checked_hash ?? '',
        ].join('-'),
      ])
    )
    for (const id of this.#known.keys()) if (!versions.has(id)) this.#known.delete(id)

    const changed = [...versions.keys()].filter(
      (id) => this.#known.get(id)?.version !== versions.get(id)
    )
    for (let index = 0; index < changed.length; index += BATCH) {
      const texts: {
        id: number
        description: string
        description_fr: string
        description_fr_checked_hash: string | null
      }[] = await this.#translated()
        .whereIn('id', changed.slice(index, index + BATCH))
        .select('id', 'description', 'description_fr', 'description_fr_checked_hash')
      for (const row of texts) {
        this.#known.set(Number(row.id), {
          version: versions.get(Number(row.id))!,
          issues: setIssues(row.description, row.description_fr, row.description_fr_checked_hash),
        })
      }
    }
    return [...this.#known].filter(([, { issues }]) => issues.length > 0).map(([id]) => id)
  }
}
