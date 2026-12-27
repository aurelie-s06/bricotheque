import type { HttpContext } from '@adonisjs/core/http'
import { Exception } from '@adonisjs/core/exceptions'
import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import BrickSet from '#models/brick_set'
import BrickSetTransformer from '#transformers/brick_set_transformer'
import { addedSince, RECENT_DAYS } from '#services/new_sets_alerts'

/** Oldest month with a page */
export const FIRST_YEAR = 1949
const FIRST_MONTH = DateTime.fromObject({ year: FIRST_YEAR, month: 1 }, { zone: 'utc' })
/** Months offered as shortcuts above the list */
const RECENT_MONTHS = 12
/** Coming months with announced release dates, shown after the current one */
const MONTHS_AHEAD = 12
/** A month rarely has more sets; the list stays on one page */
const MAX_SETS = 300
const RETIRING_PER_PAGE = 48
/** "Leaving soon": the coming months with a known last day on sale */
const RETIRING_MONTHS = 12

/** "2026-11" → first day of the month, or null */
function parseMonth(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}$/.test(value)) return null
  const month = DateTime.fromFormat(value, 'yyyy-LL', { zone: 'utc' })
  return month.isValid ? month : null
}

/**
 * Coming months with at least one announced release date, and how many
 * sets come out then (estimate from the dates known today).
 */
async function comingMonths(thisMonth: DateTime) {
  const rows: { month: string; total: number }[] = await db
    .from('sets')
    .where('kind', 'set')
    .where('date_first_available', '>=', thisMonth.plus({ months: 1 }).toISODate()!)
    .where('date_first_available', '<', thisMonth.plus({ months: MONTHS_AHEAD + 1 }).toISODate()!)
    .groupByRaw("DATE_FORMAT(`date_first_available`, '%Y-%m')")
    .select(db.raw("DATE_FORMAT(`date_first_available`, '%Y-%m') AS month"))
    .count('* as total')
  return rows
    .map((row) => ({ month: String(row.month), count: Number(row.total) }))
    .sort((a, b) => a.month.localeCompare(b.month))
}

/**
 * "Nouveautés du mois": the sets that came out in a month, and for the
 * coming months the sets announced with a release date then (an estimate
 * that can still change). Filled by the nightly update.
 */
export default class NewsController {
  /** GET /nouveautes/ajouts: the sets added to the catalogue lately, by day */
  async added({ inertia }: HttpContext) {
    const since = DateTime.utc().minus({ days: RECENT_DAYS }).startOf('day')
    const rows: { id: number; day: string }[] = await addedSince(since)
      .orderBy('created_at', 'desc')
      .orderBy('set_num', 'asc')
      .limit(MAX_SETS)
      .select('id', db.raw("DATE_FORMAT(created_at, '%Y-%m-%d') AS day"))
    const sets = await BrickSet.query().whereIn(
      'id',
      rows.map((row) => row.id)
    )
    const byId = new Map(sets.map((set) => [set.id, set]))
    const ordered = rows.flatMap((row) => byId.get(row.id) ?? [])

    return inertia.render('news/added', {
      days: RECENT_DAYS,
      sets: BrickSetTransformer.transform(ordered),
      addedOn: Object.fromEntries(rows.map((row) => [row.id, String(row.day)])),
    })
  }

  /**
   * GET /nouveautes (this month), GET /nouveautes/:month (e.g. 2026-11),
   * and GET /nouveautes?annee=2020&mois=03 (the "other month" form)
   */
  async show({ params, request, response, inertia }: HttpContext) {
    const today = DateTime.utc().startOf('day')
    const thisMonth = today.startOf('month')

    const year = request.input('annee')
    const monthNumber = request.input('mois')
    if (!params.month && year && monthNumber) {
      return response
        .redirect()
        .clearQs()
        .toPath(
          `/nouveautes/${String(year).padStart(4, '0')}-${String(monthNumber).padStart(2, '0')}`
        )
    }

    const month = params.month ? parseMonth(params.month) : thisMonth
    if (!month || month < FIRST_MONTH || month > thisMonth.plus({ months: MONTHS_AHEAD })) {
      throw new Exception('Mois introuvable', { status: 404, code: 'E_MONTH_NOT_FOUND' })
    }
    if (params.month && month.equals(thisMonth)) {
      return response.redirect().clearQs().status(301).toPath('/nouveautes')
    }

    // A coming month: the sets announced then; otherwise the sets already out
    const isFuture = month > thisMonth
    const end = isFuture ? month.endOf('month') : DateTime.min(month.endOf('month'), today)
    const sets = await BrickSet.query()
      .where('kind', 'set')
      .whereBetween('date_first_available', [month.toISODate()!, end.toISODate()!])
      .orderBy('date_first_available', isFuture ? 'asc' : 'desc')
      .orderBy('set_num', 'asc')
      .limit(MAX_SETS)

    return inertia.render('news/show', {
      month: month.toFormat('yyyy-LL'),
      thisMonth: thisMonth.toFormat('yyyy-LL'),
      isFuture,
      recentMonths: Array.from({ length: RECENT_MONTHS }, (_, index) =>
        thisMonth.minus({ months: index }).toFormat('yyyy-LL')
      ),
      comingMonths: await comingMonths(thisMonth),
      firstYear: FIRST_YEAR,
      sets: BrickSetTransformer.transform(sets),
    })
  }

  /**
   * GET /nouveautes/bientot-retires and /nouveautes/bientot-retires/:month: the sets on sale
   * whose last day in the shops (Brickset date, may still change) falls in the coming months.
   * Without a month: the first month with such sets.
   */
  async retiring({ params, request, response, inertia }: HttpContext) {
    const today = DateTime.utc().startOf('day')
    const thisMonth = today.startOf('month')
    const until = thisMonth.plus({ months: RETIRING_MONTHS })

    const retiringSets = () =>
      db
        .from('sets')
        .where('kind', 'set')
        .where('availability_status', 'available')
        .where('date_last_available', '>=', today.toISODate()!)
        .where('date_last_available', '<', until.toISODate()!)
    const rows: { month: string; total: number }[] = await retiringSets()
      .groupByRaw("DATE_FORMAT(`date_last_available`, '%Y-%m')")
      .select(db.raw("DATE_FORMAT(`date_last_available`, '%Y-%m') AS month"))
      .count('* as total')
    const months = rows
      .map((row) => ({ month: String(row.month), count: Number(row.total) }))
      .sort((a, b) => a.month.localeCompare(b.month))

    const month = params.month ? parseMonth(params.month) : null
    if (params.month && (!month || month < thisMonth || month >= until)) {
      throw new Exception('Mois introuvable', { status: 404, code: 'E_MONTH_NOT_FOUND' })
    }
    const first = months[0]?.month ?? null
    // The first month has the short address
    if (month && month.toFormat('yyyy-LL') === first) {
      return response.redirect().status(301).toPath('/nouveautes/bientot-retires')
    }
    const shown = month?.toFormat('yyyy-LL') ?? first

    // 48 sets a page, like the catalogue: a month can have hundreds
    const total = months.find((entry) => entry.month === shown)?.count ?? 0
    const lastPage = Math.max(1, Math.ceil(total / RETIRING_PER_PAGE))
    const page = Math.min(lastPage, Math.max(1, Number(request.input('page', 1)) || 1))
    const ids: { id: number }[] = shown
      ? await retiringSets()
          .where('date_last_available', '>=', `${shown}-01`)
          .where(
            'date_last_available',
            '<',
            DateTime.fromISO(`${shown}-01`).plus({ months: 1 }).toISODate()!
          )
          .orderBy('date_last_available', 'asc')
          .orderBy('num_parts', 'desc')
          .orderBy('set_num', 'asc')
          .offset((page - 1) * RETIRING_PER_PAGE)
          .limit(RETIRING_PER_PAGE)
          .select('id')
      : []
    const sets = await BrickSet.query().whereIn(
      'id',
      ids.map((row) => row.id)
    )
    const byId = new Map(sets.map((set) => [set.id, set]))

    return inertia.render('news/retiring', {
      month: shown,
      firstMonth: first,
      months,
      sets: BrickSetTransformer.transform(ids.flatMap((row) => byId.get(row.id) ?? [])),
      pagination: { currentPage: page, lastPage, total, perPage: RETIRING_PER_PAGE },
      lastDays: Object.fromEntries(
        sets.map((set) => [set.id, set.dateLastAvailable?.toISODate() ?? null])
      ),
    })
  }
}
