import ThemeTree from '#services/catalogue/theme_tree'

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
    readonly themeOptions: { slug: string; name: string }[],
    private readonly themeIds: number[] | null
  ) {}

  static async parse(input: { theme?: unknown; q?: unknown }) {
    const themes = await ThemeTree.load()
    const root = typeof input.theme === 'string' ? themes.bySlug.get(input.theme) : undefined
    const q = typeof input.q === 'string' ? input.q.trim().slice(0, 100) : ''
    return new CatalogueFilter(
      root?.slug ?? '',
      q,
      themes.roots().map(({ slug, name }) => ({ slug, name })),
      root ? themes.descendantIds(root.id) : null
    )
  }

  apply(query: Filterable, kind: 'sets' | 'minifigs') {
    if (this.themeIds) query.whereIn(kind === 'sets' ? 'theme_id' : 'main_theme_id', this.themeIds)
    if (this.q) {
      const number = kind === 'sets' ? 'set_num' : 'fig_num'
      query.whereRaw(`(\`name\` LIKE ? OR \`${number}\` LIKE ?)`, [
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
