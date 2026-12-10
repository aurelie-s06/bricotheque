import { Link } from '@adonisjs/inertia/react'
import { usePage } from '@inertiajs/react'
import { type Data } from '@generated/data'
import AppLayout from '~/layouts/app'
import Seo from '~/components/seo'
import Breadcrumb from '~/components/breadcrumb'
import SetCard from '~/components/set_card'
import NewsTabs from '~/components/news_tabs'
import { type InertiaProps } from '~/types'
import { useI18n } from '~/i18n'

type Props = InertiaProps<{
  days: number
  sets: Data.BrickSet[]
  /** Day each set was added (YYYY-MM-DD), by id */
  addedOn: Record<string, string>
}>

/** "Derniers ajouts": the sets added to the catalogue lately, by day */
export default function NewsAdded({ days, sets, addedOn }: Props) {
  const { t, tc, tn, dateNode } = useI18n()
  const { props } = usePage()

  // One group per day, newest first (the sets come in that order)
  const groups: { day: string; sets: Data.BrickSet[] }[] = []
  for (const set of sets) {
    const day = addedOn[set.id]
    if (groups.at(-1)?.day !== day) groups.push({ day, sets: [] })
    groups.at(-1)!.sets.push(set)
  }

  return (
    <>
      <Seo title={t('news.addedTitle')} description={t('news.addedMeta', { days })} />
      <Breadcrumb
        items={[
          { name: t('breadcrumb.home'), url: '/' },
          { name: t('nav.news'), url: '/nouveautes' },
          { name: t('news.addedTab') },
        ]}
      />
      <div className="page-header">
        <h1>{t('news.addedTitle')}</h1>
        <p className="text-muted">{t('news.addedLead', { days })}</p>
        <p>
          <Link href={props.user ? '/mon-compte?reglage=preferences' : '/inscription'}>
            {t('news.addedAlerts')}
          </Link>
        </p>
      </div>
      <NewsTabs current="added" />

      <p className="text-muted results-count" role="status">
        {tc('news.addedTotal', sets.length)}
      </p>
      {groups.length === 0 ? (
        <p className="empty-state">{t('news.addedEmpty', { days })}</p>
      ) : (
        groups.map((group) => (
          <section key={group.day} aria-labelledby={`added-${group.day}`}>
            <h2 id={`added-${group.day}`} className="year-heading brick-title">
              <span>{tn('news.addedOn', { date: dateNode(group.day) })}</span>
            </h2>
            <ul className="card-grid">
              {group.sets.map((set) => (
                <li key={set.id}>
                  <SetCard set={set} headingLevel={3} />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </>
  )
}

NewsAdded.layout = [AppLayout]
