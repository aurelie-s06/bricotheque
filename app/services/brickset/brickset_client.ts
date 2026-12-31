import { setTimeout as sleep } from 'node:timers/promises'
import type {
  BricksetApi,
  BricksetImage,
  GetSetsParams,
  GetSetsResponse,
  KeyUsage,
} from '#services/brickset/types'

export const BRICKSET_API_URL = 'https://brickset.com/api/v3.asmx'

export class BricksetError extends Error {}

/** Brickset answered with a server error: worth another try */
class BricksetUnavailableError extends BricksetError {}

/** Pauses before each new try of the nightly import, when Brickset is slow or down */
export const PATIENT_RETRIES_MS = [5_000, 30_000, 60_000]

/** Timeout, network failure or server error; not a refusal (wrong key, quota…) */
const isTemporary = (error: unknown) =>
  error instanceof BricksetUnavailableError ||
  (error instanceof Error && (error.name === 'TimeoutError' || error.message === 'fetch failed'))

type Fetch = typeof fetch

/**
 * Minimal client for the Brickset API v3. Every method is a POST of
 * form-encoded parameters; the response is JSON with a `status` field.
 */
export default class BricksetClient implements BricksetApi {
  #apiKey: string
  #fetch: Fetch
  #retriesMs: number[]

  /** `retriesMs`: pauses before each new try; none by default (a page must not wait) */
  constructor(apiKey: string, options: { fetch?: Fetch; retriesMs?: number[] } = {}) {
    if (!apiKey) {
      throw new BricksetError('BRICKSET_API_KEY manquante dans .env')
    }
    this.#apiKey = apiKey
    this.#fetch = options.fetch ?? fetch
    this.#retriesMs = options.retriesMs ?? []
  }

  async checkKey() {
    try {
      await this.#call('checkKey')
      return true
    } catch (error) {
      if (error instanceof BricksetError) {
        return false
      }
      throw error
    }
  }

  async getSetsCallsToday() {
    const body = await this.#call<{ apiKeyUsage: KeyUsage[] }>('getKeyUsageStats', {}, 10_000)
    const today = new Date().toISOString().slice(0, 10)
    const entry = body.apiKeyUsage.find((usage) => usage.dateStamp.startsWith(today))
    return entry?.count ?? 0
  }

  async getSets(params: GetSetsParams): Promise<GetSetsResponse> {
    const body = await this.#call<GetSetsResponse>('getSets', {
      userHash: '',
      params: JSON.stringify(params),
    })
    return { matches: body.matches, sets: body.sets ?? [] }
  }

  async getAdditionalImages(setId: number): Promise<BricksetImage[]> {
    const body = await this.#call<{ additionalImages?: BricksetImage[] }>(
      'getAdditionalImages',
      { setID: String(setId) },
      15_000
    )
    return body.additionalImages ?? []
  }

  async #call<T>(
    method: string,
    fields: Record<string, string> = {},
    timeoutMs = 60_000
  ): Promise<T> {
    for (const pause of this.#retriesMs) {
      try {
        return await this.#request<T>(method, fields, timeoutMs)
      } catch (error) {
        if (!isTemporary(error)) throw error
        await sleep(pause)
      }
    }
    return this.#request<T>(method, fields, timeoutMs)
  }

  async #request<T>(method: string, fields: Record<string, string>, timeoutMs: number): Promise<T> {
    const response = await this.#fetch(`${BRICKSET_API_URL}/${method}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'Bricotheque-importer',
      },
      body: new URLSearchParams({ apiKey: this.#apiKey, ...fields }),
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!response.ok) {
      const message = `Brickset ${method} : HTTP ${response.status}`
      throw response.status >= 500
        ? new BricksetUnavailableError(message)
        : new BricksetError(message)
    }

    const body = (await response.json()) as { status: string; message?: string } & T
    if (body.status !== 'success') {
      throw new BricksetError(`Brickset ${method} : ${body.message ?? body.status}`)
    }
    return body
  }
}
