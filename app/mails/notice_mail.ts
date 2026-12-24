import { BaseMail } from '@adonisjs/mail'
import type { Locale } from '#helpers/locale'
import { serverMessage } from '#helpers/server_messages'
import { legalInfo } from '#helpers/legal'

/** A set shown with its picture in an email */
export type MailSet = {
  /** "75192" (version 1 written without "-1") */
  number: string
  name: string
  url: string
  /** Picture address, or null (a "no picture" box then) */
  image: string | null
  /** Under the name, after the number: the year, a date… */
  meta: string | null
}

/** Colours of the bricks in front of the section titles */
export const SECTION_COLORS = {
  yellow: '#F2B11F',
  red: '#B8381F',
  blue: '#2D6CB5',
  green: '#2E7D4A',
} as const

export type MailSection = {
  title: string
  color: keyof typeof SECTION_COLORS
  sets: MailSet[]
}

export type NoticeContent = {
  subject: string
  greeting: string
  paragraphs: string[]
  /** Sets with their picture, after the paragraphs */
  sections?: MailSection[]
  /** Paragraphs after the sets */
  after?: string[]
  button?: { label: string; url: string }
  /** Small print under the button (link validity, "ignore this email"…) */
  notes?: string[]
  /** Why this email comes, and a one-click link to stop it */
  unsubscribe?: { reason: string; label: string; url: string }
  /** Preview text shown by the mailbox next to the subject */
  preheader?: string
}

/** Pairs of sets: two columns in the email, which every mailbox shows the same */
function pairs<T>(items: T[]) {
  const rows: T[][] = []
  for (let index = 0; index < items.length; index += 2) rows.push(items.slice(index, index + 2))
  return rows
}

/**
 * Email in the member's language, as HTML and plain text: account emails (confirmation,
 * password reset, security alerts) and alerts with the pictures of the sets. Every email ends
 * with a way to contact the site (Opquast rule 111).
 */
export default class NoticeMail extends BaseMail {
  constructor(
    protected recipient: string,
    protected locale: Locale,
    protected content: NoticeContent
  ) {
    super()
  }

  prepare() {
    const siteUrl = legalInfo().siteUrl.replace(/\/$/, '')
    const contactUrl = `${siteUrl}/a-propos#contact`
    const footer = serverMessage(this.locale, 'mail.footer', { url: contactUrl })
    const {
      subject,
      greeting,
      paragraphs,
      sections = [],
      after = [],
      button,
      notes = [],
      unsubscribe,
      preheader,
    } = this.content
    const line = (set: MailSet) => [set.number, set.meta].filter(Boolean).join(' · ')

    this.message
      .to(this.recipient)
      .subject(subject)
      .htmlView('emails/notice', {
        locale: this.locale,
        subject,
        preheader: preheader ?? null,
        siteUrl,
        greeting,
        paragraphs,
        sections: sections.map((section) => ({
          title: section.title,
          color: SECTION_COLORS[section.color],
          rows: pairs(section.sets.map((set) => ({ ...set, line: line(set) }))),
        })),
        after,
        button,
        notes,
        unsubscribe: unsubscribe ?? null,
        noPicture: serverMessage(this.locale, 'mail.noPicture'),
        footer,
        contactUrl,
      })
      .text(
        [
          greeting,
          '',
          ...paragraphs,
          ...sections.flatMap((section) => [
            '',
            section.title,
            ...section.sets.map(
              (set) => `• ${set.number} ${set.name}${set.meta ? ` – ${set.meta}` : ''} : ${set.url}`
            ),
          ]),
          ...(after.length ? ['', ...after] : []),
          ...(button ? ['', `${button.label} : ${button.url}`] : []),
          '',
          ...notes,
          ...(unsubscribe
            ? [`${unsubscribe.reason} ${unsubscribe.label} : ${unsubscribe.url}`]
            : []),
          '',
          '--',
          footer,
        ].join('\n')
      )
  }
}
