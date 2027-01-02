import { parseFeature } from '#helpers/description_blocks'

/** Error answered by DeepL, with its HTTP status */
export class DeeplError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message)
  }
}

export type DeeplUsage = { used: number; limit: number }

/** What the nightly translation needs from DeepL; replaced by a fake in the tests */
export interface DeeplTranslationApi {
  usage(): Promise<DeeplUsage>
  /** `keep`: name left as it is in the text (the set name shown on the site) */
  translate(text: string, keep: string): Promise<string>
}

const TIMEOUT_MS = 30_000

const escapeXml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const unescapeXml = (text: string) =>
  text
    .replace(/<\/?keep>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')

/**
 * DeepL API Free (the key ends with ":fx"): a number of characters in
 * all (never reset), then DeepL refuses the calls. Nothing is ever charged.
 */
export default class DeeplApi implements DeeplTranslationApi {
  #key: string
  #base: string

  /** Replaced in the tests */
  static fetcher: typeof fetch = (input, init) => fetch(input, init)

  constructor(key: string) {
    if (!key) throw new Error('DEEPL_API_KEY manquante dans .env')
    this.#key = key
    this.#base = key.endsWith(':fx') ? 'https://api-free.deepl.com' : 'https://api.deepl.com'
  }

  async usage(): Promise<DeeplUsage> {
    const body = await this.#call<{ character_count: number; character_limit: number }>('/v2/usage')
    return { used: body.character_count, limit: body.character_limit }
  }

  /**
   * Line by line, and the title of a bullet apart from its text: DeepL
   * sometimes turns "Title – text" into "Titre : texte", and the page then
   * loses the title. The paragraphs and the lists keep their layout.
   */
  async translate(text: string, keep: string) {
    const lines = text.split('\n').map((line) => {
      if (line.trim() === '') return { bullet: false, parts: [] }
      if (!line.trim().startsWith('•')) return { bullet: false, parts: [line] }
      const { title, text: detail } = parseFeature(line.trim())
      return { bullet: true, parts: title ? [title, detail] : [detail] }
    })
    const filled = lines.flatMap((line) => line.parts).filter((part) => part.trim() !== '')
    if (filled.length === 0) return ''

    const name = escapeXml(keep.trim())
    const translated: string[] = []
    // DeepL takes 50 texts per call
    for (let index = 0; index < filled.length; index += 50) {
      const batch = filled.slice(index, index + 50).map((line) => {
        const escaped = escapeXml(line)
        return name ? escaped.replaceAll(name, `<keep>${name}</keep>`) : escaped
      })
      const body = await this.#call<{ translations: { text: string }[] }>('/v2/translate', {
        text: batch,
        source_lang: 'EN',
        target_lang: 'FR',
        // The site says "tu"
        formality: 'prefer_less',
        tag_handling: 'xml',
        ignore_tags: ['keep'],
        // Not translated and not counted: helps with the vocabulary
        context: `Description of the LEGO building set "${keep}".`,
      })
      if (body.translations?.length !== batch.length) {
        throw new DeeplError(200, 'Réponse DeepL incomplète')
      }
      translated.push(...body.translations.map((item) => unescapeXml(item.text).trim()))
    }

    let next = 0
    return lines
      .map(({ bullet, parts }) => {
        const french = parts.filter((part) => part.trim() !== '').map(() => translated[next++])
        return (bullet ? '• ' : '') + french.join(' – ')
      })
      .join('\n')
  }

  async #call<T>(path: string, body?: Record<string, unknown>): Promise<T> {
    const response = await DeeplApi.fetcher(this.#base + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        'Authorization': `DeepL-Auth-Key ${this.#key}`,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!response.ok) {
      const reason =
        response.status === 456
          ? 'quota gratuit épuisé'
          : response.status === 403
            ? 'clé refusée'
            : `erreur ${response.status}`
      throw new DeeplError(response.status, `DeepL : ${reason}`)
    }
    return (await response.json()) as T
  }
}
