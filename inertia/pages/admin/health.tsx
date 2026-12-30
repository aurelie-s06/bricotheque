import { Fragment, type ReactNode } from 'react'
import { Form, Link } from '@adonisjs/inertia/react'
import { CircleAlert, CircleCheck, CircleX, Server } from 'lucide-react'
import AppLayout from '~/layouts/app'
import AdminShell from '~/components/admin_shell'
import AdminFigures from '~/components/admin_figures'
import { displaySetNum } from '~/lib/set_number'
import { type InertiaProps } from '~/types'
import { useI18n, type MessageKey } from '~/i18n'

type CheckStatus = 'ok' | 'warning' | 'error'

type QuotaDay = { day: string; used: number | null; quota: number | null }

type Log = {
  name: 'jobs' | 'sync'
  exists: boolean
  size: number
  modifiedAt: string | null
  lines: string[]
  hiddenIdle: number
}

type Props = InertiaProps<{
  showIdle: boolean
  cron: { status: CheckStatus; lastRun: string | null }
  imports: {
    status: CheckStatus
    rebrickable: string | null
    brickset: string | null
    lastFailure: { source: string; startedAt: string; error: string } | null
  }
  database: { status: CheckStatus; sizeBytes: number | null }
  disk: {
    status: CheckStatus
    total: number
    warningBytes: number
    folders: { path: string; size: number }[]
  }
  backups: {
    status: CheckStatus
    files: { name: string; size: number; createdAt: string }[]
    keep: number
    next: string | null
  }
  translations: {
    status: CheckStatus
    configured: boolean
    total: number
    left: number
    deepl: { used: number; limit: number } | null
    names: {
      sets: { done: number; left: number }
      minifigs: { done: number; left: number }
    }
    toCheck: number
    perDay: TranslationDay[]
    latest: {
      id: number
      setNum: string
      name: string
      url: string
      translatedAt: string
      ok: boolean
    }[]
  }
  quotas: {
    brickset: { configured: boolean; used: number | null; limit: number }
    pictures: { used: number; limit: number }
    rebrickable: { configured: boolean }
    deeplPerNight: number
    history: Record<'deepl' | 'brickset' | 'pictures', QuotaDay[]>
  }
  catalogue: {
    sets: number
    minifigs: number
    parts: { possible: number; ready: number; waiting: number; aheadPerNight: number }
    pictures: number
    descriptions: number
  }
  images: {
    status: CheckStatus
    broken: { sets: number; minifigs: number }
    missing: { sets: number; minifigs: number }
    check: { total: number; checked: number; lastCheck: string | null }
  }
  environment: {
    node: string
    mode: string
    uptimeSeconds: number
    bricksetKey: boolean
    mailer: string
  }
  logs: Log[]
}>

const ICONS = { ok: CircleCheck, warning: CircleAlert, error: CircleX }

/** A card of the overview: an icon and a word for the state (never the color alone) */
function StatusCard({
  id,
  title,
  status,
  children,
}: {
  id: string
  title: string
  status: CheckStatus
  children: ReactNode
}) {
  const { t } = useI18n()
  const Icon = ICONS[status]
  return (
    <section className={`health-card health-card--${status}`} aria-labelledby={`${id}-title`}>
      <div className="health-card__head">
        <Icon size={20} aria-hidden="true" className="health-card__icon" />
        <h3 id={`${id}-title`} className="health-card__title">
          {title}
        </h3>
        <span className="health-card__state">
          {t(`admin.health.status.${status}` as MessageKey)}
        </span>
      </div>
      {children}
    </section>
  )
}

/** A quota (or a progress): label, bar, percentage; a quota bar turns yellow then red near the end */
function Meter({
  value,
  max,
  label,
  quota = false,
}: {
  value: number
  max: number
  label: string
  quota?: boolean
}) {
  const percent = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0
  const tone = !quota ? 'progress' : percent >= 90 ? 'error' : percent >= 70 ? 'warning' : 'ok'
  return (
    <div className={`health-meter health-meter--${tone}`}>
      <p className="health-meter__label">
        <span>{label}</span>
        <strong className="health-meter__percent">{percent} %</strong>
      </p>
      <div className="health-meter__track" aria-hidden="true">
        <div className="health-meter__bar" style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}

type TranslationDay = {
  day: string
  descriptions: number
  setNames: number
  minifigNames: number
}

/** Series of the translations chart, from the bottom of a bar to its top */
const TRANSLATION_SERIES = [
  { key: 'descriptions', color: 'var(--brick-red)' },
  { key: 'setNames', color: 'var(--brick-blue)' },
  { key: 'minifigNames', color: 'var(--brick-yellow)' },
] as const

/**
 * Translations of each of the last 30 days: one stacked bar per day
 * (descriptions, set names, minifig names), the totals in the legend. The bars
 * are decorative, a hidden table gives the figures.
 */
function TranslationsChart({ days }: { days: TranslationDay[] }) {
  const { t, locale, formatNumber } = useI18n()
  const dayFormat = new Intl.DateTimeFormat(locale === 'fr' ? 'fr-FR' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
  const label = (day: string) => dayFormat.format(new Date(`${day}T12:00:00Z`))
  const total = (day: TranslationDay) => day.descriptions + day.setNames + day.minifigNames
  const max = Math.max(...days.map(total))
  const labels = {
    descriptions: t('admin.health.perDayDescriptions'),
    setNames: t('admin.health.perDaySetNames'),
    minifigNames: t('admin.health.perDayMinifigNames'),
  }
  const sums = Object.fromEntries(
    TRANSLATION_SERIES.map(({ key }) => [key, days.reduce((sum, day) => sum + day[key], 0)])
  ) as Record<(typeof TRANSLATION_SERIES)[number]['key'], number>
  const grand = sums.descriptions + sums.setNames + sums.minifigNames
  const active = days.filter((day) => total(day) > 0)
  const best = active.reduce<TranslationDay | null>(
    (top, day) => (!top || total(day) > total(top) ? day : top),
    null
  )

  if (grand === 0) {
    return <p className="text-muted">{t('admin.health.perDayEmpty')}</p>
  }

  return (
    <figure className="translations-chart">
      <ul className="translations-chart__figures">
        <li>
          <span className="translations-chart__big">{formatNumber(grand)}</span>
          <span className="text-muted">{t('admin.health.perDayTotal')}</span>
        </li>
        <li>
          <span className="translations-chart__big">
            {formatNumber(Math.round(grand / days.length))}
          </span>
          <span className="text-muted">{t('admin.health.perDayAverage')}</span>
        </li>
        {best && (
          <li>
            <span className="translations-chart__big">{formatNumber(total(best))}</span>
            <span className="text-muted">
              {t('admin.health.perDayBest', { day: label(best.day) })}
            </span>
          </li>
        )}
      </ul>

      <div className="translations-chart__plot" aria-hidden="true">
        <span className="translations-chart__max">{formatNumber(max)}</span>
        <div className="translations-chart__bars">
          {days.map((day) => {
            const sum = total(day)
            return (
              <span
                key={day.day}
                className="translations-chart__slot"
                title={`${label(day.day)} : ${TRANSLATION_SERIES.map(
                  ({ key }) => `${labels[key]} ${formatNumber(day[key])}`
                ).join(', ')}`}
              >
                <span
                  className="translations-chart__stack"
                  style={{ height: sum > 0 ? `${Math.max(2, (sum / max) * 100)}%` : 0 }}
                >
                  {TRANSLATION_SERIES.map(({ key, color }) =>
                    day[key] > 0 ? (
                      <span
                        key={key}
                        style={{ flexGrow: day[key], background: color }}
                        className="translations-chart__part"
                      />
                    ) : null
                  )}
                </span>
              </span>
            )
          })}
        </div>
      </div>
      <div className="quota-chart__axis" aria-hidden="true">
        <span>{label(days[0].day)}</span>
        <span>{label(days[Math.floor(days.length / 2)].day)}</span>
        <span>{label(days[days.length - 1].day)}</span>
      </div>

      <figcaption className="translations-chart__legend">
        {TRANSLATION_SERIES.map(({ key, color }) => (
          <span key={key} className="translations-chart__key">
            <span
              className="donut__swatch"
              style={{ '--swatch': color } as React.CSSProperties}
              aria-hidden="true"
            />
            {labels[key]} · <strong>{formatNumber(sums[key])}</strong>
          </span>
        ))}
      </figcaption>

      <table className="visually-hidden">
        <caption>{t('admin.health.perDayTitle')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('admin.health.historyDay')}</th>
            {TRANSLATION_SERIES.map(({ key }) => (
              <th key={key} scope="col">
                {labels[key]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {active.map((day) => (
            <tr key={day.day}>
              <th scope="row">{label(day.day)}</th>
              {TRANSLATION_SERIES.map(({ key }) => (
                <td key={key}>{formatNumber(day[key])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

/** Share of a quota used, 0–100 */
const share = (used: number, quota: number) =>
  quota > 0 ? Math.min(100, Math.round((used / quota) * 100)) : 0

const tone = (percent: number) => (percent >= 90 ? 'error' : percent >= 70 ? 'warning' : 'ok')

/**
 * The last 30 days of a quota: one bar per day, its height the share of
 * the quota used. The bars are decorative, a hidden table gives the figures.
 */
function QuotaChart({ days, title }: { days: QuotaDay[]; title: string }) {
  const { t, locale, formatNumber } = useI18n()
  // Same text on the server and in the browser: fixed time zone
  const dayFormat = new Intl.DateTimeFormat(locale === 'fr' ? 'fr-FR' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
  const label = (day: string) => dayFormat.format(new Date(`${day}T12:00:00Z`))
  const recorded = days.filter(
    (day): day is { day: string; used: number; quota: number } =>
      day.used !== null && day.quota !== null
  )
  if (recorded.length === 0) {
    return <p className="text-muted quota-chart__empty">{t('admin.health.historyEmpty')}</p>
  }
  const peak = Math.max(...recorded.map((day) => share(day.used, day.quota)))

  return (
    <figure className="quota-chart">
      <figcaption className="quota-chart__caption">
        <span>{t('admin.health.historyTitle')}</span>
        <span>{t('admin.health.historyPeak', { percent: peak })}</span>
      </figcaption>
      <div className="quota-chart__bars" aria-hidden="true">
        {days.map((day) => {
          if (day.used === null || day.quota === null) {
            return <span key={day.day} className="quota-chart__slot" />
          }
          const percent = share(day.used, day.quota)
          return (
            <span
              key={day.day}
              className="quota-chart__slot"
              title={`${label(day.day)} : ${formatNumber(day.used)} / ${formatNumber(day.quota)}`}
            >
              <span
                className={`quota-chart__bar quota-chart__bar--${tone(percent)}`}
                style={{ height: `${Math.max(3, percent)}%` }}
              />
            </span>
          )
        })}
      </div>
      <div className="quota-chart__axis" aria-hidden="true">
        <span>{label(days[0].day)}</span>
        <span>{label(days[days.length - 1].day)}</span>
      </div>
      <table className="visually-hidden">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">{t('admin.health.historyDay')}</th>
            <th scope="col">{t('admin.health.historyUsed')}</th>
          </tr>
        </thead>
        <tbody>
          {recorded.map((day) => (
            <tr key={day.day}>
              <th scope="row">{label(day.day)}</th>
              <td>
                {formatNumber(day.used)} / {formatNumber(day.quota)} ({share(day.used, day.quota)}{' '}
                %)
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

/** One API key: its quota and what it is used for */
function QuotaCard({
  title,
  period,
  children,
}: {
  title: string
  period: string
  children: ReactNode
}) {
  return (
    <div className="health-card">
      <div className="health-card__head">
        <h3 className="health-card__title">{title}</h3>
        <span className="health-card__tag">{period}</span>
      </div>
      {children}
    </div>
  )
}

export default function AdminHealth({
  showIdle,
  cron,
  imports,
  database,
  backups,
  disk,
  translations,
  quotas,
  catalogue,
  images,
  environment,
  logs,
}: Props) {
  const { t, tc, formatNumber, formatDateTime } = useI18n()
  const when = (value: string | null) => (value && formatDateTime(value)) || t('admin.never')
  const megabytes = (bytes: number) =>
    t('admin.health.megabytes', { size: formatNumber(Math.round((bytes / 1024 / 1024) * 10) / 10) })
  const hours = Math.floor(environment.uptimeSeconds / 3600)
  const minutes = Math.floor((environment.uptimeSeconds % 3600) / 60)
  const descriptionsAll = translations.total + translations.left

  return (
    <AdminShell title={t('admin.nav.health')}>
      <p className="text-muted">{t('admin.health.lead')}</p>

      <section className="health-block" aria-labelledby="overview-title">
        <h2 id="overview-title" className="brick-title brick-title--green">
          {t('admin.health.overview')}
        </h2>
        <div className="health-grid">
          <StatusCard id="cron" title={t('admin.health.cron')} status={cron.status}>
            <p className="health-card__value">{when(cron.lastRun)}</p>
            <p className="text-muted">
              {cron.status === 'ok' ? t('admin.health.cronOk') : t('admin.health.cronHelp')}
            </p>
          </StatusCard>

          <StatusCard id="imports" title={t('admin.health.imports')} status={imports.status}>
            <dl className="health-card__facts">
              <dt>Rebrickable</dt>
              <dd>{when(imports.rebrickable)}</dd>
              <dt>Brickset</dt>
              <dd>{when(imports.brickset)}</dd>
            </dl>
            {imports.lastFailure && (
              <p className="health-card__error">
                {t('admin.health.lastFailure', {
                  source: imports.lastFailure.source,
                  date: formatDateTime(imports.lastFailure.startedAt) ?? '',
                })}{' '}
                <code>{imports.lastFailure.error}</code>
              </p>
            )}
            {imports.status !== 'ok' && (
              <p className="text-muted">{t('admin.health.importsHelp')}</p>
            )}
            <p className="health-card__link">
              <Link href="/admin/mises-a-jour">{t('admin.nav.updates')}</Link>
            </p>
          </StatusCard>

          <StatusCard id="database" title={t('admin.health.database')} status={database.status}>
            {database.sizeBytes === null ? (
              <p>{t('admin.health.databaseDown')}</p>
            ) : (
              <>
                <p className="health-card__value">{megabytes(database.sizeBytes)}</p>
                <p className="text-muted">{t('admin.health.databaseOk')}</p>
              </>
            )}
          </StatusCard>

          <StatusCard id="backups" title={t('admin.health.backups')} status={backups.status}>
            {backups.files.length === 0 ? (
              <p>{t('admin.health.backupsNone')}</p>
            ) : (
              <>
                <p className="health-card__value">{when(backups.files[0].createdAt)}</p>
                <p className="text-muted">
                  {t('admin.health.backupsLast', { size: megabytes(backups.files[0].size) })}
                </p>
                <ul className="health-backups">
                  {backups.files.map((file) => (
                    <li key={file.name}>
                      <span>{formatDateTime(file.createdAt)}</span>
                      <span className="text-muted">{megabytes(file.size)}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <p className="text-muted">
              {backups.next
                ? t('admin.health.backupsNext', {
                    date: formatDateTime(backups.next) ?? '',
                    keep: backups.keep,
                  })
                : t('admin.health.backupsHelp')}
            </p>
          </StatusCard>

          <StatusCard id="disk" title={t('admin.health.disk')} status={disk.status}>
            <p className="health-card__value">{megabytes(disk.total)}</p>
            <ul className="health-backups">
              {disk.folders.map((folder) => (
                <li key={folder.path}>
                  <code>{folder.path}</code>
                  <span className="text-muted">{megabytes(folder.size)}</span>
                </li>
              ))}
            </ul>
            <p className="text-muted">
              {t(disk.status === 'ok' ? 'admin.health.diskOk' : 'admin.health.diskWarning', {
                limit: megabytes(disk.warningBytes),
              })}
            </p>
          </StatusCard>

          <section className="health-card" aria-labelledby="server-title">
            <div className="health-card__head">
              <Server size={20} aria-hidden="true" className="health-card__icon" />
              <h3 id="server-title" className="health-card__title">
                {t('admin.health.server')}
              </h3>
            </div>
            <dl className="health-card__facts">
              <dt>Node.js</dt>
              <dd>{environment.node}</dd>
              <dt>{t('admin.health.mode')}</dt>
              <dd>{environment.mode}</dd>
              <dt>{t('admin.health.uptimeLabel')}</dt>
              <dd>{t('admin.health.uptime', { hours, minutes })}</dd>
              <dt>{t('admin.health.mailer')}</dt>
              <dd>{environment.mailer}</dd>
            </dl>
          </section>
        </div>
      </section>

      <section className="health-block" aria-labelledby="quotas-title">
        <h2 id="quotas-title" className="brick-title brick-title--yellow">
          {t('admin.health.quotas')}
        </h2>
        <p className="text-muted">{t('admin.health.quotasLead')}</p>
        <div className="health-grid">
          <QuotaCard title={t('admin.health.deeplCard')} period={t('admin.health.perMonth')}>
            {translations.deepl ? (
              <Meter
                quota
                value={translations.deepl.used}
                max={translations.deepl.limit}
                label={t('admin.health.deeplQuota', {
                  used: formatNumber(translations.deepl.used),
                  limit: formatNumber(translations.deepl.limit),
                })}
              />
            ) : (
              <p className="text-muted">{t('admin.health.deeplUnknown')}</p>
            )}
            <p className="text-muted">
              {t('admin.health.deeplPerNight', { count: quotas.deeplPerNight })}
            </p>
            <QuotaChart days={quotas.history.deepl} title={t('admin.health.deeplCard')} />
          </QuotaCard>

          <QuotaCard title={t('admin.health.bricksetCard')} period={t('admin.health.perDay')}>
            {!quotas.brickset.configured ? (
              <p className="text-muted">{t('admin.health.noBricksetKey')}</p>
            ) : quotas.brickset.used === null ? (
              <p className="text-muted">{t('admin.health.bricksetUnknown')}</p>
            ) : (
              <Meter
                quota
                value={quotas.brickset.used}
                max={quotas.brickset.limit}
                label={t('admin.health.bricksetCalls', {
                  used: formatNumber(quotas.brickset.used),
                  limit: formatNumber(quotas.brickset.limit),
                })}
              />
            )}
            <p className="text-muted">{t('admin.health.bricksetHint')}</p>
            <QuotaChart days={quotas.history.brickset} title={t('admin.health.bricksetCard')} />
          </QuotaCard>

          <QuotaCard title={t('admin.health.picturesCard')} period={t('admin.health.perDay')}>
            <Meter
              quota
              value={quotas.pictures.used}
              max={quotas.pictures.limit}
              label={t('admin.health.picturesCalls', {
                used: formatNumber(quotas.pictures.used),
                limit: formatNumber(quotas.pictures.limit),
              })}
            />
            <p className="text-muted">{t('admin.health.picturesHint')}</p>
            <QuotaChart days={quotas.history.pictures} title={t('admin.health.picturesCard')} />
          </QuotaCard>

          <QuotaCard title={t('admin.health.rebrickableCard')} period={t('admin.health.noQuota')}>
            <p className="health-card__value">{t('admin.health.rebrickableValue')}</p>
            <p className="text-muted">{t('admin.health.rebrickableHint')}</p>
          </QuotaCard>
        </div>
      </section>

      <section className="health-block" aria-labelledby="catalogue-title">
        <h2 id="catalogue-title" className="brick-title">
          {t('admin.health.catalogue')}
        </h2>
        <AdminFigures
          figures={[
            { label: t('admin.health.figures.sets'), value: catalogue.sets },
            { label: t('admin.health.figures.minifigs'), value: catalogue.minifigs },
            { label: t('admin.health.figures.partsReady'), value: catalogue.parts.ready },
            { label: t('admin.health.figures.partsWaiting'), value: catalogue.parts.waiting },
            { label: t('admin.health.figures.pictures'), value: catalogue.pictures },
            { label: t('admin.health.figures.descriptions'), value: catalogue.descriptions },
          ]}
        />
        <div className="health-grid health-grid--two">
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
            <p className="text-muted">
              {t('admin.health.partsHint', { count: catalogue.parts.aheadPerNight })}
            </p>
          </div>
          <StatusCard id="images" title={t('admin.health.imagesTitle')} status={images.status}>
            <dl className="health-card__facts">
              {(['sets', 'minifigs'] as const).map((kind) => (
                <Fragment key={kind}>
                  <dt>
                    {t(
                      kind === 'sets'
                        ? 'admin.health.imagesBrokenSets'
                        : 'admin.health.imagesBrokenMinifigs'
                    )}
                  </dt>
                  <dd>
                    {images.broken[kind] > 0 ? (
                      <Link href={`/admin/images?type=${kind}&etat=broken`}>
                        {formatNumber(images.broken[kind])}
                      </Link>
                    ) : (
                      0
                    )}
                  </dd>
                </Fragment>
              ))}
              <dt>{t('admin.health.imagesMissing')}</dt>
              <dd>
                {images.missing.sets + images.missing.minifigs > 0 ? (
                  <Link
                    href={`/admin/images?type=${images.missing.sets > 0 ? 'sets' : 'minifigs'}&etat=missing`}
                  >
                    {formatNumber(images.missing.sets + images.missing.minifigs)}
                  </Link>
                ) : (
                  0
                )}
              </dd>
            </dl>
            <Meter
              value={images.check.checked}
              max={images.check.total}
              label={t('admin.health.imagesChecked', {
                done: formatNumber(images.check.checked),
                total: formatNumber(images.check.total),
              })}
            />
            <p className="text-muted">
              {t('admin.health.imagesLastCheck', { date: when(images.check.lastCheck) })}
            </p>
            <p className="health-card__link">
              <Link href="/admin/images">{t('admin.health.imagesLink')}</Link>
            </p>
          </StatusCard>
        </div>
      </section>

      <section className="health-block" aria-labelledby="translations-title">
        <h2 id="translations-title" className="brick-title brick-title--red">
          <span>
            {t('admin.health.translations')}
            <span className="health-block__state">
              {' · '}
              {t(`admin.health.status.${translations.status}` as MessageKey)}
            </span>
          </span>
        </h2>
        {!translations.configured && (
          <p className="text-muted">{t('admin.health.translationsNoKey')}</p>
        )}
        <div className="health-grid health-grid--two">
          <div className="health-card">
            <h3 className="health-card__title">{t('admin.health.descriptionsTitle')}</h3>
            <Meter
              value={translations.total}
              max={descriptionsAll}
              label={t('admin.health.descriptionsMeter', {
                done: formatNumber(translations.total),
                total: formatNumber(descriptionsAll),
              })}
            />
            {translations.total > 0 && (
              <p className="text-muted">
                {translations.toCheck > 0 ? (
                  <Link href="/admin/traductions?statut=check">
                    {tc('admin.health.translationsToCheck', translations.toCheck)}
                  </Link>
                ) : (
                  t('admin.health.translationsOk')
                )}
              </p>
            )}
          </div>

          <div className="health-card">
            <h3 className="health-card__title">{t('admin.health.namesTitle')}</h3>
            {(['sets', 'minifigs'] as const).map((kind) => {
              const { done, left } = translations.names[kind]
              return (
                <Meter
                  key={kind}
                  value={done}
                  max={done + left}
                  label={t(
                    kind === 'sets' ? 'admin.health.namesSets' : 'admin.health.namesMinifigs',
                    { done: formatNumber(done), total: formatNumber(done + left) }
                  )}
                />
              )
            })}
          </div>

          <div className="health-card health-card--span">
            <div className="health-card__head">
              <h3 className="health-card__title">{t('admin.health.perDayTitle')}</h3>
              <span className="health-card__tag">{t('admin.health.perDayPeriod')}</span>
            </div>
            <TranslationsChart days={translations.perDay} />
          </div>

          {translations.latest.length > 0 && (
            <div className="health-card health-card--span">
              <h3 className="health-card__title">{t('admin.health.translationsLatest')}</h3>
              <ul className="health-latest">
                {translations.latest.map((set) => (
                  <li key={set.id}>
                    <Link href={set.url}>
                      <span className="health-latest__number">{displaySetNum(set.setNum)}</span>{' '}
                      {set.name}
                    </Link>
                    <span className="text-muted">
                      {formatDateTime(set.translatedAt)}
                      {!set.ok && <strong> · {t('admin.translations.filter.check')}</strong>}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="health-card__link">
                <Link href="/admin/traductions?statut=done">
                  {t('admin.health.translationsAll')}
                </Link>
              </p>
            </div>
          )}
        </div>
      </section>

      <section className="health-block" aria-labelledby="tools-title">
        <h2 id="tools-title" className="brick-title brick-title--yellow">
          {t('admin.health.tools')}
        </h2>
        <p className="text-muted">{t('admin.health.toolsLead')}</p>
        <div className="health-actions">
          <Form route="admin.health.email">
            {({ processing }) => (
              <button type="submit" className="btn btn--secondary" disabled={processing}>
                {t('admin.health.sendTestMail')}
              </button>
            )}
          </Form>
          {environment.bricksetKey && (
            <Form route="admin.health.brickset">
              {({ processing }) => (
                <button type="submit" className="btn btn--secondary" disabled={processing}>
                  {t('admin.health.checkQuota')}
                </button>
              )}
            </Form>
          )}
        </div>
      </section>

      <section className="health-block" aria-labelledby="logs-title">
        <h2 id="logs-title" className="brick-title">
          {t('admin.health.logs')}
        </h2>
        <p className="text-muted">
          {showIdle ? (
            <Link href="/admin/sante">{t('admin.health.hideIdle')}</Link>
          ) : (
            <Link href="/admin/sante?tout=1">{t('admin.health.showIdle')}</Link>
          )}
        </p>
        {logs.map((log) => (
          <section
            key={log.name}
            className="health-card health-log"
            aria-labelledby={`log-${log.name}-title`}
          >
            <div className="translation__label-row">
              <h3 id={`log-${log.name}-title`} className="health-card__title">
                tmp/{log.name}.log
                <span className="text-muted health-log__meta">
                  {' · '}
                  {log.exists
                    ? t('admin.health.logMeta', {
                        size: megabytes(log.size),
                        date: (log.modifiedAt && formatDateTime(log.modifiedAt)) || '–',
                      })
                    : t('admin.health.logMissing')}
                </span>
              </h3>
              {log.exists && log.size > 0 && (
                <Form route="admin.health.clearLog" routeParams={{ name: log.name }}>
                  {({ processing }) => (
                    <button type="submit" className="btn btn--ghost btn--sm" disabled={processing}>
                      {t('admin.health.clearLog')}
                      <span className="visually-hidden"> tmp/{log.name}.log</span>
                    </button>
                  )}
                </Form>
              )}
            </div>
            {log.lines.length > 0 ? (
              <pre className="health-log__content" tabIndex={0} aria-label={`tmp/${log.name}.log`}>
                {log.lines.join('\n')}
              </pre>
            ) : (
              <p className="text-muted">{t('admin.health.logEmpty')}</p>
            )}
            {log.hiddenIdle > 0 && (
              <p className="text-muted">{tc('admin.health.hiddenIdle', log.hiddenIdle)}</p>
            )}
          </section>
        ))}
      </section>
    </AdminShell>
  )
}

AdminHealth.layout = [AppLayout]
