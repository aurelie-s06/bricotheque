import { Link } from '@adonisjs/inertia/react'
import AppLayout from '~/layouts/app'
import AdminShell from '~/components/admin_shell'
import AdminFigures from '~/components/admin_figures'
import AdminFilters, { type AdminFilterValues } from '~/components/admin_filters'
import Pagination, { type PaginationData } from '~/components/pagination'
import { displaySetNum } from '~/lib/set_number'
import { type InertiaProps } from '~/types'
import { useI18n } from '~/i18n'

type Filter = 'missing' | 'waiting' | 'empty' | 'ready'

type Props = InertiaProps<{
  filter: Filter
  filters: AdminFilterValues
  counts: Record<Filter, number>
  aheadPerNight: number
  items: {
    id: number
    setNum: string
    name: string
    nameFr: string | null
    year: number | null
    numParts: number
    /** Page of the parts list, where it can be loaded */
    url: string
  }[]
  pagination: PaginationData
}>

const PATH = '/admin/listes-de-pieces'
const FILTERS: Filter[] = ['missing', 'waiting', 'empty', 'ready']

export default function AdminPartsLists({
  filter,
  filters,
  counts,
  aheadPerNight,
  items,
  pagination,
}: Props) {
  const { t, tc, locale, formatNumber } = useI18n()
  const query: Record<string, string> = {
    ...(filters.theme && { theme: filters.theme }),
    ...(filters.q && { q: filters.q }),
  }
  const href = (statut: Filter) => `${PATH}?${new URLSearchParams({ statut, ...query })}`
  const toLoad = filter === 'missing' || filter === 'waiting'

  return (
    <AdminShell title={t('admin.nav.partsLists')}>
      <p className="text-muted">{t('admin.partsLists.lead', { count: aheadPerNight })}</p>

      <AdminFigures
        figures={FILTERS.map((status) => ({
          label: t(`admin.partsLists.filter.${status}`),
          value: counts[status],
          href: `${PATH}?statut=${status}`,
        }))}
      />

      <nav className="tabs" aria-label={t('admin.partsLists.filters')}>
        <ul className="tabs__list">
          {FILTERS.map((status) => (
            <li key={status}>
              <Link
                href={href(status)}
                className="tabs__link"
                aria-current={filter === status ? 'page' : undefined}
              >
                {t(`admin.partsLists.filter.${status}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <AdminFilters path={PATH} hidden={{ statut: filter }} filters={filters} />

      <p className="text-muted" role="status">
        {tc('admin.translations.count', pagination.total)}
      </p>
      <p className="text-muted">{t(`admin.partsLists.hint.${filter}`)}</p>

      {items.length === 0 ? (
        <p>{t('admin.translations.none')}</p>
      ) : (
        <div
          className="table-scroll"
          tabIndex={0}
          role="region"
          aria-label={t('admin.nav.partsLists')}
        >
          <table className="data-table data-table--stack">
            <caption className="visually-hidden">
              {t('admin.nav.partsLists')} · {t(`admin.partsLists.filter.${filter}`)}
            </caption>
            <thead>
              <tr>
                <th scope="col">{t('admin.catalogue.item')}</th>
                <th scope="col">{t('admin.catalogue.field.year')}</th>
                <th scope="col">{t('admin.catalogue.field.numParts')}</th>
                <th scope="col">
                  <span className="visually-hidden">{t('admin.catalogue.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((set) => {
                const name = (locale === 'fr' && set.nameFr) || set.name
                return (
                  <tr key={set.id}>
                    <th scope="row">
                      {displaySetNum(set.setNum)} {name}
                    </th>
                    <td data-label={t('admin.catalogue.field.year')}>{set.year ?? '–'}</td>
                    <td data-label={t('admin.catalogue.field.numParts')}>
                      {formatNumber(set.numParts)}
                    </td>
                    <td>
                      <Link href={set.url} className="btn btn--secondary btn--sm">
                        {t(toLoad ? 'admin.partsLists.load' : 'admin.partsLists.see')}
                        <span className="visually-hidden"> {name}</span>
                      </Link>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pagination pagination={pagination} path={PATH} query={{ statut: filter, ...query }} />
    </AdminShell>
  )
}

AdminPartsLists.layout = [AppLayout]
