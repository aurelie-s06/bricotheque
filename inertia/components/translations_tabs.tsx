import { usePage } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import { useI18n } from '~/i18n'

const TABS = [
  { href: '/admin/traductions', label: 'admin.translations.tab.descriptions' },
  { href: '/admin/traductions/noms', label: 'admin.translations.tab.names' },
  { href: '/admin/traductions/suivi', label: 'admin.translations.tab.progress' },
] as const

/** Pages of the "Translations" section of the back office */
export default function TranslationsTabs() {
  const { t } = useI18n()
  const path = usePage().url.split('?')[0]
  return (
    <nav className="tabs tabs--segmented" aria-label={t('admin.translations.tabs')}>
      <ul className="tabs__list">
        {TABS.map(({ href, label }) => (
          <li key={href}>
            <Link
              href={href}
              className="tabs__link"
              aria-current={path === href ? 'page' : undefined}
            >
              {t(label)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
