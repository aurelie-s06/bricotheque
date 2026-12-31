import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import BrickSet from '#models/brick_set'
import CatalogueFilter from '#services/admin/catalogue_filter'
import { PARTS_AHEAD_PER_NIGHT } from '#services/rebrickable/set_parts_importer'
import { setPath } from '#helpers/urls'

const PER_PAGE = 50
const FILTERS = ['missing', 'waiting', 'empty', 'ready'] as const
type Filter = (typeof FILTERS)[number]

type Filterable = { whereRaw(sql: string): unknown }

const HAS_LINES = 'EXISTS (SELECT 1 FROM `set_parts` WHERE `set_parts`.`set_id` = `sets`.`id`)'
const CONDITIONS: Record<Filter, string> = {
  /** Sets with parts whose list was never loaded */
  missing: "`parts_fetched_at` IS NULL AND `kind` = 'set' AND `num_parts` > 0",
  /** Asked for on the site or in a collection: filled next night */
  waiting:
    '`parts_fetched_at` IS NULL AND (`parts_requested_at` IS NOT NULL OR `id` IN ' +
    "(SELECT `set_id` FROM `user_sets` WHERE `status` = 'owned'))",
  /** Loaded, but Rebrickable has no parts for them */
  empty: `\`parts_fetched_at\` IS NOT NULL AND NOT ${HAS_LINES}`,
  ready: `\`parts_fetched_at\` IS NOT NULL AND ${HAS_LINES}`,
}

function only<Query extends Filterable>(query: Query, filter: Filter) {
  query.whereRaw(`(${CONDITIONS[filter]})`)
  return query
}

/** Back office: which sets have their parts list, and which do not */
export default class PartsListsController {
  /** GET /admin/listes-de-pieces?statut=missing|waiting|empty|ready&theme=slug&q=&page= */
  async index({ inertia, request }: HttpContext) {
    const filter: Filter = FILTERS.includes(request.input('statut'))
      ? request.input('statut')
      : 'missing'
    const catalogueFilter = await CatalogueFilter.parse(request.qs())
    const page = Math.max(1, Number(request.input('page', 1)) || 1)

    const query = only(BrickSet.query(), filter)
    if (filter === 'empty' || filter === 'ready') query.orderBy('parts_fetched_at', 'desc')
    // Latest and biggest sets first, as the nightly update fills them
    query.orderBy('year', 'desc').orderBy('num_parts', 'desc').orderBy('id')
    catalogueFilter.apply(query, 'sets')

    const count = async (state: Filter) => {
      const [row] = await only(db.from('sets'), state).count('* as total')
      return Number(row.total)
    }
    const [result, , missing, waiting, empty, ready] = await Promise.all([
      query.paginate(page, PER_PAGE),
      catalogueFilter.countLeft(only(db.from('sets'), filter), 'sets'),
      ...FILTERS.map(count),
    ])

    return inertia.render('admin/parts_lists', {
      filter,
      filters: catalogueFilter.toProps(),
      counts: { missing, waiting, empty, ready },
      aheadPerNight: PARTS_AHEAD_PER_NIGHT,
      items: result.all().map((set) => ({
        id: set.id,
        setNum: set.setNum,
        name: set.name,
        nameFr: set.nameFr,
        year: set.year,
        numParts: set.numParts,
        url: `${setPath(set)}/pieces`,
      })),
      pagination: {
        currentPage: result.currentPage,
        lastPage: result.lastPage,
        total: result.total,
        perPage: result.perPage,
      },
    })
  }
}
