import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import BrickSet from '#models/brick_set'
import Minifig from '#models/minifig'
import ThemeTree from '#services/catalogue/theme_tree'
import { themePath } from '#helpers/urls'

/** Themes shown on the podium */
const TOP_THEMES = 3

type AddedSet = {
  set_id: number
  quantity: number
  created_at: Date | string
  theme_id: number
  num_parts: number
  year: number | null
  kind: string
  rrp_eur: string | number | null
  rrp_usd: string | number | null
}

/**
 * "Ton année en briques": what a member added to their collection during
 * one year (dates of addition), with a few records and fun facts.
 */
export default class YearRecap {
  constructor(private userId: number) {}

  /** Years with at least one set or minifig added, the most recent first */
  async years() {
    const rows: { year: number }[] = await db
      .from('user_sets')
      .where({ user_id: this.userId, status: 'owned' })
      .select(db.raw('YEAR(created_at) AS year'))
      .union((query) =>
        query
          .from('user_minifigs')
          .where({ user_id: this.userId, status: 'owned' })
          .select(db.raw('YEAR(created_at) AS year'))
      )
    return [...new Set(rows.map((row) => Number(row.year)))].sort((a, b) => b - a)
  }

  async build(year: number) {
    const start = DateTime.utc(year, 1, 1)
    const range = [
      start.toSQL({ includeOffset: false })!,
      start.plus({ years: 1 }).toSQL({ includeOffset: false })!,
    ]

    const sets: AddedSet[] = await db
      .from('user_sets')
      .join('sets', 'sets.id', 'user_sets.set_id')
      .where({ 'user_sets.user_id': this.userId, 'user_sets.status': 'owned' })
      .where('user_sets.created_at', '>=', range[0])
      .where('user_sets.created_at', '<', range[1])
      .orderBy('user_sets.created_at', 'asc')
      .select(
        'user_sets.set_id',
        'user_sets.quantity',
        'user_sets.created_at',
        'sets.theme_id',
        'sets.num_parts',
        'sets.year',
        'sets.kind',
        'sets.rrp_eur',
        'sets.rrp_usd'
      )

    const minifigs: { minifig_id: number; quantity: number }[] = await db
      .from('user_minifigs')
      .where({ user_id: this.userId, status: 'owned' })
      .where('created_at', '>=', range[0])
      .where('created_at', '<', range[1])
      .select('minifig_id', 'quantity')

    const [{ total: wished }] = await db
      .from('user_sets')
      .where({ user_id: this.userId, status: 'wanted' })
      .where('created_at', '>=', range[0])
      .where('created_at', '<', range[1])
      .count('* as total')

    // Real sets only for the records (no book or key chain as "biggest set")
    const realSets = sets.filter((row) => row.kind === 'set')
    const value = (column: 'rrp_eur' | 'rrp_usd') => {
      const priced = sets.filter((row) => row[column] !== null)
      const total = priced.reduce((sum, row) => sum + Number(row[column]) * row.quantity, 0)
      return { total: Math.round(total * 100) / 100, sets: priced.length }
    }

    const byMonth = Array.from({ length: 12 }, () => 0)
    for (const row of sets) byMonth[new Date(row.created_at).getUTCMonth()]++

    const pick = (row: AddedSet | undefined) => row?.set_id ?? null
    const biggest = pick([...realSets].sort((a, b) => b.num_parts - a.num_parts)[0])
    const oldest = pick(
      [...realSets]
        .filter((row) => row.year !== null)
        .sort((a, b) => a.year! - b.year! || b.num_parts - a.num_parts)[0]
    )
    const first = pick(realSets[0])
    const records = await BrickSet.query().whereIn(
      'id',
      [biggest, oldest, first].filter((id): id is number => id !== null)
    )
    const record = (id: number | null) => records.find((set) => set.id === id) ?? null
    const firstRow = realSets[0]

    return {
      year,
      figures: {
        sets: sets.length,
        copies: sets.reduce((total, row) => total + row.quantity, 0),
        pieces: sets.reduce((total, row) => total + row.num_parts * row.quantity, 0),
        minifigs: minifigs.length,
        wished: Number(wished),
        value: { eur: value('rrp_eur'), usd: value('rrp_usd') },
      },
      byMonth,
      themes: await this.#topThemes(sets),
      biggest: record(biggest),
      oldest: record(oldest),
      first: record(first),
      firstDate: firstRow ? new Date(firstRow.created_at).toISOString().slice(0, 10) : null,
      rarest: await this.#rarestMinifig(minifigs.map((row) => row.minifig_id)),
    }
  }

  /** Root themes with the most sets added, most first */
  async #topThemes(sets: AddedSet[]) {
    const themes = await ThemeTree.load()
    const counts = new Map<number, number>()
    for (const row of sets) {
      const root = themes.ancestorsOf(row.theme_id)[0]
      if (root) counts.set(root.id, (counts.get(root.id) ?? 0) + 1)
    }
    return [...counts.entries()]
      .map(([id, count]) => ({ theme: themes.byId.get(id)!, count }))
      .sort((a, b) => b.count - a.count || a.theme.name.localeCompare(b.theme.name))
      .slice(0, TOP_THEMES)
      .map(({ theme, count }) => ({ name: theme.name, url: themePath(theme), count }))
  }

  /** The minifig of the year found in the fewest sets (none: sold on its own) */
  async #rarestMinifig(ids: number[]) {
    if (ids.length === 0) return null
    const rows: { minifig_id: number; sets: number }[] = await db
      .from('set_minifigs')
      .whereIn('minifig_id', ids)
      .groupBy('minifig_id')
      .select('minifig_id')
      .count('* as sets')
    const counts = new Map(rows.map((row) => [row.minifig_id, Number(row.sets)]))
    const [id] = [...ids].sort((a, b) => (counts.get(a) ?? 0) - (counts.get(b) ?? 0) || a - b)
    const minifig = await Minifig.find(id)
    return minifig ? { minifig, sets: counts.get(id) ?? 0 } : null
  }
}
