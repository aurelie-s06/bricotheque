import { Link } from '@adonisjs/inertia/react'
import AppLayout from '~/layouts/app'
import AdminShell from '~/components/admin_shell'
import AdminFigures from '~/components/admin_figures'
import TranslationsTabs from '~/components/translations_tabs'
import TranslationForm, { type TranslationItem } from '~/components/translation_form'
import AdminFilters, { type AdminFilterValues } from '~/components/admin_filters'
import Pagination, { type PaginationData } from '~/components/pagination'
import { type InertiaProps } from '~/types'
import { useI18n, type MessageKey } from '~/i18n'

type Filter = 'todo' | 'done' | 'check' | 'all'

type Props = InertiaProps<{
  filter: Filter
  filters: AdminFilterValues
  counts: {
    translated: number
    toTranslate: number
    toCheck: number
    names: number
    namesTotal: number
  }
  items: TranslationItem[]
  pagination: PaginationData
}>

const FILTERS: Filter[] = ['todo', 'done', 'check', 'all']

export default function AdminTranslations({ filter, filters, counts, items, pagination }: Props) {
  const { t, tc, formatNumber } = useI18n()
  const total = counts.translated + counts.toTranslate
  const percent = total ? Math.round((counts.translated / total) * 100) : 0
  const query: Record<string, string> = {
    ...(filters.theme && { theme: filters.theme }),
    ...(filters.q && { q: filters.q }),
  }
  const href = (status: Filter) =>
    `/admin/traductions?${new URLSearchParams({ statut: status, ...query })}`

  return (
    <AdminShell title={t('admin.nav.translations')}>
      <TranslationsTabs />
      <p className="text-muted">{t('admin.translations.lead')}</p>

      <AdminFigures
        figures={[
          {
            label: t('admin.translations.translated'),
            value: counts.translated,
            hint: t('admin.translations.percent', { percent }),
          },
          { label: t('admin.translations.toTranslate'), value: counts.toTranslate },
          { label: t('admin.translations.filter.check'), value: counts.toCheck },
          {
            label: t('admin.translations.names'),
            value: counts.names,
            hint: t('admin.translations.namesOf', { total: formatNumber(counts.namesTotal) }),
          },
        ]}
      />

      <nav className="tabs" aria-label={t('admin.translations.filters')}>
        <ul className="tabs__list">
          {FILTERS.map((status) => (
            <li key={status}>
              <Link
                href={href(status)}
                className="tabs__link"
                aria-current={filter === status ? 'page' : undefined}
              >
                {t(`admin.translations.filter.${status}` as MessageKey)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <AdminFilters path="/admin/traductions" hidden={{ statut: filter }} filters={filters} />

      <p className="text-muted" role="status">
        {tc('admin.translations.count', pagination.total)}
      </p>

      {items.length === 0 ? (
        <p>
          {t(filter === 'check' ? 'admin.translations.noneToCheck' : 'admin.translations.none')}
        </p>
      ) : (
        <div className="translations">
          {items.map((item) => (
            <TranslationForm key={item.id} item={item} />
          ))}
        </div>
      )}
      <Pagination
        pagination={pagination}
        path="/admin/traductions"
        query={{ statut: filter, ...query }}
      />
    </AdminShell>
  )
}

AdminTranslations.layout = [AppLayout]
