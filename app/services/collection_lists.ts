import { priceCurrency, type Locale } from '#helpers/locale'
import db from '@adonisjs/lucid/services/db'
import ThemeTree from '#services/catalogue/theme_tree'
import { filtersToQuery, parseSetFilters } from '#services/catalogue/set_filters'
import { SETS_PER_PAGE, setCatalogueQuery } from '#services/catalogue/set_query'
import {
  MINIFIGS_PER_PAGE,
  minifigCatalogueQuery,
  minifigFiltersToQuery,
  parseMinifigFilters,
} from '#services/catalogue/minifig_query'
import BrickSetTransformer from '#transformers/brick_set_transformer'
import MinifigTransformer from '#transformers/minifig_transformer'
import type { CollectionStatus } from '#services/collection'
import { BUILD_STATUSES, type BuildStatus } from '#services/build_tracking'
import { SET_STATES, stateOf, type SetState } from '#services/set_state'
import BrickSet from '#models/brick_set'

export const CONDITIONS = ['in_box', 'sealed', 'partial'] as const
type Condition = (typeof CONDITIONS)[number]

const pagination = (page: {
  currentPage: number
  lastPage: number
  total: number
  perPage: number
}) => ({
  currentPage: page.currentPage,
  lastPage: page.lastPage,
  total: page.total,
  perPage: page.perPage,
})

/**
 * Sets or minifigs of one user's collection or wishlist, with the same
 * filters as the catalogue (plus the condition of owned sets).
 */
/** Filter value of the sets whose condition or build is not filled in */
export const NOT_SET = 'aucun'
/** Filter values: complete, or incomplete (chosen, or parts noted as missing) */
export const COMPLETE = 'complet'
export const INCOMPLETE = 'incomplet'

export async function setsOfUser(
  userId: number,
  status: CollectionStatus,
  qs: Record<string, any>,
  locale: Locale = 'fr'
) {
  // In a collection, books and gear count too: every type by default
  const filters = parseSetFilters({ type: 'all', ...qs })
  // "aucun": the sets whose condition (or build) was never filled in
  const condition =
    CONDITIONS.includes(qs.condition) || qs.condition === NOT_SET
      ? (qs.condition as Condition | typeof NOT_SET)
      : null
  const build =
    BUILD_STATUSES.includes(qs.montage) || qs.montage === NOT_SET
      ? (qs.montage as BuildStatus | typeof NOT_SET)
      : null
  // "etat": the one state of the set page, or not filled in; "complet": complete or not
  const state =
    SET_STATES.includes(qs.etat) || qs.etat === NOT_SET
      ? (qs.etat as SetState | typeof NOT_SET)
      : null
  const completeness = qs.complet === COMPLETE || qs.complet === INCOMPLETE ? qs.complet : null
  const themes = await ThemeTree.load()

  const query = setCatalogueQuery(filters, themes, locale).whereIn('id', (sub) => {
    sub.from('user_sets').select('set_id').where({ user_id: userId, status })
    if (state && status === 'owned') {
      if (state === 'sealed' || state === 'stored') {
        sub.whereNull('build_status').where('condition', state === 'sealed' ? 'sealed' : 'in_box')
      } else if (state === NOT_SET) {
        sub
          .whereNull('build_status')
          .where((or) => or.whereNull('condition').orWhere('condition', 'partial'))
      } else {
        sub.where('build_status', state)
      }
    }
    // Incomplete: chosen so, or with parts noted as missing
    const missing = db.from('user_missing_parts').select('user_set_id')
    if (completeness === INCOMPLETE && status === 'owned') {
      sub.where((or) => or.where('complete', false).orWhereIn('id', missing))
    } else if (completeness === COMPLETE && status === 'owned') {
      sub.where('complete', true).whereNotIn('id', missing)
    }
    if (condition && status === 'owned') {
      if (condition === NOT_SET) sub.whereNull('condition')
      else sub.where('condition', condition)
    }
    if (build && status === 'owned') {
      if (build === NOT_SET) sub.whereNull('build_status')
      else sub.where('build_status', build)
    }
  })
  const page = await query.paginate(filters.page, SETS_PER_PAGE)

  const entryRows: {
    set_id: number
    quantity: number
    condition: Condition | null
    build_status: BuildStatus | null
    build_step: number | null
    complete: number | boolean | null
    missing_parts: number | string | null
  }[] = await db
    .from('user_sets')
    .where({ user_id: userId, status })
    .whereIn(
      'set_id',
      page.all().map((set) => set.id)
    )
    .select('set_id', 'quantity', 'condition', 'build_status', 'build_step', 'complete')
    .select(
      db.raw(
        '(SELECT SUM(quantity) FROM user_missing_parts WHERE user_set_id = user_sets.id) as missing_parts'
      )
    )

  const counts = await themes.setCounts()
  // "all" is the default here: only an explicit other type goes in the URL
  const queryString = filtersToQuery(filters)
  delete queryString.type
  if (filters.type !== 'all') queryString.type = filters.type
  if (condition) queryString.condition = condition
  if (build) queryString.montage = build
  if (state) queryString.etat = state
  if (completeness) queryString.complet = completeness

  return {
    sets: BrickSetTransformer.transform(page.all()),
    pagination: pagination(page),
    query: queryString,
    themeOptions: themes.options(counts),
    entries: Object.fromEntries(
      entryRows.map((row) => [
        row.set_id,
        {
          quantity: row.quantity,
          condition: row.condition,
          buildStatus: row.build_status,
          buildStep: row.build_step,
          complete: row.complete === null ? null : Boolean(row.complete),
          missingParts: Number(row.missing_parts ?? 0),
        },
      ])
    ),
  }
}

export async function minifigsOfUser(
  userId: number,
  status: CollectionStatus,
  qs: Record<string, any>
) {
  const filters = parseMinifigFilters(qs)
  // "doubles=1": only the minifigs owned in more than one copy
  const doubles = status === 'owned' && qs.doubles === '1'
  const themes = await ThemeTree.load()
  const query = minifigCatalogueQuery(filters, themes).whereIn('id', (sub) => {
    sub.from('user_minifigs').select('minifig_id').where({ user_id: userId, status })
    if (doubles) sub.where('quantity', '>', 1)
  })
  const page = await query.paginate(filters.page, MINIFIGS_PER_PAGE)

  const entryRows: { minifig_id: number; quantity: number }[] = await db
    .from('user_minifigs')
    .where({ user_id: userId, status })
    .whereIn(
      'minifig_id',
      page.all().map((minifig) => minifig.id)
    )
    .select('minifig_id', 'quantity')

  const counts = await themes.minifigCounts()
  return {
    minifigs: MinifigTransformer.transform(page.all()),
    pagination: pagination(page),
    query: { ...minifigFiltersToQuery(filters), ...(doubles ? { doubles: '1' } : {}) },
    themeOptions: themes
      .roots()
      .filter((theme) => (counts.get(theme.id) ?? 0) > 0)
      .map((theme) => ({ slug: theme.slug, name: theme.name, depth: 0 })),
    entries: Object.fromEntries(
      entryRows.map((row) => [row.minifig_id, { quantity: row.quantity, condition: null }])
    ),
  }
}

/** Number of items (and copies) per tab */
export async function collectionCounts(userId: number, status: CollectionStatus) {
  const [sets, minifigs] = await Promise.all([
    db
      .from('user_sets')
      .where({ user_id: userId, status })
      .count('* as items')
      .sum('quantity as copies')
      .first(),
    db
      .from('user_minifigs')
      .where({ user_id: userId, status })
      .count('* as items')
      .sum('quantity as copies')
      .first(),
  ])
  return {
    sets: Number(sets?.items ?? 0),
    setCopies: Number(sets?.copies ?? 0),
    minifigs: Number(minifigs?.items ?? 0),
    minifigCopies: Number(minifigs?.copies ?? 0),
  }
}

/**
 * Estimated price of a wishlist, in the currency of the language: in euros,
 * the BrickLink value (new) when known, otherwise the original price; in
 * dollars, the original US price (the BrickLink values are in euros, so the
 * minifigs count as unknown prices). Times the wanted quantity.
 */
export async function wishlistTotal(userId: number, locale: Locale = 'fr') {
  const price =
    locale === 'en' ? 'sets.rrp_usd' : 'COALESCE(sets.estimated_value_new, sets.rrp_eur)'
  const sets = await db
    .from('user_sets')
    .join('sets', 'sets.id', 'user_sets.set_id')
    .where({ 'user_sets.user_id': userId, 'user_sets.status': 'wanted' })
    .select(
      db.raw(`SUM(${price} * user_sets.quantity) as total`),
      db.raw(`SUM(${price} IS NULL) as unknown`)
    )
    .first()
  const minifigs = await db
    .from('user_minifigs')
    .join('minifigs', 'minifigs.id', 'user_minifigs.minifig_id')
    .where({ 'user_minifigs.user_id': userId, 'user_minifigs.status': 'wanted' })
    .select(
      db.raw(
        locale === 'en'
          ? '0 as total'
          : 'SUM(minifigs.estimated_value_new * user_minifigs.quantity) as total'
      ),
      db.raw(
        locale === 'en'
          ? 'COUNT(*) as unknown'
          : 'SUM(minifigs.estimated_value_new IS NULL) as unknown'
      )
    )
    .first()
  return {
    currency: priceCurrency(locale),
    total: Math.round((Number(sets?.total ?? 0) + Number(minifigs?.total ?? 0)) * 100) / 100,
    unknownPrices: Number(sets?.unknown ?? 0) + Number(minifigs?.unknown ?? 0),
  }
}

/** Sets per page on the "sets to fill in" page */
export const TO_FILL_PER_PAGE = 20

/**
 * Owned sets whose state is not filled in, or whose complete or not is not
 * (a sealed set is complete; parts noted as missing say incomplete), the most
 * recently added first, to fill them in one after the other.
 */
export function toFillQuery(userId: number) {
  return db
    .from('user_sets')
    .where({ user_id: userId, status: 'owned' })
    .where((any) =>
      any
        .where((state) =>
          state
            .whereNull('build_status')
            .where((condition) => condition.whereNull('condition').orWhere('condition', 'partial'))
        )
        .orWhere((complete) =>
          complete
            .whereNull('complete')
            .where((condition) =>
              condition.whereNull('condition').orWhereNot('condition', 'sealed')
            )
            .whereNotIn('id', db.from('user_missing_parts').select('user_set_id'))
        )
    )
}

export async function setsToFill(userId: number, page: number) {
  const result = await toFillQuery(userId)
    .orderBy('created_at', 'desc')
    .orderBy('id', 'desc')
    .select('set_id', 'quantity', 'condition', 'build_status', 'build_step', 'complete')
    .paginate(page, TO_FILL_PER_PAGE)
  const rows: {
    set_id: number
    quantity: number
    condition: string | null
    build_status: BuildStatus | null
    build_step: number | null
    complete: number | boolean | null
  }[] = result.all()
  const sets = await BrickSet.query().whereIn(
    'id',
    rows.map((row) => row.set_id)
  )
  const byId = new Map(sets.map((set) => [set.id, set]))
  const shown = rows.filter((row) => byId.has(row.set_id))
  return {
    sets: BrickSetTransformer.transform(shown.map((row) => byId.get(row.set_id)!)),
    entries: Object.fromEntries(
      shown.map((row) => [
        row.set_id,
        {
          quantity: row.quantity,
          state: stateOf(row.condition, row.build_status),
          buildStep: row.build_step,
          complete: row.complete === null ? null : Boolean(row.complete),
        },
      ])
    ),
    pagination: pagination(result),
  }
}
