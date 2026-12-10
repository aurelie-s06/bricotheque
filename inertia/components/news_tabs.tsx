import { Link } from '@adonisjs/inertia/react'
import { useI18n } from '~/i18n'

/** Two views of the news: releases by month, latest additions to the site */
export default function NewsTabs({ current }: { current: 'month' | 'added' }) {
  const { t } = useI18n()
  return (
    <nav className="tabs" aria-label={t('news.tabs')}>
      <ul className="tabs__list">
        <li>
          <Link
            href="/nouveautes"
            className="tabs__link"
            aria-current={current === 'month' ? 'page' : undefined}
          >
            {t('news.monthTab')}
          </Link>
        </li>
        <li>
          <Link
            href="/nouveautes/ajouts"
            className="tabs__link"
            aria-current={current === 'added' ? 'page' : undefined}
          >
            {t('news.addedTab')}
          </Link>
        </li>
      </ul>
    </nav>
  )
}
