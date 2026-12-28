import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import mail from '@adonisjs/mail/services/main'
import logger from '@adonisjs/core/services/logger'
import env from '#start/env'
import User from '#models/user'
import { isLocale, DEFAULT_LOCALE } from '#helpers/locale'
import { SiteAlertMail, type SiteProblems } from '#mails/account_mails'
import { QUOTA_SOURCES, type QuotaSource } from '#services/admin/quota_history'

/** A quota above this share is announced */
export const QUOTA_ALERT_PERCENT = 90

const SOURCE_NAMES: Record<QuotaSource, string> = {
  deepl: 'DeepL',
  brickset: 'Brickset',
  pictures: 'Brickset (photos)',
}

const percentOf = (used: number, quota: number) =>
  quota > 0 ? Math.round((used / quota) * 100) : 0

/**
 * Email to the administrators after the nightly update when something
 * failed, or when a quota went past 90 %. A quota is announced once: not
 * again while it stays above (DeepL counts the whole month).
 */
export default class SiteAlerts {
  /** Quotas that went past the limit today (they were below yesterday) */
  static async quotas(now: DateTime = DateTime.utc()): Promise<SiteProblems['quotas']> {
    const today = now.toISODate()!
    const yesterday = now.minus({ days: 1 }).toISODate()!
    const rows = await db
      .from('quota_usages')
      .whereIn('day', [today, yesterday])
      .select('day', 'source', 'used', 'quota')
    const dayOf = (value: unknown) =>
      value instanceof Date ? DateTime.fromJSDate(value).toISODate() : String(value).slice(0, 10)
    const find = (source: string, day: string) =>
      rows.find((row) => row.source === source && dayOf(row.day) === day)

    const alerts: SiteProblems['quotas'] = []
    for (const source of QUOTA_SOURCES) {
      const current = find(source, today)
      if (!current) continue
      const percent = percentOf(Number(current.used), Number(current.quota))
      if (percent < QUOTA_ALERT_PERCENT) continue
      const before = find(source, yesterday)
      // DeepL starts again each month: the 1st, yesterday does not count
      const sameMonth = source !== 'deepl' || now.day !== 1
      if (
        before &&
        sameMonth &&
        percentOf(Number(before.used), Number(before.quota)) >= QUOTA_ALERT_PERCENT
      ) {
        continue
      }
      alerts.push({
        source: SOURCE_NAMES[source],
        used: Number(current.used),
        quota: Number(current.quota),
        percent,
      })
    }
    return alerts
  }

  /** Sends the email when there is something to say; the number of emails sent */
  static async notify(failures: string[], now: DateTime = DateTime.utc()): Promise<number> {
    const problems: SiteProblems = { failures, quotas: await this.quotas(now) }
    if (problems.failures.length === 0 && problems.quotas.length === 0) return 0
    const admins = await User.query().where('is_admin', true)
    const healthUrl = `${env.get('APP_URL').replace(/\/$/, '')}/admin/sante`
    let sent = 0
    for (const admin of admins) {
      const locale = isLocale(admin.locale) ? admin.locale : DEFAULT_LOCALE
      try {
        await mail.send(new SiteAlertMail(admin, locale, problems, healthUrl))
        sent++
      } catch (error) {
        logger.error({ err: error, userId: admin.id }, 'Alerte du site non envoyée')
      }
    }
    return sent
  }
}
