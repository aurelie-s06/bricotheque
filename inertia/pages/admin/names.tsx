import { Form, Link } from '@adonisjs/inertia/react'
import { Copy } from 'lucide-react'
import AppLayout from '~/layouts/app'
import AdminShell from '~/components/admin_shell'
import AdminFigures from '~/components/admin_figures'
import AdminFilters, { type AdminFilterValues } from '~/components/admin_filters'
import Pagination, { type PaginationData } from '~/components/pagination'
import TranslationsTabs from '~/components/translations_tabs'
import { notify } from '~/lib/notify'
import { displaySetNum } from '~/lib/set_number'
import { type InertiaProps } from '~/types'
import { useI18n } from '~/i18n'

type Kind = 'sets' | 'minifigs'
type Filter = 'todo' | 'check' | 'done' | 'all'

type NameItem = {
  id: number
  number: string
  name: string
  /** '' when there is none */
  nameFr: string
  check: string | null
  url: string
}

type Props = InertiaProps<{
  kind: Kind
  filter: Filter
  filters: AdminFilterValues
  counts: Record<'todo' | 'check', Record<Kind, number>>
  items: NameItem[]
  pagination: PaginationData
}>

const PATH = '/admin/traductions/noms'
const FILTERS: Filter[] = ['todo', 'check', 'done', 'all']

const hrefOf = (query: Record<string, string>) => `${PATH}?${new URLSearchParams(query)}`

/** One name: the English one, the French one to type, saved on its own */
function NameRow({ kind, item }: { kind: Kind; item: NameItem }) {
  const { t } = useI18n()
  const fieldId = `name-${kind}-${item.id}`

  const number = kind === 'sets' ? displaySetNum(item.number) : item.number

  /** Copies the number and the English name ("75192 Millennium Falcon"), to look for the French one */
  async function copyEnglish() {
    try {
      await navigator.clipboard.writeText(`${number} ${item.name}`)
      notify(t('admin.names.copied'))
    } catch {
      notify(t('admin.translations.copyFailed'), 'error')
    }
  }

  return (
    <li>
      <Form
        route="admin.names.update"
        routeParams={{ kind, id: item.id }}
        options={{ preserveScroll: true }}
        className="name-row"
      >
        {({ processing, errors: formErrors }) => {
          const error = (formErrors as Record<string, string | undefined>).nameFr
          const described = [item.check && `${fieldId}-check`, error && `${fieldId}-error`]
            .filter(Boolean)
            .join(' ')
          return (
            <>
              <div className="name-row__english">
                <Link href={item.url}>{number}</Link>
                <label htmlFor={fieldId}>
                  <span className="visually-hidden">{t('admin.names.fieldLabel')} </span>
                  <span lang="en">{item.name}</span>
                </label>
              </div>
              <button type="button" className="btn btn--secondary btn--sm" onClick={copyEnglish}>
                <Copy size={16} aria-hidden="true" /> {t('admin.names.copy')}
                <span className="visually-hidden"> {item.name}</span>
              </button>
              <div className="name-row__french">
                <input
                  id={fieldId}
                  name="nameFr"
                  type="text"
                  maxLength={255}
                  className="field__input"
                  defaultValue={item.nameFr}
                  placeholder={t('admin.translations.nameFr')}
                  aria-invalid={error ? 'true' : undefined}
                  aria-describedby={described || undefined}
                />
                {item.check && (
                  <p id={`${fieldId}-check`} className="name-row__check">
                    {t('admin.catalogue.checkReason', { reason: item.check })}
                  </p>
                )}
                {error && (
                  <p id={`${fieldId}-error`} className="field__error">
                    {error}
                  </p>
                )}
              </div>
              <button type="submit" className="btn btn--secondary" disabled={processing}>
                {processing ? t('form.saving') : t('admin.names.save')}
                <span className="visually-hidden"> {item.name}</span>
              </button>
            </>
          )
        }}
      </Form>
    </li>
  )
}

export default function AdminNames({ kind, filter, filters, counts, items, pagination }: Props) {
  const { t, tc } = useI18n()
  const query: Record<string, string> = {
    ...(kind === 'minifigs' && { type: kind }),
    ...(filters.theme && { theme: filters.theme }),
    ...(filters.q && { q: filters.q }),
  }

  return (
    <AdminShell title={t('admin.nav.translations')}>
      <TranslationsTabs />
      <p className="text-muted">{t('admin.names.lead')}</p>

      <AdminFigures
        figures={(
          [
            ['admin.names.setsTodo', 'todo', 'sets'],
            ['admin.names.minifigsTodo', 'todo', 'minifigs'],
            ['admin.names.setsCheck', 'check', 'sets'],
            ['admin.names.minifigsCheck', 'check', 'minifigs'],
          ] as const
        ).map(([label, statut, type]) => ({
          label: t(label),
          value: counts[statut][type],
          href: hrefOf({ statut, type }),
        }))}
      />

      <nav className="tabs" aria-label={t('admin.names.filters')}>
        <ul className="tabs__list">
          {FILTERS.map((status) => (
            <li key={status}>
              <Link
                href={hrefOf({ statut: status, ...query })}
                className="tabs__link"
                aria-current={filter === status ? 'page' : undefined}
              >
                {t(`admin.names.filter.${status}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <AdminFilters
        path={PATH}
        hidden={{ statut: filter }}
        filters={filters}
        extra={{
          name: 'type',
          label: t('admin.names.kind'),
          value: kind === 'minifigs' ? kind : '',
          options: [
            { value: '', label: t('nav.sets') },
            { value: 'minifigs', label: t('nav.minifigs') },
          ],
        }}
      />

      <p className="text-muted" role="status">
        {tc('admin.names.count', pagination.total)}
      </p>
      {filter === 'todo' && items.length > 0 && <p>{t('admin.names.todoHint')}</p>}

      {items.length === 0 ? (
        <p>{t('admin.names.none')}</p>
      ) : (
        <ul className="name-list">
          {items.map((item) => (
            <NameRow key={`${kind}-${item.id}`} kind={kind} item={item} />
          ))}
        </ul>
      )}
      <Pagination pagination={pagination} path={PATH} query={{ statut: filter, ...query }} />
    </AdminShell>
  )
}

AdminNames.layout = [AppLayout]
