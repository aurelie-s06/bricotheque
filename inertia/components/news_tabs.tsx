import { Link } from '@adonisjs/inertia/react'
import { useI18n } from '~/i18n'

/** Views of the news: releases by month, latest additions to the site, sets leaving soon */
export default function NewsTabs({ current }: { current: 'month' | 'added' | 'retiring' }) {
  const { t } = useI18n()
  return (
    <nav className="tabs tabs--segmented" aria-label={t('news.tabs')}>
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
        <li>
          <Link
            href="/nouveautes/bientot-retires"
            className="tabs__link"
            aria-current={current === 'retiring' ? 'page' : undefined}
          >
            {t('news.retiringTab')}
          </Link>
        </li>
      </ul>
    </nav>
  )
}
