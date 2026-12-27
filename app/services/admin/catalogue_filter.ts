import ThemeTree from '#services/catalogue/theme_tree'
import type { DatabaseQueryBuilderContract } from '@adonisjs/lucid/types/querybuilder'

/** The few query builder methods used here (BrickSet or Minifig queries) */
type Filterable = {
  whereIn(column: string, values: number[]): unknown
  whereRaw(sql: string, bindings: string[]): unknown
}

/** Escapes the LIKE wildcards: "%" and "_" are searched as typed */
const like = (value: string) => value.replace(/[\\%_]/g, '\\$&')

/**
 * Filters shared by the back office lists to handle (pictures,
 * translations): a main theme with its subthemes, and a name or number.
 */
export default class CatalogueFilter {
  private constructor(
    readonly theme: string,
    readonly q: string,
    private themeOptions: { slug: string; name: string; count?: number }[],
    private readonly themeIds: number[] | null,
    private readonly tree: ThemeTree
  ) {}

  static async parse(input: { theme?: unknown; q?: unknown }) {
    const themes = await ThemeTree.load()
    const root = typeof input.theme === 'string' ? themes.bySlug.get(input.theme) : undefined
    const q = typeof input.q === 'string' ? input.q.trim().slice(0, 100) : ''
    return new CatalogueFilter(
      root?.slug ?? '',
      q,
      themes.roots().map(({ slug, name }) => ({ slug, name })),
      root ? themes.descendantIds(root.id) : null,
      themes
    )
  }

  /**
   * Shows in the theme list how many items are left to handle in each main
   * theme (subthemes included). `base` selects these items on the whole
   * catalogue, whatever the theme chosen.
   */
  async countLeft(base: DatabaseQueryBuilderContract, kind: 'sets' | 'minifigs') {
    const column = kind === 'sets' ? 'theme_id' : 'main_theme_id'
    const rows = (await base
      .select(`${column} as themeId`)
      .count('* as total')
      .groupBy(column)) as { themeId: number | null; total: number }[]
    const byRoot = new Map<string, number>()
    for (const row of rows) {
      if (row.themeId === null) continue
      const root = this.tree.ancestorsOf(row.themeId)[0]
      if (root) byRoot.set(root.slug, (byRoot.get(root.slug) ?? 0) + Number(row.total))
    }
    this.themeOptions = this.themeOptions.map((option) => ({
      ...option,
      count: byRoot.get(option.slug) ?? 0,
    }))
  }

  apply(query: Filterable, kind: 'sets' | 'minifigs') {
    if (this.themeIds) query.whereIn(kind === 'sets' ? 'theme_id' : 'main_theme_id', this.themeIds)
    if (this.q) {
      const number = kind === 'sets' ? 'set_num' : 'fig_num'
      // English or French name
      query.whereRaw(`(\`name\` LIKE ? OR \`name_fr\` LIKE ? OR \`${number}\` LIKE ?)`, [
        `%${like(this.q)}%`,
        `%${like(this.q)}%`,
        `${like(this.q)}%`,
      ])
    }
  }

  /** Values sent back to the page */
  toProps() {
    return { theme: this.theme, q: this.q, themeOptions: this.themeOptions }
  }
}
