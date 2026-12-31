import type { HttpContext } from '@adonisjs/core/http'
import { Exception } from '@adonisjs/core/exceptions'
import vine from '@vinejs/vine'
import db from '@adonisjs/lucid/services/db'
import BrickSet from '#models/brick_set'
import { parseLocked, serializeLocked } from '#services/catalogue/locked_fields'
import CatalogueFilter from '#services/admin/catalogue_filter'
import SiteHealth from '#services/admin/site_health'
import { sha1 } from '#services/translation/description_translator'
import TranslationCheck, { checkedHash, setIssues } from '#services/translation/translation_check'
import { nowForSql } from '#services/rebrickable/bulk'
import { resolveLocale } from '#helpers/locale'
import { serverMessage } from '#helpers/server_messages'
import { setPath } from '#helpers/urls'
import { validationMessages } from '#validators/messages'

const PER_PAGE = 20
const FILTERS = ['todo', 'done', 'check', 'all'] as const
type Filter = (typeof FILTERS)[number]

const translationValidator = vine.create({
  // Corrected by hand: locked, the imports no longer replace it
  description: vine.string().trim().minLength(1).maxLength(20000).optional(),
  descriptionFr: vine.string().trim().maxLength(20000).optional(),
  /** Typed by hand: locked, the name files no longer replace it */
  nameFr: vine.string().trim().maxLength(255).optional(),
})

const hasEnglish = (query: ReturnType<typeof db.from>) =>
  query.whereNotNull('description').where('description', '<>', '')

export const describeTranslation = (set: BrickSet) => ({
  id: set.id,
  setNum: set.setNum,
  name: set.name,
  nameFr: set.nameFr ?? '',
  url: setPath(set),
  description: set.description ?? '',
  descriptionFr: set.descriptionFr ?? '',
  translatedAt: set.descriptionFr ? (set.descriptionFrTranslatedAt?.toISO() ?? null) : null,
  issues:
    set.description && set.descriptionFr
      ? setIssues(set.description, set.descriptionFr, set.descriptionFrCheckedHash)
      : [],
  /** Layout accepted by hand for these exact texts */
  accepted: Boolean(
    set.description &&
    set.descriptionFr &&
    set.descriptionFrCheckedHash === checkedHash(set.description, set.descriptionFr)
  ),
  /** English text corrected by hand (Brickset no longer replaces it) */
  englishLocked: parseLocked(set.lockedFields).has('description'),
})

/**
 * Back office: French descriptions typed directly in the site, from the
 * list of the sets to translate.
 */
export default class TranslationsController {
  /** GET /admin/traductions?statut=todo|done|check|all&theme=slug&q=&page= */
  async index({ inertia, request }: HttpContext) {
    const filter: Filter = FILTERS.includes(request.input('statut'))
      ? request.input('statut')
      : 'todo'
    const catalogueFilter = await CatalogueFilter.parse(request.qs())
    const page = Math.max(1, Number(request.input('page', 1)) || 1)

    const query = BrickSet.query().whereNotNull('description').where('description', '<>', '')
    if (filter === 'todo')
      query.where((sub) => sub.whereNull('description_fr').orWhere('description_fr', ''))
    if (filter === 'done') query.whereNotNull('description_fr').where('description_fr', '<>', '')
    const toCheck = await TranslationCheck.setsToCheck()
    if (filter === 'check') query.whereIn('id', toCheck)
    // Translated sets: the latest translations first
    if (filter === 'done' || filter === 'check') {
      query.orderBy('description_fr_translated_at', 'desc')
    }
    query.orderBy('year', 'desc').orderBy('set_num', 'asc')
    catalogueFilter.apply(query, 'sets')
    // The page, the sets left per theme and the counts: all at once
    const [result, , [counts], [names]] = await Promise.all([
      query.paginate(page, PER_PAGE),
      catalogueFilter.countLeft(
        hasEnglish(db.from('sets')).where((sub) =>
          sub.whereNull('description_fr').orWhere('description_fr', '')
        ),
        'sets'
      ),
      hasEnglish(db.from('sets')).select(
        db.raw("SUM(description_fr IS NOT NULL AND description_fr <> '') as translated"),
        db.raw('COUNT(*) as total')
      ),
      db
        .from('sets')
        .select(db.raw('SUM(name_fr IS NOT NULL) as done'), db.raw('COUNT(*) as total')),
    ])
    const translated = Number(counts.translated ?? 0)

    return inertia.render('admin/translations', {
      filter,
      filters: catalogueFilter.toProps(),
      counts: {
        translated,
        toTranslate: Number(counts.total) - translated,
        toCheck: toCheck.length,
        /** French names of the sets */
        names: Number(names.done ?? 0),
        namesTotal: Number(names.total),
      },
      items: result.all().map(describeTranslation),
      pagination: {
        currentPage: result.currentPage,
        lastPage: result.lastPage,
        total: result.total,
        perPage: result.perPage,
      },
    })
  }

  /** GET /admin/traductions/suivi: progress, translations per day, latest sets */
  async progress({ inertia }: HttpContext) {
    return inertia.render('admin/translations_progress', await SiteHealth.translationsProgress())
  }

  /** PUT /admin/traductions/:id: saves the English text (if changed) and the French one */
  async update({ params, request, session, response }: HttpContext) {
    const locale = resolveLocale(request)
    const set = await BrickSet.find(params.id)
    if (!set || !set.description) {
      throw new Exception('Set introuvable', { status: 404, code: 'E_NOT_FOUND' })
    }
    const data = await request.validateUsing(translationValidator, {
      messagesProvider: validationMessages(locale),
    })
    const french = data.descriptionFr || null
    const english = data.description ?? set.description
    // Line breaks typed in a form come as \r\n
    const englishChanged = english.replace(/\r\n/g, '\n') !== set.description.replace(/\r\n/g, '\n')
    const locked = parseLocked(set.lockedFields)
    if (englishChanged) locked.add('description')
    // French name: locked once typed, released once emptied (the files give it back)
    // An emptied field comes as undefined after validation: its presence in the form tells
    const nameFr = 'nameFr' in request.all() ? data.nameFr || null : undefined
    const nameChanged = nameFr !== undefined && nameFr !== (set.nameFr ?? null)
    if (nameChanged) {
      if (nameFr) locked.add('name_fr')
      else locked.delete('name_fr')
    }

    await db
      .from('sets')
      .where('id', set.id)
      .update({
        ...(englishChanged && { description: english }),
        ...((englishChanged || nameChanged) && { locked_fields: serializeLocked(locked) }),
        ...(nameChanged && {
          name_fr: nameFr,
          name_fr_source: nameFr ? set.name : null,
          name_fr_translated_at: nameFr ? nowForSql() : null,
        }),
        description_fr: french,
        // Marked up to date with the current English text (the automatic
        // translation command then leaves it alone)
        description_fr_source_hash: french ? sha1(english) : null,
        description_fr_translated_at: french ? nowForSql() : null,
      })
    session.flash(
      'success',
      serverMessage(locale, french ? 'admin.translations.saved' : 'admin.translations.cleared', {
        name: set.name,
      })
    )
    return response.redirect().back()
  }

  /**
   * POST /admin/traductions/:id/valider: the layout is right as it is
   * (e.g. a paragraph merged on purpose). Asked again if a text changes.
   */
  async accept({ params, request, session, response }: HttpContext) {
    const set = await BrickSet.find(params.id)
    if (!set?.description || !set.descriptionFr) {
      throw new Exception('Traduction introuvable', { status: 404, code: 'E_NOT_FOUND' })
    }
    await db
      .from('sets')
      .where('id', set.id)
      .update({ description_fr_checked_hash: checkedHash(set.description, set.descriptionFr) })
    session.flash(
      'success',
      serverMessage(resolveLocale(request), 'admin.translations.accepted', { name: set.name })
    )
    return response.redirect().back()
  }
}
