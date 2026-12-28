import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'

export const QUOTA_SOURCES = ['deepl', 'brickset', 'pictures'] as const
export type QuotaSource = (typeof QUOTA_SOURCES)[number]

/** Days shown on the health page */
export const HISTORY_DAYS = 30

/** used is null on a day without any record */
export type QuotaDay = { day: string; used: number | null; quota: number | null }

/**
 * History of the quotas: the highest use seen each day (UTC, like the
 * Brickset counter), saved by the nightly update and each visit of the
 * health page.
 */
export default class QuotaHistory {
  static async record(
    source: QuotaSource,
    used: number,
    quota: number,
    now: DateTime = DateTime.utc()
  ) {
    const day = now.toISODate()
    await db.rawQuery(
      'INSERT INTO quota_usages (day, source, used, quota) VALUES (?, ?, ?, ?) ' +
        'ON DUPLICATE KEY UPDATE used = GREATEST(used, VALUES(used)), quota = VALUES(quota)',
      [day, source, Math.max(0, Math.round(used)), Math.max(0, Math.round(quota))]
    )
  }

  /** The last days of each key, oldest first, every day present */
  static async history(
    days = HISTORY_DAYS,
    now: DateTime = DateTime.utc()
  ): Promise<Record<QuotaSource, QuotaDay[]>> {
    const since = now.minus({ days: days - 1 }).toISODate()!
    const rows = await db
      .from('quota_usages')
      .where('day', '>=', since)
      .orderBy('day')
      .select('day', 'source', 'used', 'quota')
    const known = new Map<string, QuotaDay>()
    for (const row of rows) {
      const day =
        row.day instanceof Date
          ? DateTime.fromJSDate(row.day).toISODate()!
          : String(row.day).slice(0, 10)
      known.set(`${row.source}/${day}`, { day, used: Number(row.used), quota: Number(row.quota) })
    }
    const calendar = Array.from({ length: days }, (_, index) =>
      now.minus({ days: days - 1 - index }).toISODate()!
    )
    const result = Object.fromEntries(
      QUOTA_SOURCES.map((source) => [
        source,
        calendar.map((day) => known.get(`${source}/${day}`) ?? { day, used: null, quota: null }),
      ])
    ) as Record<QuotaSource, QuotaDay[]>
    return result
  }
}
