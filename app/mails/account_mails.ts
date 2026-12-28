import { DateTime } from 'luxon'
import type User from '#models/user'
import type { Locale } from '#helpers/locale'
import { serverMessage } from '#helpers/server_messages'
import NoticeMail, { type MailSection, type MailSet } from '#mails/notice_mail'

type Key = Parameters<typeof serverMessage>[1]
const translator =
  (locale: Locale) =>
  (key: Key, params: Record<string, string> = {}) =>
    serverMessage(locale, key, params)

/** Link to activate a new account (sent at signup and on request) */
export class ConfirmEmailMail extends NoticeMail {
  constructor(user: User, confirmUrl: string, locale: Locale) {
    const t = translator(locale)
    super(user.email, locale, {
      subject: t('mail.confirmSubject'),
      greeting: t('mail.resetGreeting', { username: user.username }),
      paragraphs: [t('mail.confirmIntro')],
      button: { label: t('mail.confirmButton'), url: confirmUrl },
      notes: [t('mail.confirmExpiry'), t('mail.confirmIgnore')],
    })
  }
}

/**
 * Sent instead of a confirmation when someone signs up with an address that
 * already has an account: the page does not reveal it (Opquast rule 26).
 */
export class AccountExistsMail extends NoticeMail {
  constructor(user: User, loginUrl: string, forgotUrl: string, locale: Locale) {
    const t = translator(locale)
    super(user.email, locale, {
      subject: t('mail.existsSubject'),
      greeting: t('mail.resetGreeting', { username: user.username }),
      paragraphs: [t('mail.existsIntro'), t('mail.existsForgot', { url: forgotUrl })],
      button: { label: t('mail.existsButton'), url: loginUrl },
      notes: [t('mail.existsIgnore')],
    })
  }
}

/** Security alerts after a password or email change (Opquast rule 19) */
export class SecurityAlertMail extends NoticeMail {
  constructor(
    recipient: string,
    user: User,
    change: 'password' | 'email',
    forgotUrl: string,
    locale: Locale
  ) {
    const t = translator(locale)
    const date = DateTime.now()
      .setLocale(locale === 'fr' ? 'fr-FR' : 'en-GB')
      .toLocaleString(DateTime.DATETIME_FULL)
    super(recipient, locale, {
      subject: t(
        change === 'password' ? 'mail.passwordChangedSubject' : 'mail.emailChangedSubject'
      ),
      greeting: t('mail.resetGreeting', { username: user.username }),
      paragraphs: [
        change === 'password'
          ? t('mail.passwordChangedIntro', { date })
          : t('mail.emailChangedIntro', { date, email: user.email }),
        t('mail.notYou', { url: forgotUrl }),
      ],
    })
  }
}

/** Sent from the back office to check that the emails leave the server */
export class TestMail extends NoticeMail {
  constructor(user: User, locale: Locale) {
    const t = translator(locale)
    super(user.email, locale, {
      subject: t('mail.testSubject'),
      greeting: t('mail.resetGreeting', { username: user.username }),
      paragraphs: [t('mail.testIntro')],
    })
  }
}

export type SiteProblems = {
  failures: string[]
  quotas: { source: string; used: number; quota: number; percent: number }[]
}

/** To the administrators: the nightly update failed somewhere, or a quota is nearly used up */
export class SiteAlertMail extends NoticeMail {
  constructor(user: User, locale: Locale, problems: SiteProblems, healthUrl: string) {
    const t = translator(locale)
    const number = (value: number) => value.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-GB')
    const paragraphs = [t('mail.siteAlertIntro')]
    if (problems.failures.length > 0) {
      paragraphs.push(t('mail.siteAlertFailures'), ...problems.failures.map((line) => `• ${line}`))
    }
    if (problems.quotas.length > 0) {
      paragraphs.push(
        t('mail.siteAlertQuotas'),
        ...problems.quotas.map(
          (quota) =>
            `• ${t('mail.siteAlertQuota', {
              source: quota.source,
              used: number(quota.used),
              quota: number(quota.quota),
              percent: String(quota.percent),
            })}`
        )
      )
    }
    super(user.email, locale, {
      subject: t('mail.siteAlertSubject'),
      greeting: t('mail.resetGreeting', { username: user.username }),
      paragraphs,
      button: { label: t('mail.siteAlertButton'), url: healthUrl },
      notes: [t('mail.siteAlertNote')],
    })
  }
}

export type AlertedSet = {
  setNum: string
  name: string
  url: string
  date: string | null
  image: string | null
}

/** "26/11/2026" or "11/26/2026": dates of the emails, written in full */
const mailDate = (date: string | null, locale: Locale) =>
  date
    ? new Intl.DateTimeFormat(locale === 'fr' ? 'fr-FR' : 'en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(new Date(`${date}T12:00:00Z`))
    : '–'

/** "75192" for version 1, "75192-2" otherwise */
const shortNumber = (setNum: string) => setNum.replace(/-1$/, '')

/** Sets of the wishlist that came out, or leave the shops soon */
export class WishlistAlertMail extends NoticeMail {
  constructor(
    user: User,
    locale: Locale,
    data: {
      released: AlertedSet[]
      retiring: AlertedSet[]
      wishlistUrl: string
      unsubscribeUrl: string
    }
  ) {
    const t = translator(locale)
    const toMailSet = (set: AlertedSet, key: 'mail.alertSince' | 'mail.alertUntil'): MailSet => ({
      number: shortNumber(set.setNum),
      name: set.name,
      url: set.url,
      image: set.image,
      meta: t(key, { date: mailDate(set.date, locale) }),
    })
    const sections: MailSection[] = []
    if (data.released.length) {
      sections.push({
        title: t('mail.alertReleased'),
        color: 'green',
        sets: data.released.map((set) => toMailSet(set, 'mail.alertSince')),
      })
    }
    if (data.retiring.length) {
      sections.push({
        title: t('mail.alertRetiring'),
        color: 'red',
        sets: data.retiring.map((set) => toMailSet(set, 'mail.alertUntil')),
      })
    }
    const names = [...data.released, ...data.retiring].map((set) => set.name)
    super(user.email, locale, {
      subject: t('mail.alertSubject'),
      preheader: names.slice(0, 3).join(', '),
      greeting: t('mail.resetGreeting', { username: user.username }),
      paragraphs: [],
      sections,
      button: { label: t('mail.alertButton'), url: data.wishlistUrl },
      unsubscribe: {
        reason: t('mail.alertReason'),
        label: t('mail.unsubscribeLink'),
        url: data.unsubscribeUrl,
      },
    })
  }
}

export type NewSet = {
  setNum: string
  name: string
  url: string
  year: number | null
  image: string | null
}

/** Sets added to the catalogue since the last email */
export class NewSetsMail extends NoticeMail {
  constructor(
    user: User,
    locale: Locale,
    data: { sets: NewSet[]; total: number; pageUrl: string; unsubscribeUrl: string }
  ) {
    const t = translator(locale)
    const count = String(data.total)
    super(user.email, locale, {
      subject: t(data.total > 1 ? 'mail.newSetsSubjectMany' : 'mail.newSetsSubjectOne', {
        count,
      }),
      preheader: data.sets
        .slice(0, 3)
        .map((set) => set.name)
        .join(', '),
      greeting: t('mail.resetGreeting', { username: user.username }),
      paragraphs: [t(data.total > 1 ? 'mail.newSetsIntroMany' : 'mail.newSetsIntroOne', { count })],
      sections: [
        {
          title: t('mail.newSetsSection'),
          color: 'yellow',
          sets: data.sets.map((set) => ({
            number: shortNumber(set.setNum),
            name: set.name,
            url: set.url,
            image: set.image,
            meta: set.year ? String(set.year) : null,
          })),
        },
      ],
      after:
        data.total > data.sets.length
          ? [t('mail.newSetsMore', { count: String(data.total - data.sets.length) })]
          : [],
      button: { label: t('mail.newSetsButton'), url: data.pageUrl },
      unsubscribe: {
        reason: t('mail.newSetsReason'),
        label: t('mail.unsubscribeLink'),
        url: data.unsubscribeUrl,
      },
    })
  }
}
