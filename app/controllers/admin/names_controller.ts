import type { HttpContext } from '@adonisjs/core/http'
import { Exception } from '@adonisjs/core/exceptions'
import vine from '@vinejs/vine'
import db from '@adonisjs/lucid/services/db'
import BrickSet from '#models/brick_set'
import Minifig from '#models/minifig'
import CatalogueFilter from '#services/admin/catalogue_filter'
import { parseLocked, serializeLocked } from '#services/catalogue/locked_fields'
import UntranslatedNames, { type NameKind } from '#services/translation/untranslated_names'
import { nowForSql } from '#services/rebrickable/bulk'
import { resolveLocale } from '#helpers/locale'
import { serverMessage } from '#helpers/server_messages'
import { minifigPath, setPath } from '#helpers/urls'
import { validationMessages } from '#validators/messages'

const PER_PAGE = 50
const FILTERS = ['todo', 'check', 'done', 'all'] as const
type Filter = (typeof FILTERS)[number]

const nameValidator = vine.create({
  /** Typed by hand: locked, the name files no longer replace it */
  nameFr: vine.string().trim().maxLength(255).optional(),
})

const kindOf = (value: unknown): NameKind => (value === 'minifigs' ? 'minifigs' : 'sets')

async function countToCheck(kind: NameKind) {
  const [row] = await db.from(kind).whereNotNull('name_fr_check').count('* as total')
  return Number(row.total)
}

/**
 * Back office: French names of the sets and minifigs, apart from the
 * descriptions. Opens on the names still in English.
 */
export default class NamesController {
  /** GET /admin/traductions/noms?type=minifigs&statut=todo|check|done|all&theme=slug&q=&page= */
  async index({ inertia, request }: HttpContext) {
    const kind = kindOf(request.input('type'))
    const filter: Filter = FILTERS.includes(request.input('statut'))
      ? request.input('statut')
      : 'todo'
    const catalogueFilter = await CatalogueFilter.parse(request.qs())
    const page = Math.max(1, Number(request.input('page', 1)) || 1)

    const query = kind === 'sets' ? BrickSet.query() : Minifig.query()
    if (filter === 'todo') {
      UntranslatedNames.only(query)
      // Without any French name first
      query.orderByRaw("COALESCE(`name_fr`, '') <> ''")
    }
    if (filter === 'done') UntranslatedNames.except(query)
    if (filter === 'check') query.whereNotNull('name_fr_check')
    // Real sets before the books, key rings…
    if (kind === 'sets') query.orderByRaw("`kind` = 'set' DESC")
    query
      .orderBy(kind === 'sets' ? 'year' : 'year_first', 'desc')
      .orderBy(kind === 'sets' ? 'set_num' : 'fig_num', 'asc')
    catalogueFilter.apply(query, kind)

    const [result, , setsTodo, minifigsTodo, setsCheck, minifigsCheck] = await Promise.all([
      query.paginate(page, PER_PAGE),
      catalogueFilter.countLeft(UntranslatedNames.only(db.from(kind)), kind),
      UntranslatedNames.count('sets'),
      UntranslatedNames.count('minifigs'),
      countToCheck('sets'),
      countToCheck('minifigs'),
    ])

    return inertia.render('admin/names', {
      kind,
      filter,
      filters: catalogueFilter.toProps(),
      counts: {
        todo: { sets: setsTodo, minifigs: minifigsTodo },
        check: { sets: setsCheck, minifigs: minifigsCheck },
      },
      items: (result.all() as (BrickSet | Minifig)[]).map((item) => ({
        id: item.id,
        number: item instanceof BrickSet ? item.setNum : item.figNum,
        name: item.name,
        nameFr: item.nameFr ?? '',
        /** Why the French name is doubtful, or null */
        check: item.nameFrCheck,
        url: item instanceof BrickSet ? setPath(item) : minifigPath(item),
      })),
      pagination: {
        currentPage: result.currentPage,
        lastPage: result.lastPage,
        total: result.total,
        perPage: result.perPage,
      },
    })
  }

  /**
   * PUT /admin/traductions/noms/:kind/:id: saves the French name and locks
   * it, even unchanged (confirmed as it is). Emptied: released, the name
   * files give it back the next night.
   */
  async update({ params, request, session, response }: HttpContext) {
    const locale = resolveLocale(request)
    const kind = kindOf(params.kind)
    const item = kind === 'sets' ? await BrickSet.find(params.id) : await Minifig.find(params.id)
    if (!item) throw new Exception('Élément introuvable', { status: 404, code: 'E_NOT_FOUND' })
    const data = await request.validateUsing(nameValidator, {
      messagesProvider: validationMessages(locale),
    })
    const nameFr = data.nameFr || null
    const locked = parseLocked(item.lockedFields)
    if (nameFr) locked.add('name_fr')
    else locked.delete('name_fr')

    await db
      .from(kind)
      .where('id', item.id)
      .update({
        name_fr: nameFr,
        name_fr_check: null,
        name_fr_source: nameFr ? item.name : null,
        locked_fields: serializeLocked(locked),
        // Confirmed as it is: not a new translation of the day
        ...(nameFr !== item.nameFr && { name_fr_translated_at: nameFr ? nowForSql() : null }),
      })
    session.flash(
      'success',
      serverMessage(locale, nameFr ? 'admin.names.saved' : 'admin.names.cleared', {
        name: item.name,
      })
    )
    return response.redirect().back()
  }
}
