import { useEffect, useRef } from 'react'
import { Link } from '@adonisjs/inertia/react'
import { type Data } from '@generated/data'
import AppLayout from '~/layouts/app'
import Seo from '~/components/seo'
import Breadcrumb from '~/components/breadcrumb'
import SetCard from '~/components/set_card'
import NewsTabs from '~/components/news_tabs'
import Pagination, { type PaginationData } from '~/components/pagination'
import { type InertiaProps } from '~/types'
import { useI18n } from '~/i18n'

type Props = InertiaProps<{
  month: string | null
  firstMonth: string | null
  months: { month: string; count: number }[]
  sets: Data.BrickSet[]
  pagination: PaginationData
  /** Last day on sale of each set, by id */
  lastDays: Record<string, string | null>
}>

const monthUrl = (month: string, firstMonth: string | null) =>
  month === firstMonth ? '/nouveautes/bientot-retires' : `/nouveautes/bientot-retires/${month}`

/**
 * "Leaving soon": the sets on sale whose last day in the shops falls in the coming months,
 * month by month (Brickset dates, which can still change).
 */
export default function NewsRetiring({
  month,
  firstMonth,
  months,
  sets,
  pagination,
  lastDays,
}: Props) {
  const { t, tc, tn, dateNode, locale } = useI18n()
  const intlLocale = locale === 'fr' ? 'fr-FR' : 'en-GB'
  const format = (value: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(intlLocale, { ...options, timeZone: 'UTC' }).format(
      new Date(`${value}-01T12:00:00Z`)
    )
  const monthName = month ? format(month, { month: 'long', year: 'numeric' }) : null
  const isFirst = month === firstMonth

  // The row scrolls by itself to the month shown (it is wider than a phone)
  const row = useRef<HTMLUListElement>(null)
  useEffect(() => {
    const list = row.current
    const current = list?.querySelector<HTMLElement>('[aria-current="page"]')
    if (list && current) {
      list.scrollLeft = current.offsetLeft - list.clientWidth / 2 + current.offsetWidth / 2
    }
  }, [month])

  return (
    <>
      <Seo
        title={
          monthName && !isFirst
            ? t('retiring.titleMonth', { month: monthName })
            : t('retiring.title')
        }
        description={t('retiring.metaDescription')}
      />
      <Breadcrumb
        items={[
          { name: t('breadcrumb.home'), url: '/' },
          { name: t('nav.news'), url: '/nouveautes' },
          ...(monthName && !isFirst
            ? [
                { name: t('retiring.title'), url: '/nouveautes/bientot-retires' },
                { name: monthName },
              ]
            : [{ name: t('retiring.title') }]),
        ]}
      />
      <div className="page-header">
        <h1>{t('retiring.title')}</h1>
        <p className="text-muted">{t('retiring.lead')}</p>
      </div>

      <NewsTabs current="retiring" />

      {months.length > 0 && (
        <div className="news-months">
          <nav aria-label={t('retiring.monthsNav')} className="news-months__recent">
            <ul className="news-months__list" ref={row}>
              {months.map(({ month: value, count }) => (
                <li key={value}>
                  <Link
                    href={monthUrl(value, firstMonth)}
                    className="news-months__pill"
                    aria-current={value === month ? 'page' : undefined}
                  >
                    {format(value, { month: 'short', year: '2-digit' })}
                    <span className="news-months__count" aria-hidden="true">
                      {' '}
                      · {count}
                    </span>
                    <span className="visually-hidden">
                      {' '}
                      ({format(value, { month: 'long', year: 'numeric' })},{' '}
                      {tc('retiring.monthCount', count)})
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      )}

      {monthName && (
        <h2 className="brick-title brick-title--red">
          {t('retiring.monthTitle', { month: monthName })}
        </h2>
      )}
      <p className="text-muted results-count" role="status">
        {tc('retiring.total', pagination.total)}
        {pagination.lastPage > 1 &&
          ` · ${t('sets.pageOf', { page: pagination.currentPage, last: pagination.lastPage, perPage: pagination.perPage })}`}
      </p>
      {sets.length === 0 ? (
        <p className="empty-state">{t('retiring.empty')}</p>
      ) : (
        <>
          <p className="text-muted">{t('retiring.wishlistHint')}</p>
          <ul className="card-grid">
            {sets.map((set, index) => {
              const lastDay = lastDays[set.id]
              return (
                <li key={set.id}>
                  <SetCard
                    eager={index < 4}
                    set={set}
                    headingLevel={3}
                    note={lastDay ? tn('retiring.until', { date: dateNode(lastDay) }) : null}
                  />
                </li>
              )
            })}
          </ul>
          <Pagination
            pagination={pagination}
            path={month ? monthUrl(month, firstMonth) : '/nouveautes/bientot-retires'}
          />
        </>
      )}
    </>
  )
}

NewsRetiring.layout = [AppLayout]
