import { Link } from '@adonisjs/inertia/react'
import AppLayout from '~/layouts/app'
import AdminShell from '~/components/admin_shell'
import AdminFigures from '~/components/admin_figures'
import Meter from '~/components/meter'
import BrickChart from '~/components/brick_chart'
import { displaySetNum } from '~/lib/set_number'
import { type InertiaProps } from '~/types'
import { useI18n, type MessageKey } from '~/i18n'

type TopItem = { number: string; name: string; url: string; value: number }

type Props = InertiaProps<{
  figures: {
    users: number
    verified: number
    newUsers: number
    collectors: number
    setsOwned: number
    setsWanted: number
    minifigsOwned: number
    sharedWishlists: number
  }
  catalogue: {
    sets: number
    minifigs: number
    parts: { possible: number; ready: number; waiting: number; aheadPerNight: number }
    pictures: number
    descriptions: number
  }
  signups: { month: string; value: number }[]
  top: {
    setsOwned: TopItem[]
    setsWanted: TopItem[]
    minifigsOwned: TopItem[]
    minifigsWanted: TopItem[]
  }
}>

const TOPS = [
  { key: 'setsOwned', title: 'admin.stats.topSetsOwned', sets: true },
  { key: 'setsWanted', title: 'admin.stats.topSetsWanted', sets: true },
  { key: 'minifigsOwned', title: 'admin.stats.topMinifigsOwned', sets: false },
  { key: 'minifigsWanted', title: 'admin.stats.topMinifigsWanted', sets: false },
] as const

export default function AdminStats({ figures, catalogue, signups, top }: Props) {
  const { t, locale, formatNumber } = useI18n()
  // Same text on the server and in the browser: fixed time zone
  const monthFormat = new Intl.DateTimeFormat(locale === 'fr' ? 'fr-FR' : 'en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
  const tiles: [MessageKey, number][] = [
    ['admin.stats.users', figures.users],
    ['admin.stats.verified', figures.verified],
    ['admin.stats.newUsers', figures.newUsers],
    ['admin.stats.collectors', figures.collectors],
    ['admin.stats.setsOwned', figures.setsOwned],
    ['admin.stats.setsWanted', figures.setsWanted],
    ['admin.stats.minifigsOwned', figures.minifigsOwned],
    ['admin.stats.sharedWishlists', figures.sharedWishlists],
  ]

  return (
    <AdminShell title={t('admin.nav.stats')}>
      <h2 className="brick-title brick-title--green">{t('admin.stats.members')}</h2>
      <AdminFigures figures={tiles.map(([label, value]) => ({ label: t(label), value }))} />

      <div className="admin-sections">
        <section className="admin-section" aria-labelledby="signups-title">
          <h2 id="signups-title" className="brick-title">
            {t('admin.stats.signups')}
          </h2>
          <BrickChart
            caption={t('admin.stats.signupsCaption')}
            labelHeader={t('admin.stats.month')}
            valueHeader={t('admin.stats.signupCount')}
            rows={signups.map((row) => ({
              label: monthFormat.format(new Date(`${row.month}-01T12:00:00Z`)),
              value: row.value,
            }))}
          />
        </section>

        {TOPS.map(({ key, title, sets }) => (
          <section key={key} className="admin-section" aria-labelledby={`${key}-title`}>
            <h2 id={`${key}-title`} className="brick-title">
              {t(title)}
            </h2>
            {top[key].length === 0 ? (
              <p className="text-muted">{t('admin.stats.empty')}</p>
            ) : (
              <BrickChart
                caption={t(title)}
                labelHeader={t('admin.catalogue.item')}
                valueHeader={t('admin.stats.memberCount')}
                rows={top[key].map((item) => ({
                  label: `${sets ? displaySetNum(item.number) : item.number} ${item.name}`,
                  url: item.url,
                  value: item.value,
                }))}
              />
            )}
          </section>
        ))}
      </div>
      <p className="text-muted">{t('admin.stats.note')}</p>

      <section className="health-block" aria-labelledby="catalogue-title">
        <h2 id="catalogue-title" className="brick-title brick-title--yellow">
          {t('admin.health.catalogue')}
        </h2>
        <AdminFigures
          figures={[
            { label: t('admin.health.figures.sets'), value: catalogue.sets },
            { label: t('admin.health.figures.minifigs'), value: catalogue.minifigs },
            { label: t('admin.health.figures.pictures'), value: catalogue.pictures },
            { label: t('admin.health.figures.descriptions'), value: catalogue.descriptions },
          ]}
        />
        <div className="health-card">
          <h3 className="health-card__title">{t('admin.health.partsTitle')}</h3>
          <Meter
            value={catalogue.parts.ready}
            max={catalogue.parts.possible}
            label={t('admin.health.partsMeter', {
              done: formatNumber(catalogue.parts.ready),
              total: formatNumber(catalogue.parts.possible),
            })}
          />
          <dl className="health-card__facts">
            <dt>{t('admin.health.figures.partsWaiting')}</dt>
            <dd>{formatNumber(catalogue.parts.waiting)}</dd>
          </dl>
          <p className="text-muted">
            {t('admin.health.partsHint', { count: catalogue.parts.aheadPerNight })}
          </p>
          <p className="health-card__link">
            <Link href="/admin/listes-de-pieces">{t('admin.partsLists.link')}</Link>
          </p>
        </div>
      </section>
    </AdminShell>
  )
}

AdminStats.layout = [AppLayout]
