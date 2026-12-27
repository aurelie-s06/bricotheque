import { useSyncExternalStore } from 'react'
import { Link } from '@adonisjs/inertia/react'
import { Share2 } from 'lucide-react'
import { type Data } from '@generated/data'
import AppLayout from '~/layouts/app'
import Seo from '~/components/seo'
import Breadcrumb from '~/components/breadcrumb'
import SetImage from '~/components/set_image'
import Mascot from '~/components/mascot'
import { type InertiaProps } from '~/types'
import { useI18n } from '~/i18n'
import { displaySetNum } from '~/lib/set_number'
import { notify } from '~/lib/notify'

type Props = InertiaProps<{
  year: number
  years: number[]
  figures: {
    sets: number
    copies: number
    pieces: number
    minifigs: number
    wished: number
    value: Record<'eur' | 'usd', { total: number; sets: number }>
  }
  byMonth: number[]
  themes: { name: string; url: string; count: number }[]
  biggest: Data.BrickSet[]
  oldest: Data.BrickSet[]
  first: Data.BrickSet[]
  firstDate: string | null
  rarest: Data.Minifig[]
  rarestSets: number | null
}>

/** Height of a 2×4 brick without its studs */
const BRICK_HEIGHT = 0.0096

/** Things to compare the pile of pieces with, the tallest last (metres) */
const LANDMARKS = [
  { key: 'door', height: 2 },
  { key: 'giraffe', height: 5.5 },
  { key: 'arc', height: 50 },
  { key: 'liberty', height: 93 },
  { key: 'eiffel', height: 330 },
] as const

/** The pieces of the year stacked like 2×4 bricks: "a 52 m tower" */
function PileFact({ pieces }: { pieces: number }) {
  const { t, formatNumber } = useI18n()
  const height = pieces * BRICK_HEIGHT
  const landmark = [...LANDMARKS].reverse().find((item) => height >= item.height)
  return (
    <p className="recap__fact">
      {t('recap.pile', {
        pieces: formatNumber(pieces),
        height: formatNumber(height >= 10 ? Math.round(height) : Math.round(height * 10) / 10),
      })}{' '}
      {landmark && <strong>{t(`recap.taller.${landmark.key}`)}</strong>}
    </p>
  )
}

/** One column of bricks per month; the figures are in the text, the bars are drawing only */
function Months({ counts, year }: { counts: number[]; year: number }) {
  const { t, tc, locale } = useI18n()
  const intl = locale === 'en' ? 'en-GB' : 'fr-FR'
  const name = (month: number, style: 'long' | 'short') =>
    new Intl.DateTimeFormat(intl, { month: style, timeZone: 'UTC' }).format(
      Date.UTC(year, month, 1)
    )
  const max = Math.max(...counts)
  const best = counts.indexOf(max)
  return (
    <>
      <ol className="recap-months">
        {counts.map((count, month) => (
          <li key={month} className={month === best ? 'recap-months__best' : undefined}>
            <span className="recap-months__bar" aria-hidden="true">
              {Array.from({ length: Math.min(count, 12) }, (_, index) => (
                <span key={index} className="recap-months__brick" />
              ))}
            </span>
            <span className="recap-months__count" aria-hidden="true">
              {count}
            </span>
            <span className="recap-months__name" aria-hidden="true">
              {name(month, 'short').replace('.', '')}
            </span>
            <span className="visually-hidden">
              {name(month, 'long')} : {tc('recap.setsCount', count)}
            </span>
          </li>
        ))}
      </ol>
      {max > 0 && (
        <p className="recap__fact">
          {t('recap.bestMonth', { month: name(best, 'long') })}{' '}
          <strong>{tc('recap.setsCount', max)}</strong>
        </p>
      )}
    </>
  )
}

/** A record of the year: a picture, what it is and why */
function Record({
  title,
  item,
  alt,
  detail,
}: {
  title: string
  item: Data.BrickSet | Data.Minifig
  alt: string
  detail: React.ReactNode
}) {
  const { itemName } = useI18n()
  return (
    <li className="brick recap-record">
      <h3 className="recap-record__title">{title}</h3>
      <div className="recap-record__picture">
        <SetImage src={item.imgUrl} alt={alt} thumb />
      </div>
      <Link href={item.url} className="recap-record__name">
        {itemName(item)}
      </Link>
      <span className="recap-record__detail">{detail}</span>
    </li>
  )
}

/** "Partager mon année": the share sheet of the phone, or a copy of the text */
function ShareButton({ text }: { text: string }) {
  const { t } = useI18n()
  // Needs the browser: shown once the page runs
  const ready = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  )
  if (!ready) return null

  async function share() {
    const url = window.location.origin
    if (navigator.share) {
      try {
        await navigator.share({ text, url })
      } catch {
        // closed by the user: nothing to say
      }
      return
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`)
      notify(t('recap.copied'))
    } catch {
      notify(t('wishlist.copyFailed'), 'error')
    }
  }

  return (
    <button type="button" className="btn" onClick={share}>
      <Share2 size={18} aria-hidden="true" /> {t('recap.share')}
    </button>
  )
}

export default function YearPage(props: Props) {
  const { year, years, figures, byMonth, themes, biggest, oldest, first, firstDate } = props
  const { t, tc, tn, formatNumber, formatPrice, priceCurrency, dateNode, itemName } = useI18n()
  const worth = figures.value[priceCurrency === 'USD' ? 'usd' : 'eur']
  const empty = figures.sets === 0 && figures.minifigs === 0
  const favourite = themes[0]
  const rarest = props.rarest[0]
  const title = t('recap.title', { year })

  return (
    <>
      <Seo noindex title={title} description={t('recap.metaDescription')} />
      <Breadcrumb
        items={[
          { name: t('breadcrumb.home'), url: '/' },
          { name: t('dashboard.title'), url: '/tableau-de-bord' },
          { name: title },
        ]}
      />
      <div className="page-header recap__header">
        <h1>{title}</h1>
        {!empty && <p className="recap__lead">{t('recap.lead')}</p>}
      </div>

      {years.length > 1 && (
        <nav className="tabs" aria-label={t('recap.years')}>
          <ul className="tabs__list">
            {years.map((item) => (
              <li key={item}>
                <Link
                  href={`/mon-annee/${item}`}
                  className="tabs__link"
                  aria-current={item === year ? 'page' : undefined}
                >
                  {item}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {empty ? (
        <div className="empty-state">
          <Mascot variant="empty" />
          <h2>{t('recap.empty', { year })}</h2>
          <p className="text-muted">{t('recap.emptyHint')}</p>
          <Link href="/sets" className="btn">
            {t('collection.browse')}
          </Link>
        </div>
      ) : (
        <>
          <section className="brick-wall recap__section" aria-labelledby="recap-figures">
            <h2 id="recap-figures" className="visually-hidden">
              {t('dashboard.figures')}
            </h2>
            <dl className="brick-wall__row brick-wall__figures">
              {[
                {
                  label: t('recap.sets'),
                  value: formatNumber(figures.sets),
                  hint:
                    figures.copies > figures.sets ? tc('collection.copies', figures.copies) : null,
                },
                {
                  label: t('recap.minifigs'),
                  value: formatNumber(figures.minifigs),
                  hint: null,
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
                        value: formatPrice(worth.total, priceCurrency)!,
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
            {figures.pieces > 0 && <PileFact pieces={figures.pieces} />}
            {figures.wished > 0 && (
              <p className="recap__fact">{tc('recap.wished', figures.wished)}</p>
            )}
          </section>

          {figures.sets > 0 && (
            <section className="recap__section" aria-labelledby="recap-months">
              <h2 id="recap-months" className="brick-title brick-title--red">
                <span>{t('recap.months')}</span>
              </h2>
              <Months counts={byMonth} year={year} />
            </section>
          )}

          {favourite && (
            <section className="recap__section" aria-labelledby="recap-theme">
              <h2 id="recap-theme" className="brick-title brick-title--yellow">
                <span>{t('recap.theme')}</span>
              </h2>
              <ol className="brick-wall__row recap-themes">
                {themes.map((theme, index) => (
                  <li key={theme.url}>
                    <Link href={theme.url} className="brick theme-wall__brick recap-themes__brick">
                      <span className="recap-themes__rank">
                        {t('recap.rank', { rank: index + 1 })}
                      </span>
                      <span className="theme-wall__name">{theme.name}</span>
                      <span className="theme-wall__count">
                        {tc('recap.setsCount', theme.count)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {(first[0] || biggest[0] || oldest[0] || rarest) && (
            <section className="recap__section" aria-labelledby="recap-records">
              <h2 id="recap-records" className="brick-title brick-title--green">
                <span>{t('recap.records')}</span>
              </h2>
              <ul className="recap-records">
                {first[0] && (
                  <Record
                    title={t('recap.first')}
                    item={first[0]}
                    alt={t('image.set', {
                      setNum: displaySetNum(first[0].setNum),
                      name: first[0].name,
                    })}
                    detail={tn('recap.firstDate', { date: dateNode(firstDate) ?? '—' })}
                  />
                )}
                {biggest[0] && (
                  <Record
                    title={t('recap.biggest')}
                    item={biggest[0]}
                    alt={t('image.set', {
                      setNum: displaySetNum(biggest[0].setNum),
                      name: biggest[0].name,
                    })}
                    detail={tc('count.pieces', biggest[0].numParts)}
                  />
                )}
                {oldest[0] && (
                  <Record
                    title={t('recap.oldest')}
                    item={oldest[0]}
                    alt={t('image.set', {
                      setNum: displaySetNum(oldest[0].setNum),
                      name: oldest[0].name,
                    })}
                    detail={t('recap.released', { year: oldest[0].year ?? '—' })}
                  />
                )}
                {rarest && (
                  <Record
                    title={t('recap.rarest')}
                    item={rarest}
                    alt={t('image.minifig', { figNum: rarest.figNum, name: itemName(rarest) })}
                    detail={
                      props.rarestSets ? tc('recap.inSets', props.rarestSets) : t('recap.inNoSet')
                    }
                  />
                )}
              </ul>
            </section>
          )}

          <div className="recap__share">
            <ShareButton
              text={t('recap.shareText', {
                year,
                sets: tc('recap.setsCount', figures.sets),
                pieces: tc('count.pieces', figures.pieces),
              })}
            />
            <Link href="/tableau-de-bord" className="btn btn--ghost">
              {t('recap.toDashboard')}
            </Link>
          </div>
        </>
      )}
    </>
  )
}

YearPage.layout = [AppLayout]
