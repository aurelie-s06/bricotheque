import { Link } from '@adonisjs/inertia/react'
import { usePage } from '@inertiajs/react'
import { CalendarHeart, ClipboardList } from 'lucide-react'
import { type Data } from '@generated/data'
import AppLayout from '~/layouts/app'
import Seo from '~/components/seo'
import Breadcrumb from '~/components/breadcrumb'
import BrickChart from '~/components/brick_chart'
import DonutChart from '~/components/donut_chart'
import SetImage from '~/components/set_image'
import StatusBadge from '~/components/status_badge'
import { type InertiaProps } from '~/types'
import { useI18n } from '~/i18n'
import { displaySetNum } from '~/lib/set_number'
import Mascot from '~/components/mascot'

type Props = InertiaProps<{
  figures: {
    sets: number
    setCopies: number
    minifigs: number
    minifigCopies: number
    pieces: number
    value: Record<'eur' | 'usd', { total: number; sets: number }>
  }
  byTheme: { name: string; url: string | null; count: number }[]
  completion: { name: string; url: string; owned: number; total: number; percent: number }[]
  byDecade: { decade: number; count: number }[]
  biggest: Data.BrickSet[]
  oldest: Data.BrickSet[]
  retiringSoon: Data.BrickSet[]
  retired: Data.BrickSet[]
  wishlistDates: Record<string, string | null>
  doubles: { count: number; extraCopies: number }
  doublesTop: Data.Minifig[]
  doublesQuantities: Record<string, number>
  missingMinifigs: { name: string; slug: string; count: number }[]
  setStates: {
    state: Record<(typeof STATES)[number] | 'none', number>
    completeness: Record<'complete' | 'incomplete' | 'none', number>
    /** Sets whose state or complete or not is missing */
    toFill: number
  }
}>

/** States of an owned set, in the order of the set page, with their colour */
const STATES = ['sealed', 'todo', 'building', 'done', 'stored'] as const
const STATE_COLORS = {
  sealed: 'var(--brick-blue)',
  todo: 'var(--brick-yellow)',
  building: '#e0782a',
  done: 'var(--brick-green)',
  stored: '#7a8a99',
  none: '#cfccc4',
}

type Completion = { name: string; url: string; owned: number; total: number; percent: number }

/** Parts under the wall: one at a time, in the address (works without JavaScript) */
const TABS = ['sets', 'minifigs', 'wishlist'] as const

/** Themes of the wall before the "show the others" disclosure */
const THEMES_SHOWN = 9

/** One brick per theme: name, "18 sur 140 · 12 %" and a progress bar */
function ThemeBricks({ rows }: { rows: Completion[] }) {
  const { t, formatNumber } = useI18n()
  return (
    <ul className="brick-wall__row">
      {rows.map((row) => (
        <li key={row.url}>
          <Link href={row.url} className="brick theme-wall__brick">
            <span className="theme-wall__name">{row.name}</span>
            <span className="theme-wall__count">
              {t('completion.value', {
                owned: formatNumber(row.owned),
                total: formatNumber(row.total),
                // A few sets out of a big theme: "< 1 %" rather than a misleading "0 %"
                percent: row.percent === 0 && row.owned > 0 ? '<\u00a01' : row.percent,
              })}
            </span>
            <span className="brick-wall__track" aria-hidden="true">
              <span style={{ width: `${row.owned > 0 ? Math.max(2, row.percent) : 0}%` }} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Compact list of sets with a thumbnail and one detail */
function SetList({
  sets,
  detail,
}: {
  sets: Data.BrickSet[]
  detail: (set: Data.BrickSet) => React.ReactNode
}) {
  const { t, itemName } = useI18n()
  return (
    <ol className="set-list">
      {sets.map((set) => (
        <li key={set.id} className="set-list__item">
          <SetImage
            src={set.imgUrl}
            alt={t('image.set', { setNum: displaySetNum(set.setNum), name: itemName(set) })}
            className="set-list__image"
            thumb
          />
          <div className="set-list__text">
            <Link href={set.url} className="set-list__name">
              {itemName(set)}
            </Link>
            <span className="text-muted set-list__meta">
              {displaySetNum(set.setNum)} · {detail(set)}
            </span>
          </div>
        </li>
      ))}
    </ol>
  )
}

export default function DashboardPage(props: Props) {
  const {
    figures,
    completion,
    byDecade,
    biggest,
    oldest,
    retiringSoon,
    retired,
    wishlistDates,
    doubles,
    doublesTop,
    doublesQuantities,
    missingMinifigs,
    setStates,
  } = props
  const missingTotal = missingMinifigs.reduce((total, row) => total + row.count, 0)
  const { t, tc, tn, formatNumber, formatPrice, priceCurrency, dateNode, itemName } = useI18n()
  // Value of the collection in the currency of the language
  const currency = priceCurrency
  const worth = figures.value[currency === 'USD' ? 'usd' : 'eur']
  const { url } = usePage()
  const asked = new URLSearchParams(url.split('?')[1]).get('onglet')
  const tabs = TABS.filter((tab) => tab !== 'sets' || figures.sets > 0)
  const current = tabs.find((tab) => tab === asked) ?? tabs[0]
  const tabLabels = {
    sets: t('dashboard.sets'),
    minifigs: t('dashboard.minifigsSection'),
    wishlist: t('wishlist.title'),
  }

  return (
    <>
      <Seo
        noindex
        // The tab in the title: each one is a page of its own
        title={
          current === tabs[0]
            ? t('dashboard.title')
            : `${tabLabels[current]} – ${t('dashboard.title')}`
        }
        description={t('dashboard.metaDescription')}
      />
      <Breadcrumb
        items={[{ name: t('breadcrumb.home'), url: '/' }, { name: t('dashboard.title') }]}
      />
      <div className="page-header page-header__row">
        <h1>{t('dashboard.title')}</h1>
        {(figures.sets > 0 || figures.minifigs > 0) && (
          <Link href="/mon-annee" className="btn btn--secondary">
            <CalendarHeart size={18} aria-hidden="true" /> {t('dashboard.yearLink')}
          </Link>
        )}
      </div>

      {figures.sets === 0 && figures.minifigs === 0 ? (
        <div className="empty-state">
          <Mascot variant="empty" />
          <h2>{t('dashboard.empty')}</h2>
          <p className="text-muted">{t('dashboard.emptyHint')}</p>
          <Link href="/sets" className="btn">
            {t('collection.browse')}
          </Link>
        </div>
      ) : (
        <>
          {/* The wall: the figures on top, then one brick per theme */}
          <section className="brick-wall" aria-labelledby="figures-title">
            <h2 id="figures-title" className="visually-hidden">
              {t('dashboard.figures')}
            </h2>
            <dl className="brick-wall__row brick-wall__figures">
              {[
                {
                  label: t('dashboard.sets'),
                  value: formatNumber(figures.sets),
                  hint: figures.setCopies > 1 ? tc('collection.copies', figures.setCopies) : null,
                },
                {
                  label: t('dashboard.minifigs'),
                  value: formatNumber(figures.minifigs),
                  hint:
                    figures.minifigCopies > 1
                      ? tc('collection.copies', figures.minifigCopies)
                      : null,
                },
                {
                  label: t('dashboard.pieces'),
                  value: formatNumber(figures.pieces),
                  hint: t('dashboard.piecesHint'),
                },
                ...(worth.sets > 0
                  ? [
                      {
                        label: t('dashboard.value'),
                        value: formatPrice(worth.total, currency)!,
                        hint:
                          worth.sets === figures.sets
                            ? t('dashboard.valueHintAll')
                            : t('dashboard.valueHint', {
                                count: formatNumber(worth.sets),
                                total: formatNumber(figures.sets),
                              }),
                      },
                    ]
                  : []),
              ].map(({ label, value, hint }) => (
                <div key={label} className="brick">
                  <dt>{label}</dt>
                  <dd className="brick-wall__value">{value}</dd>
                  {hint && <dd>{hint}</dd>}
                </div>
              ))}
            </dl>
            {completion.length > 0 && (
              <>
                <h2 className="visually-hidden">{t('completion.title')}</h2>
                <ThemeBricks rows={completion.slice(0, THEMES_SHOWN)} />
                {completion.length > THEMES_SHOWN && (
                  <details className="completion__more">
                    <summary>{tc('completion.others', completion.length - THEMES_SHOWN)}</summary>
                    <ThemeBricks rows={completion.slice(THEMES_SHOWN)} />
                  </details>
                )}
                <p className="field__hint">{t('completion.hint')}</p>
              </>
            )}
          </section>

          <nav className="tabs tabs--segmented" aria-label={t('dashboard.tabs')}>
            <ul className="tabs__list">
              {tabs.map((tab) => (
                <li key={tab}>
                  <Link
                    href={`/tableau-de-bord?onglet=${tab}`}
                    className="tabs__link"
                    aria-current={tab === current ? 'page' : undefined}
                    preserveScroll
                  >
                    {tabLabels[tab]}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {current === 'sets' && (
            <section aria-labelledby="sets-title">
              <h2 id="sets-title" className="visually-hidden">
                {t('dashboard.sets')}
              </h2>
              {setStates.toFill > 0 && (
                <p className="to-fill-banner">
                  <ClipboardList size={20} aria-hidden="true" />
                  <Link href="/ma-collection/a-completer">
                    {tc('toFill.link', setStates.toFill)}
                  </Link>
                </p>
              )}
              {/* Where the sets are: state, then complete or not */}
              <div className="dashboard-grid dashboard-grid--split">
                <section className="dashboard-card" aria-labelledby="states-title">
                  <h3 id="states-title">{t('dashboard.statesTitle')}</h3>
                  <DonutChart
                    title={t('dashboard.statesTitle')}
                    totalLabel={(count) => tc('dashboard.setsUnit', count)}
                    slices={[
                      ...STATES.map((state) => ({
                        key: state,
                        label: t(`state.${state}`),
                        value: setStates.state[state],
                        color: STATE_COLORS[state],
                        url: `/ma-collection?etat=${state}`,
                      })),
                      {
                        key: 'none',
                        label: t('details.noCondition'),
                        value: setStates.state.none,
                        color: STATE_COLORS.none,
                        url: '/ma-collection?etat=aucun',
                      },
                    ]}
                  />
                </section>
                <section className="dashboard-card" aria-labelledby="complete-title">
                  <h3 id="complete-title">{t('dashboard.completeTitle')}</h3>
                  {setStates.state.sealed < figures.sets ? (
                    <DonutChart
                      title={t('dashboard.completeTitle')}
                      totalLabel={(count) => tc('dashboard.setsUnit', count)}
                      slices={[
                        {
                          key: 'complete',
                          label: t('details.complete'),
                          value: setStates.completeness.complete,
                          color: 'var(--brick-green)',
                          url: '/ma-collection?complet=complet',
                        },
                        {
                          key: 'incomplete',
                          label: t('details.incomplete'),
                          value: setStates.completeness.incomplete,
                          color: 'var(--brick-red)',
                          url: '/ma-collection?complet=incomplet',
                        },
                        {
                          key: 'none',
                          label: t('details.noCondition'),
                          value: setStates.completeness.none,
                          color: STATE_COLORS.none,
                        },
                      ]}
                    />
                  ) : (
                    <p className="text-muted donut-empty">{t('dashboard.allSealed')}</p>
                  )}
                  {setStates.state.sealed > 0 && setStates.state.sealed < figures.sets && (
                    <p className="field__hint">{t('dashboard.completeHint')}</p>
                  )}
                </section>
              </div>

              <div className="dashboard-grid dashboard-grid--split">
                {byDecade.length > 0 && (
                  <section className="dashboard-card" aria-labelledby="decades-title">
                    <h3 id="decades-title">{t('dashboard.byDecade')}</h3>
                    <BrickChart
                      caption={t('dashboard.byDecadeCaption')}
                      labelHeader={t('dashboard.decade')}
                      valueHeader={t('dashboard.setCount')}
                      rows={byDecade.map((row) => ({
                        label: t('dashboard.decadeLabel', { decade: row.decade }),
                        value: row.count,
                      }))}
                    />
                  </section>
                )}

                {biggest.length > 0 && (
                  <section className="dashboard-card" aria-labelledby="biggest-title">
                    <h3 id="biggest-title">{t('dashboard.biggest')}</h3>
                    <SetList sets={biggest} detail={(set) => tc('count.pieces', set.numParts)} />
                  </section>
                )}

                {oldest.length > 0 && (
                  <section className="dashboard-card" aria-labelledby="oldest-title">
                    <h3 id="oldest-title">{t('dashboard.oldest')}</h3>
                    <SetList sets={oldest} detail={(set) => set.year ?? '—'} />
                  </section>
                )}
              </div>
            </section>
          )}
          {current === 'minifigs' && (
            <section aria-labelledby="minifigs-title">
              <h2 id="minifigs-title" className="visually-hidden">
                {t('dashboard.minifigsSection')}
              </h2>
              <div className="dashboard-grid dashboard-grid--split">
                <section className="dashboard-card" aria-labelledby="missing-title">
                  <h3 id="missing-title">{t('missing.title')}</h3>
                  {missingTotal > 0 ? (
                    <>
                      <p className="field__hint">{tc('missing.summary', missingTotal)}</p>
                      <BrickChart
                        caption={t('missing.chartCaption')}
                        labelHeader={t('dashboard.theme')}
                        valueHeader={t('missing.chartValue')}
                        rows={missingMinifigs.map((row) => ({
                          label: row.name,
                          url: `/ma-collection/minifigs-manquantes?theme=${row.slug}`,
                          value: row.count,
                        }))}
                      />
                      <p className="dashboard-card__more">
                        <Link href="/ma-collection/minifigs-manquantes">{t('missing.seeAll')}</Link>
                      </p>
                    </>
                  ) : (
                    <p className="text-muted">
                      {figures.sets > 0 ? t('missing.noneShort') : t('missing.noSets')}
                    </p>
                  )}
                </section>
                <section className="dashboard-card" aria-labelledby="doubles-title">
                  <h3 id="doubles-title">{t('doubles.title')}</h3>
                  {doubles.count > 0 ? (
                    <>
                      <p className="field__hint">
                        {tc('doubles.summary', doubles.count)}{' '}
                        {tc('doubles.extra', doubles.extraCopies)}
                      </p>
                      <ol className="set-list">
                        {doublesTop.map((minifig) => (
                          <li key={minifig.id} className="set-list__item">
                            <SetImage
                              src={minifig.imgUrl}
                              alt={t('image.minifig', {
                                figNum: minifig.figNum,
                                name: itemName(minifig),
                              })}
                              className="set-list__image"
                              thumb
                            />
                            <div className="set-list__text">
                              <Link href={minifig.url} className="set-list__name">
                                {itemName(minifig)}
                              </Link>
                              <span className="text-muted set-list__meta">
                                {minifig.figNum} ·{' '}
                                {tc('doubles.copies', doublesQuantities[minifig.id] ?? 2)}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ol>
                      <p className="dashboard-card__more">
                        <Link href="/ma-collection?tab=minifigs&doubles=1">
                          {t('doubles.seeAll')}
                        </Link>
                      </p>
                    </>
                  ) : (
                    <p className="text-muted">{t('doubles.none')}</p>
                  )}
                </section>
              </div>
            </section>
          )}
          {current === 'wishlist' && (
            <section aria-labelledby="alerts-title">
              <h2 id="alerts-title" className="visually-hidden">
                {t('dashboard.wishlistAlerts')}
              </h2>
              <div className="dashboard-grid dashboard-grid--split">
                <section className="dashboard-card" aria-labelledby="soon-title">
                  <h3 id="soon-title">{t('dashboard.retiringSoon')}</h3>
                  <p className="field__hint">{t('dashboard.retiringSoonHint')}</p>
                  {retiringSoon.length ? (
                    <SetList
                      sets={retiringSoon}
                      detail={(set) =>
                        tn('dashboard.until', { date: dateNode(wishlistDates[set.id]) ?? '—' })
                      }
                    />
                  ) : (
                    <p className="text-muted">{t('dashboard.noAlerts')}</p>
                  )}
                </section>
                <section className="dashboard-card" aria-labelledby="retired-title">
                  <h3 id="retired-title">{t('dashboard.retiredWanted')}</h3>
                  <p className="field__hint">{t('dashboard.retiredWantedHint')}</p>
                  {retired.length ? (
                    <SetList
                      sets={retired}
                      detail={(set) => (
                        <>
                          {wishlistDates[set.id]
                            ? tn('dashboard.since', { date: dateNode(wishlistDates[set.id]) })
                            : set.year}{' '}
                          <StatusBadge status={set.availabilityStatus} />
                        </>
                      )}
                    />
                  ) : (
                    <p className="text-muted">{t('dashboard.noAlerts')}</p>
                  )}
                </section>
              </div>
            </section>
          )}
        </>
      )}
    </>
  )
}

DashboardPage.layout = [AppLayout]
