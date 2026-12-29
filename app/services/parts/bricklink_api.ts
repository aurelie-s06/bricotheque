import { createHmac, randomBytes } from 'node:crypto'

export const BRICKLINK_API_URL = 'https://api.bricklink.com/api/store/v1'

export type BrickLinkCredentials = {
  consumerKey: string
  consumerSecret: string
  token: string
  tokenSecret: string
}

/** Price of one part in one colour; null when nobody sells it */
export type BrickLinkPrice = { price: number | null; currency: string }

export interface BrickLinkPriceApi {
  partPrice(itemNo: string, colorId: number): Promise<BrickLinkPrice>
}

/** meta.code of the answer (or the HTTP status when there is no JSON) */
export class BrickLinkError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message)
  }
}

type Fetch = typeof fetch

/** RFC 3986: what encodeURIComponent leaves alone too */
const encode = (value: string) =>
  encodeURIComponent(value).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`
  )

/**
 * OAuth 1.0 header (HMAC-SHA1) of a GET request: the query parameters are
 * part of the signed string, as the OAuth 1.0 specification asks.
 */
export function oauthHeader(
  url: string,
  query: Record<string, string>,
  credentials: BrickLinkCredentials,
  nonce = randomBytes(16).toString('hex'),
  timestamp = Math.floor(Date.now() / 1000).toString()
) {
  const oauth: Record<string, string> = {
    oauth_consumer_key: credentials.consumerKey,
    oauth_token: credentials.token,
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: timestamp,
    oauth_nonce: nonce,
    oauth_version: '1.0',
  }
  const params = Object.entries({ ...query, ...oauth })
    .map(([name, value]) => [encode(name), encode(value)])
    .sort(([a, x], [b, y]) => (a === b ? (x < y ? -1 : 1) : a < b ? -1 : 1))
    .map(([name, value]) => `${name}=${value}`)
    .join('&')
  const base = ['GET', encode(url), encode(params)].join('&')
  const key = `${encode(credentials.consumerSecret)}&${encode(credentials.tokenSecret)}`
  oauth.oauth_signature = createHmac('sha1', key).update(base).digest('base64')
  return (
    'OAuth realm="", ' +
    Object.entries(oauth)
      .map(([name, value]) => `${name}="${encode(value)}"`)
      .join(', ')
  )
}

/**
 * Minimal client of the BrickLink store API: the price guide of a part.
 * The price is the average of the new parts for sale now in Europe,
 * weighted by quantity, in euros, without VAT.
 */
export default class BrickLinkApi implements BrickLinkPriceApi {
  #credentials: BrickLinkCredentials
  #fetch: Fetch

  constructor(credentials: BrickLinkCredentials, options: { fetch?: Fetch } = {}) {
    this.#credentials = credentials
    this.#fetch = options.fetch ?? fetch
  }

  async partPrice(itemNo: string, colorId: number): Promise<BrickLinkPrice> {
    const url = `${BRICKLINK_API_URL}/items/PART/${encode(itemNo)}/price`
    const query = {
      color_id: String(colorId),
      guide_type: 'stock',
      new_or_used: 'N',
      region: 'europe',
      currency_code: 'EUR',
    }
    const response = await this.#fetch(`${url}?${new URLSearchParams(query)}`, {
      headers: {
        'Authorization': oauthHeader(url, query, this.#credentials),
        'User-Agent': 'Bricotheque',
      },
      signal: AbortSignal.timeout(15_000),
    })
    const body = (await response.json().catch(() => null)) as {
      meta?: { code?: number | string; message?: string; description?: string }
      data?: { qty_avg_price?: string; avg_price?: string; currency_code?: string }
    } | null
    const status = Number(body?.meta?.code ?? response.status)
    // A part BrickLink does not know: no price, the others go on
    if (status === 404) return { price: null, currency: 'EUR' }
    if (status !== 200 || !body?.data) {
      throw new BrickLinkError(
        `BrickLink ${status} : ${body?.meta?.description ?? body?.meta?.message ?? response.statusText}`,
        status
      )
    }
    const price = Number(body.data.qty_avg_price ?? body.data.avg_price)
    return {
      price: Number.isFinite(price) && price > 0 ? price : null,
      currency: body.data.currency_code ?? 'EUR',
    }
  }
}
