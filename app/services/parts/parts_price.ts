import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import env from '#start/env'
import BrickLinkApi, { BrickLinkError, type BrickLinkPriceApi } from '#services/parts/bricklink_api'
import SetInventory, { wantedItems, type WantedItem } from '#services/parts/set_inventory'

/** A price is asked again after this many days */
export const PRICE_MAX_AGE_DAYS = 30
/** Prices asked when a member clicks the button (the page waits for them) */
export const PRICES_ON_DEMAND = 150
/** Prices asked each night for the missing parts of every member */
export const PRICES_PER_NIGHT = 1000
/** Calls to BrickLink at the same time */
const PARALLEL = 4

export type PartsEstimate = {
  /** Parts missing in the sets of the collection */
  parts: number
  /** Lines of the BrickLink list (one per part and colour) */
  lines: number
  /** Parts without a BrickLink colour: not in the list */
  skipped: number
  /** Sum of the known prices, in euros */
  total: number
  /** Parts with a known price, the others not counted in the total */
  priced: number
  /** Parts BrickLink has no offer for */
  unavailable: number
  /** Parts whose price has not been asked yet */
  pending: number
  /** Oldest price used, to say how fresh the total is */
  oldest: string | null
}

const key = (item: { id: string; color: number }) => `${item.id}|${item.color}`

/**
 * Estimated price of the missing parts of a collection, from the BrickLink
 * price guide. The prices are kept in bricklink_prices and asked again
 * after a month: a visit of the account page does not call BrickLink.
 */
export default class PartsPrice {
  /** Lets the tests inject a fake API */
  static apiFactory: (() => BrickLinkPriceApi) | undefined

  static isConfigured() {
    if (this.apiFactory) return true
    return Boolean(
      env.get('BRICKLINK_CONSUMER_KEY') &&
      env.get('BRICKLINK_CONSUMER_SECRET')?.release() &&
      env.get('BRICKLINK_TOKEN_VALUE') &&
      env.get('BRICKLINK_TOKEN_SECRET')?.release()
    )
  }

  static #api(): BrickLinkPriceApi {
    return (
      this.apiFactory?.() ??
      new BrickLinkApi({
        consumerKey: env.get('BRICKLINK_CONSUMER_KEY') ?? '',
        consumerSecret: env.get('BRICKLINK_CONSUMER_SECRET')?.release() ?? '',
        token: env.get('BRICKLINK_TOKEN_VALUE') ?? '',
        tokenSecret: env.get('BRICKLINK_TOKEN_SECRET')?.release() ?? '',
      })
    )
  }

  /** The missing parts of a member, merged per part and colour */
  static async items(userId: number) {
    return wantedItems(await SetInventory.wanted(userId))
  }

  /** Saved prices of these parts: key → price (null = no offer) and date */
  static async #saved(items: WantedItem[]) {
    const saved = new Map<string, { price: number | null; fetchedAt: DateTime }>()
    const ids = [...new Set(items.map((item) => item.id))]
    for (let start = 0; start < ids.length; start += 500) {
      const rows = await db
        .from('bricklink_prices')
        .whereIn('item_no', ids.slice(start, start + 500))
        .select('item_no', 'color_id', 'price', 'fetched_at')
      for (const row of rows) {
        const fetchedAt =
          row.fetched_at instanceof Date
            ? DateTime.fromJSDate(row.fetched_at)
            : DateTime.fromSQL(String(row.fetched_at))
        saved.set(`${row.item_no}|${row.color_id}`, {
          price: row.price === null ? null : Number(row.price),
          fetchedAt,
        })
      }
    }
    return saved
  }

  /** Total of the missing parts of a member, with the prices already saved */
  static async estimate(userId: number): Promise<PartsEstimate> {
    const { items, skipped } = await this.items(userId)
    const saved = await this.#saved(items)
    const estimate: PartsEstimate = {
      parts: skipped,
      lines: items.length,
      skipped,
      total: 0,
      priced: 0,
      unavailable: 0,
      pending: 0,
      oldest: null,
    }
    let oldest: DateTime | null = null
    for (const item of items) {
      estimate.parts += item.quantity
      const known = saved.get(key(item))
      if (!known) {
        estimate.pending += item.quantity
        continue
      }
      if (!oldest || known.fetchedAt < oldest) oldest = known.fetchedAt
      if (known.price === null) {
        estimate.unavailable += item.quantity
        continue
      }
      estimate.total += known.price * item.quantity
      estimate.priced += item.quantity
    }
    estimate.total = Math.round(estimate.total * 100) / 100
    estimate.oldest = oldest?.toISODate() ?? null
    return estimate
  }

  /**
   * Asks BrickLink the prices not saved yet or older than a month, the
   * missing ones first, at most `limit`. Stops at the first error that is
   * not about one part (key, IP, quota, network): the others would fail too.
   */
  static async refresh(
    items: WantedItem[],
    limit: number,
    now: DateTime = DateTime.utc()
  ): Promise<{ fetched: number; error: string | null }> {
    const saved = await this.#saved(items)
    const limitDate = now.minus({ days: PRICE_MAX_AGE_DAYS })
    const unique = new Map(items.map((item) => [key(item), item]))
    const todo = [...unique.values()]
      .filter((item) => {
        const known = saved.get(key(item))
        return !known || known.fetchedAt < limitDate
      })
      .sort((a, b) => Number(saved.has(key(a))) - Number(saved.has(key(b))))
      .slice(0, limit)
    if (todo.length === 0) return { fetched: 0, error: null }

    const api = this.#api()
    let fetched = 0
    let error: string | null = null
    let next = 0
    const worker = async () => {
      while (error === null && next < todo.length) {
        const item = todo[next++]
        try {
          const { price, currency } = await api.partPrice(item.id, item.color)
          await db.rawQuery(
            'INSERT INTO bricklink_prices (item_no, color_id, price, currency, fetched_at) ' +
              'VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE price = VALUES(price), ' +
              'currency = VALUES(currency), fetched_at = VALUES(fetched_at)',
            [item.id, item.color, price, currency, now.toFormat('yyyy-MM-dd HH:mm:ss')]
          )
          fetched++
        } catch (failure) {
          // A wrong part number: no price for this one, the others go on
          if (failure instanceof BrickLinkError && failure.status === 400) continue
          error ??= (failure as Error).message
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(PARALLEL, todo.length) }, worker))
    return { fetched, error }
  }

  /** Each night: the prices of the missing parts of every member */
  static async refreshAll(limit = PRICES_PER_NIGHT) {
    const lines = await db
      .from('user_missing_parts')
      .join('user_sets', 'user_sets.id', 'user_missing_parts.user_set_id')
      .join('set_parts', 'set_parts.id', 'user_missing_parts.set_part_id')
      .where('user_sets.status', 'owned')
      .select(
        'set_parts.bricklink_part as bricklinkPart',
        'set_parts.part_num as partNum',
        'set_parts.bricklink_color as bricklinkColor',
        'user_missing_parts.quantity as quantity'
      )
    return this.refresh(wantedItems(lines).items, limit)
  }
}
