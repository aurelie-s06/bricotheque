import { Link } from '@adonisjs/inertia/react'
import { type Data } from '@generated/data'
import AppLayout from '~/layouts/app'
import Seo, { JsonLd } from '~/components/seo'
import { usePage } from '@inertiajs/react'
import SetCard from '~/components/set_card'
import SearchForm from '~/components/search_form'
import { type InertiaProps } from '~/types'
import { useI18n } from '~/i18n'

type Showcase = {
  counts: { sets: number; minifigs: number; themes: number }
  mosaic: string[]
  themes: { name: string; url: string; count: number; image: string | null }[]
}

type Props = InertiaProps<{
  showcase: Showcase
  announcements: Data.BrickSet[]
}>

export default function Home({ showcase, announcements }: Props) {
  const { t, tc, tn, dateNode, formatNumber } = useI18n()
  const { siteUrl } = usePage().props
  return (
    <>
      <Seo />
      {/* The site and its search, for the search engines */}
      <JsonLd
        id="website"
        data={{
          '@type': 'WebSite',
          'name': 'Bricothèque',
          'alternateName': ['Bricotheque', 'La Bricothèque'],
          'description': t('site.defaultDescription'),
          'inLanguage': ['fr', 'en'],
          'url': `${siteUrl}/`,
          'publisher': {
            '@type': 'Organization',
            'name': 'Bricothèque',
            'url': `${siteUrl}/`,
            'logo': `${siteUrl}/icon-512.png`,
          },
          'potentialAction': {
            '@type': 'SearchAction',
            'target': `${siteUrl}/recherche?q={search_term_string}`,
            'query-input': 'required name=search_term_string',
          },
        }}
      />

      <section className="hero" aria-labelledby="hero-title">
        <div className="hero__content">
          <h1 id="hero-title">{t('home.title')}</h1>
          <p className="hero__lead">{t('home.lead')}</p>
          <SearchForm />
        </div>
        {/* The figures of the catalogue: one yellow brick, the others white */}
        <ul className="hero__figures">
          <li className="brick brick--yellow">
            <strong>{formatNumber(showcase.counts.sets)}</strong> {t('home.figureSets')}
          </li>
          <li className="brick">
            <strong>{formatNumber(showcase.counts.minifigs)}</strong> {t('home.figureMinifigs')}
          </li>
          <li className="brick">
            <strong>{formatNumber(showcase.counts.themes)}</strong> {t('home.figureThemes')}
          </li>
        </ul>
      </section>

      {showcase.themes.length > 0 && (
        <section aria-labelledby="themes-title" className="home-section">
          <div className="home-section__header">
            <h2 id="themes-title" className="brick-title brick-title--red">
              {t('home.bigThemes')}
            </h2>
            <Link href="/themes">{t('home.allThemes')}</Link>
          </div>
          <ul className="theme-wall">
            {showcase.themes.map((theme) => (
              <li key={theme.url}>
                <Link href={theme.url} className="brick theme-wall__brick">
                  <span className="theme-wall__name">{theme.name}</span>
                  <span className="theme-wall__count">{tc('count.sets', theme.count)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {announcements.length > 0 && (
        <section aria-labelledby="announcements-title" className="home-section">
          <div className="home-section__header">
            <h2 id="announcements-title" className="brick-title">
              {t('home.announcements')}
            </h2>
            <Link href="/sets?status=upcoming">{t('home.allAnnouncements')}</Link>
          </div>
          <ul className="card-grid">
            {announcements.map((set) => (
              <li key={set.id}>
                <SetCard
                  set={set}
                  note={
                    set.releaseDate
                      ? tn('home.releaseOn', { date: dateNode(set.releaseDate) })
                      : t('home.releaseTbc')
                  }
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

Home.layout = [AppLayout]
