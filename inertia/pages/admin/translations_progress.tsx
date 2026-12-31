import { Link } from '@adonisjs/inertia/react'
import AppLayout from '~/layouts/app'
import AdminShell from '~/components/admin_shell'
import Meter from '~/components/meter'
import TranslationsTabs from '~/components/translations_tabs'
import TranslationsChart, { type TranslationDay } from '~/components/translations_chart'
import { displaySetNum } from '~/lib/set_number'
import { type InertiaProps } from '~/types'
import { useI18n } from '~/i18n'

type Progress = { done: number; left: number }

type Props = InertiaProps<{
  configured: boolean
  descriptions: Progress
  names: { sets: Progress; minifigs: Progress }
  namesTodo: number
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
}>

/** Back office: how far the translations are, day by day */
export default function AdminTranslationsProgress({
  configured,
  descriptions,
  names,
  namesTodo,
  toCheck,
  perDay,
  latest,
}: Props) {
  const { t, tc, formatNumber, formatDateTime } = useI18n()
  const figures = ({ done, left }: Progress) => ({
    done: formatNumber(done),
    total: formatNumber(done + left),
  })

  return (
    <AdminShell title={t('admin.nav.translations')}>
      <TranslationsTabs />
      {!configured && <p className="text-muted">{t('admin.health.translationsNoKey')}</p>}

      <div className="health-grid health-grid--two">
        <section className="health-card" aria-labelledby="descriptions-title">
          <h2 id="descriptions-title" className="health-card__title">
            {t('admin.health.descriptionsTitle')}
          </h2>
          <Meter
            value={descriptions.done}
            max={descriptions.done + descriptions.left}
            label={t('admin.health.descriptionsMeter', figures(descriptions))}
          />
          {descriptions.done > 0 && (
            <p className="text-muted">
              {toCheck > 0 ? (
                <Link href="/admin/traductions?statut=check">
                  {tc('admin.health.translationsToCheck', toCheck)}
                </Link>
              ) : (
                t('admin.health.translationsOk')
              )}
            </p>
          )}
        </section>

        <section className="health-card" aria-labelledby="names-title">
          <h2 id="names-title" className="health-card__title">
            {t('admin.health.namesTitle')}
          </h2>
          <Meter
            value={names.sets.done}
            max={names.sets.done + names.sets.left}
            label={t('admin.health.namesSets', figures(names.sets))}
          />
          <Meter
            value={names.minifigs.done}
            max={names.minifigs.done + names.minifigs.left}
            label={t('admin.health.namesMinifigs', figures(names.minifigs))}
          />
          {namesTodo > 0 && (
            <p>
              <Link href="/admin/traductions/noms">
                {tc('admin.names.stillEnglish', namesTodo)}
              </Link>
            </p>
          )}
        </section>

        <section className="health-card health-card--span" aria-labelledby="per-day-title">
          <div className="health-card__head">
            <h2 id="per-day-title" className="health-card__title">
              {t('admin.health.perDayTitle')}
            </h2>
            <span className="health-card__tag">{t('admin.health.perDayPeriod')}</span>
          </div>
          <TranslationsChart days={perDay} />
        </section>

        {latest.length > 0 && (
          <section className="health-card health-card--span" aria-labelledby="latest-title">
            <h2 id="latest-title" className="health-card__title">
              {t('admin.health.translationsLatest')}
            </h2>
            <ul className="health-latest">
              {latest.map((set) => (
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
              <Link href="/admin/traductions?statut=done">{t('admin.health.translationsAll')}</Link>
            </p>
          </section>
        )}
      </div>
    </AdminShell>
  )
}

AdminTranslationsProgress.layout = [AppLayout]
