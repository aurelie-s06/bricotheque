import { DateTime } from 'luxon'
import logger from '@adonisjs/core/services/logger'
import db from '@adonisjs/lucid/services/db'
import mail from '@adonisjs/mail/services/main'
import { signedUrlFor } from '@adonisjs/core/services/url_builder'
import { routesReady } from '#helpers/routes_ready'
import env from '#start/env'
import User from '#models/user'
import { NewSetsMail } from '#mails/account_mails'
import { isLocale } from '#helpers/locale'
import { setPath } from '#helpers/urls'
import { mailImage } from '#helpers/mail_images'

/** Sets written in one email; the others are counted ("and 12 more") */
export const MAIL_LIMIT = 20
/** The "latest additions" page covers this period */
export const RECENT_DAYS = 30

const UNSUBSCRIBE_PURPOSE = 'new-sets-alerts-unsubscribe'

const siteUrl = () => env.get('APP_URL').replace(/\/$/, '')

/**
 * Sets added to the catalogue after a moment. The very first import (the
 * whole catalogue at once) is not news: sets created that day are left out.
 */
export function addedSince(since: DateTime) {
  return db
    .from('sets')
    .where('kind', 'set')
    .where('created_at', '>', since.toSQL({ includeOffset: false })!)
    .where(
      'created_at',
      '>=',
      db.raw(
        '(SELECT DATE_ADD(DATE(MIN(`first`.`created_at`)), INTERVAL 1 DAY) FROM `sets` AS `first`)'
      )
    )
}

/**
 * Email to the members who asked for it: the sets added to the catalogue
 * since their last email (or since they turned it on). At most one email
 * per night, run after the update.
 */
export default class NewSetsAlerts {
  static unsubscribeUrl(user: User) {
    routesReady()
    const path = signedUrlFor(
      'new_sets_alerts.unsubscribe',
      { id: user.id },
      { purpose: UNSUBSCRIBE_PURPOSE }
    )
    return `${siteUrl()}${path}`
  }

  static isValidUnsubscribe(request: { hasValidSignature(purpose?: string): boolean }) {
    return request.hasValidSignature(UNSUBSCRIBE_PURPOSE)
  }

  static #members() {
    return User.query().where('new_sets_alerts', true).whereNotNull('email_verified_at')
  }

  /** Members who asked for these emails */
  static async countMembers() {
    const members = await this.#members()
    return members.length
  }

  /**
   * Returns the number of emails sent. An email that fails does not stop
   * the others: its member gets the same sets the next night.
   */
  static async run(now = DateTime.utc()) {
    let sent = 0
    for (const user of await this.#members()) {
      try {
        if (await this.#notify(user, now)) sent++
      } catch (error) {
        logger.error({ err: error, userId: user.id }, 'Alerte nouveaux sets non envoyée')
      }
    }
    return sent
  }

  /** True when an email was sent */
  static async #notify(user: User, now: DateTime) {
    // Turned on without a date (should not happen): starts from now
    const since = user.newSetsAlertedAt ?? now
    const [{ total }] = await addedSince(since).count('* as total')
    const count = Number(total)
    if (count > 0) {
      const rows: {
        set_num: string
        slug: string
        name: string
        name_fr: string | null
        year: number | null
        img_url: string | null
        img_url_manual: string | null
        img_broken_at: unknown
      }[] = await addedSince(since)
        .orderBy('created_at', 'desc')
        .orderBy('set_num', 'asc')
        .limit(MAIL_LIMIT)
        .select(
          'set_num',
          'slug',
          'name',
          'name_fr',
          'year',
          'img_url',
          'img_url_manual',
          'img_broken_at'
        )
      const locale = isLocale(user.locale) ? user.locale : 'fr'
      await mail.send(
        new NewSetsMail(user, locale, {
          sets: rows.map((row) => ({
            setNum: row.set_num,
            name: (locale === 'fr' && row.name_fr) || row.name,
            url: `${siteUrl()}${setPath({ setNum: row.set_num, slug: row.slug })}`,
            year: row.year,
            image: mailImage(row),
          })),
          total: count,
          pageUrl: `${siteUrl()}/nouveautes/ajouts`,
          unsubscribeUrl: this.unsubscribeUrl(user),
        })
      )
    }
    user.newSetsAlertedAt = now
    await user.save()
    return count > 0
  }
}
