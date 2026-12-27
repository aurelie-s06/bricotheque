import { Link } from '@adonisjs/inertia/react'
import { useI18n } from '~/i18n'

export type AdminFilterValues = {
  theme: string
  q: string
  /** With the number of items left to handle, when the page counts them */
  themeOptions: { slug: string; name: string; count?: number }[]
}

/**
 * Filters of the back office lists: name or number, main theme, and one
 * more list if needed. A plain GET form: the filters live in the URL.
 */
export default function AdminFilters({
  path,
  hidden,
  filters,
  extra,
}: {
  path: string
  /** Kept as they are (current tab) */
  hidden: Record<string, string>
  filters: AdminFilterValues
  extra?: {
    name: string
    label: string
    value: string
    options: { value: string; label: string }[]
  }
}) {
  const { t } = useI18n()
  const active = Boolean(filters.q || filters.theme || extra?.value)
  return (
    <form
      // The fields take the values of the new URL after "clear" or a change of tab
      key={JSON.stringify([hidden, filters.q, filters.theme, extra?.value])}
      className="admin-filters"
      role="search"
      aria-label={t('admin.filters.title')}
      action={path}
      method="get"
    >
      {Object.entries(hidden).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <div className="field admin-filters__search">
        <label className="field__label" htmlFor="admin-filter-q">
          {t('admin.filters.search')}
        </label>
        <input
          id="admin-filter-q"
          className="field__input"
          type="search"
          name="q"
          maxLength={100}
          defaultValue={filters.q}
        />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="admin-filter-theme">
          {t('admin.filters.theme')}
        </label>
        <select
          id="admin-filter-theme"
          className="field__input"
          name="theme"
          defaultValue={filters.theme}
        >
          <option value="">{t('admin.filters.allThemes')}</option>
          <ThemeOptions options={filters.themeOptions} selected={filters.theme} />
        </select>
      </div>
      {extra && (
        <div className="field">
          <label className="field__label" htmlFor={`admin-filter-${extra.name}`}>
            {extra.label}
          </label>
          <select
            id={`admin-filter-${extra.name}`}
            className="field__input"
            name={extra.name}
            defaultValue={extra.value}
          >
            {extra.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="admin-filters__actions">
        <button type="submit" className="btn btn--secondary">
          {t('admin.filters.apply')}
        </button>
        {active && (
          <Link href={`${path}?${new URLSearchParams(hidden)}`}>{t('admin.filters.clear')}</Link>
        )}
      </div>
    </form>
  )
}

/**
 * The main themes. When the page counts what is left to handle, only the themes with
 * something left are offered, with their number (and the chosen one, to see it is done).
 */
function ThemeOptions({
  options,
  selected,
}: {
  options: AdminFilterValues['themeOptions']
  selected: string
}) {
  const counted = options.some((theme) => theme.count !== undefined)
  return options
    .filter((theme) => !counted || (theme.count ?? 0) > 0 || theme.slug === selected)
    .map((theme) => (
      <option key={theme.slug} value={theme.slug}>
        {counted ? `${theme.name} (${theme.count ?? 0})` : theme.name}
      </option>
    ))
}
