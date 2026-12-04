import { type ReactNode } from 'react'
import { usePage } from '@inertiajs/react'
import { Form, Link } from '@adonisjs/inertia/react'
import AppLayout from '~/layouts/app'
import SetImage from '~/components/set_image'
import { displaySetNum } from '~/lib/set_number'
import AdminShell from '~/components/admin_shell'
import AdminFigures from '~/components/admin_figures'
import FormField from '~/components/form_field'
import FormAlert from '~/components/form_alert'
import RequiredNotice from '~/components/required_notice'
import { type InertiaProps } from '~/types'
import { useI18n } from '~/i18n'

type Kind = 'sets' | 'minifigs'
type Item = {
  id: number
  number: string
  name: string
  url: string
  imgUrl: string | null
  quantity: number
}

type Props = InertiaProps<{
  account: {
    id: number
    username: string
    email: string
    createdAt: string | null
    emailVerifiedAt: string | null
    isAdmin: boolean
    wishlistShared: boolean
    isSelf: boolean
  }
  counts: {
    sets: { owned: number; wanted: number }
    minifigs: { owned: number; wanted: number }
  }
  lists: { setsOwned: Item[]; setsWanted: Item[]; minifigsOwned: Item[]; minifigsWanted: Item[] }
  listLimit: number
}>

/** One section of the page, with its title */
function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="admin-section" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="brick-title">
        {title}
      </h2>
      {children}
    </section>
  )
}

/** Collection of the user: one list at a time, in the address (works without JavaScript) */
const LISTS = [
  { key: 'setsOwned', slug: 'sets-possedes', kind: 'sets', status: 'owned' },
  { key: 'setsWanted', slug: 'sets-voulus', kind: 'sets', status: 'wanted' },
  { key: 'minifigsOwned', slug: 'minifigs-possedees', kind: 'minifigs', status: 'owned' },
  { key: 'minifigsWanted', slug: 'minifigs-voulues', kind: 'minifigs', status: 'wanted' },
] as const

/** Pictures shown before the "show the others" disclosure */
const ITEMS_SHOWN = 16

function Items({ kind, items }: { kind: Kind; items: Item[] }) {
  const { t } = useI18n()
  return (
    <ul className="admin-user__items">
      {items.map((item) => {
        const number = kind === 'sets' ? displaySetNum(item.number) : item.number
        return (
          <li key={item.number} className="admin-user__item">
            <SetImage
              src={item.imgUrl}
              alt={
                kind === 'sets'
                  ? t('image.set', { setNum: number, name: item.name })
                  : t('image.minifig', { figNum: number, name: item.name })
              }
              className="admin-user__image"
              thumb
              item={{ kind, id: item.id }}
            />
            <Link href={item.url} className="admin-user__name">
              {item.name}
            </Link>
            <span className="text-muted admin-user__number">
              {number}
              {item.quantity > 1 && ` × ${item.quantity}`}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

/** Pictures of the sets or minifigs of the user, with a link to each page */
function ItemList({
  kind,
  items,
  total,
  limit,
}: {
  kind: Kind
  items: Item[]
  total: number
  limit: number
}) {
  const { t, formatNumber } = useI18n()
  if (total === 0) return <p className="text-muted">{t('admin.user.empty')}</p>
  const others = items.slice(ITEMS_SHOWN)
  return (
    <>
      <Items kind={kind} items={items.slice(0, ITEMS_SHOWN)} />
      {others.length > 0 && (
        <details className="completion__more admin-user__more">
          <summary>{t('admin.user.showOthers', { count: formatNumber(others.length) })}</summary>
          <Items kind={kind} items={others} />
        </details>
      )}
      {total > limit && (
        <p className="text-muted">
          {t('admin.user.more', { shown: formatNumber(limit), total: formatNumber(total) })}
        </p>
      )}
    </>
  )
}

export default function AdminUserShow({ account, counts, lists, listLimit }: Props) {
  const { t, dateNode } = useI18n()
  const id = account.id
  const { url } = usePage()
  const asked = new URLSearchParams(url.split('?')[1]).get('liste')
  const current = LISTS.find((list) => list.slug === asked) ?? LISTS[0]

  return (
    <AdminShell
      title={account.username}
      parent={{ name: t('admin.nav.users'), url: '/admin/utilisateurs' }}
    >
      <div className="admin-user__top">
        <dl className="set-rows">
          <div>
            <dt>{t('auth.email')}</dt>
            <dd>
              <a href={`mailto:${account.email}`}>{account.email}</a>
            </dd>
          </div>
          <div>
            <dt>{t('admin.users.since')}</dt>
            <dd>{account.createdAt ? dateNode(account.createdAt) : '–'}</dd>
          </div>
          <div>
            <dt>{t('admin.user.emailStatus')}</dt>
            <dd>
              {account.emailVerifiedAt ? (
                <>
                  {t('admin.users.verified')} ({dateNode(account.emailVerifiedAt)})
                </>
              ) : (
                <strong>{t('admin.users.notVerified')}</strong>
              )}
            </dd>
          </div>
          <div>
            <dt>{t('admin.user.role')}</dt>
            <dd>{account.isAdmin ? t('admin.user.roleAdmin') : t('admin.user.roleMember')}</dd>
          </div>
          <div>
            <dt>{t('admin.user.wishlistShared')}</dt>
            <dd>{account.wishlistShared ? t('admin.user.yes') : t('admin.user.no')}</dd>
          </div>
        </dl>

        <AdminFigures
          figures={[
            { label: t('admin.user.setsOwned'), value: counts.sets.owned },
            { label: t('admin.user.setsWanted'), value: counts.sets.wanted },
            { label: t('admin.user.minifigsOwned'), value: counts.minifigs.owned },
            { label: t('admin.user.minifigsWanted'), value: counts.minifigs.wanted },
          ]}
        />
      </div>

      <nav className="tabs admin-user__tabs" aria-label={t('admin.user.lists')}>
        <ul className="tabs__list">
          {LISTS.map((list) => (
            <li key={list.slug}>
              <Link
                href={`/admin/utilisateurs/${id}?liste=${list.slug}`}
                className="tabs__link"
                preserveScroll
                aria-current={list === current ? 'page' : undefined}
              >
                {t(`admin.user.${list.key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <section aria-labelledby="list-title">
        <h2 id="list-title" className="visually-hidden">
          {t(`admin.user.${current.key}`)}
        </h2>
        <ItemList
          key={current.slug}
          kind={current.kind}
          items={lists[current.key]}
          total={counts[current.kind][current.status]}
          limit={listLimit}
        />
      </section>

      <h2 className="admin__subtitle">{t('admin.user.actions')}</h2>
      {account.isSelf ? (
        <p className="text-muted">
          {t('admin.user.selfHint')} <Link href="/mon-compte">{t('account.title')}</Link>.
        </p>
      ) : (
        <div className="admin-sections">
          {!account.emailVerifiedAt && (
            <Section id="confirmation" title={t('admin.user.confirmationTitle')}>
              <p className="text-muted">{t('admin.user.confirmationHint')}</p>
              <Form route="admin.users.confirmation" routeParams={{ id }}>
                {({ processing }) => (
                  <button type="submit" className="btn" disabled={processing}>
                    {t('admin.user.confirmationButton')}
                  </button>
                )}
              </Form>
            </Section>
          )}

          <Section id="role" title={t('admin.user.roleTitle')}>
            <p className="text-muted">
              {account.isAdmin ? t('admin.user.removeAdminHint') : t('admin.user.giveAdminHint')}
            </p>
            <Form route="admin.users.role" routeParams={{ id }} options={{ preserveScroll: true }}>
              {({ errors, processing }) => (
                <>
                  <FormAlert errors={errors} />
                  <input type="hidden" name="admin" value={account.isAdmin ? '0' : '1'} />
                  <button type="submit" className="btn btn--secondary" disabled={processing}>
                    {account.isAdmin ? t('admin.user.removeAdmin') : t('admin.user.giveAdmin')}
                  </button>
                </>
              )}
            </Form>
          </Section>

          <Section id="delete" title={t('admin.user.deleteTitle')}>
            <p className="text-muted">{t('admin.user.deleteWarning')}</p>
            <Form
              route="admin.users.destroy"
              routeParams={{ id }}
              className="account-form"
              options={{ preserveScroll: true }}
            >
              {({ errors: formErrors, processing }) => {
                // fields checked on the server (not inferred from a validator)
                const errors = formErrors as Record<string, string | undefined>
                return (
                  <>
                    <FormAlert errors={errors} />
                    <RequiredNotice />
                    <div className="field field--checkbox">
                      <input type="checkbox" id="delete-understand" name="understand" required />
                      <label htmlFor="delete-understand">
                        {t('admin.user.deleteUnderstand')}
                        <span aria-hidden="true"> *</span>
                      </label>
                    </div>
                    {errors.understand && (
                      <p className="field__error" role="alert">
                        {errors.understand}
                      </p>
                    )}
                    <FormField
                      name="username"
                      id="delete-username"
                      label={t('admin.user.deleteUsername', { username: account.username })}
                      autoComplete="off"
                      spellCheck={false}
                      required
                      error={errors.username}
                    />
                    <div className="form-actions">
                      <button type="submit" className="btn btn--danger" disabled={processing}>
                        {processing ? t('form.saving') : t('admin.user.deleteButton')}
                      </button>
                    </div>
                  </>
                )
              }}
            </Form>
          </Section>
        </div>
      )}
    </AdminShell>
  )
}

AdminUserShow.layout = [AppLayout]
