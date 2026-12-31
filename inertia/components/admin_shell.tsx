import { useEffect, useRef, type ReactNode } from 'react'
import { usePage } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import {
  Activity,
  Blocks,
  ChartColumn,
  Image,
  Languages,
  LayoutDashboard,
  PencilLine,
  SquarePlus,
  RefreshCw,
  Users,
} from 'lucide-react'
import Seo from '~/components/seo'
import Breadcrumb from '~/components/breadcrumb'
import { useI18n } from '~/i18n'

const ITEMS = [
  { href: '/admin', label: 'admin.nav.dashboard', icon: LayoutDashboard },
  { href: '/admin/catalogue', label: 'admin.nav.catalogue', icon: PencilLine },
  { href: '/admin/ajouts', label: 'admin.nav.manual', icon: SquarePlus },
  { href: '/admin/images', label: 'admin.nav.images', icon: Image },
  { href: '/admin/traductions', label: 'admin.nav.translations', icon: Languages },
  { href: '/admin/listes-de-pieces', label: 'admin.nav.partsLists', icon: Blocks },
  { href: '/admin/mises-a-jour', label: 'admin.nav.updates', icon: RefreshCw },
  { href: '/admin/utilisateurs', label: 'admin.nav.users', icon: Users },
  { href: '/admin/statistiques', label: 'admin.nav.stats', icon: ChartColumn },
  { href: '/admin/sante', label: 'admin.nav.health', icon: Activity },
] as const

/**
 * Frame of the back office pages: same look as the site, a menu at the
 * top (one row that scrolls sideways on a phone) and the page content.
 */
export default function AdminShell({
  title,
  parent,
  children,
}: {
  title: string
  /** Section page above this one in the breadcrumb (e.g. the users list) */
  parent?: { name: string; url: string }
  children: ReactNode
}) {
  const { t } = useI18n()
  const { url } = usePage()
  const path = url.split('?')[0]
  const menu = useRef<HTMLUListElement>(null)

  // Phone: brings the current page into view in the scrolling menu
  useEffect(() => {
    const list = menu.current
    const link = list?.querySelector<HTMLElement>('[aria-current]')
    if (!list || !link) return
    const box = link.getBoundingClientRect()
    list.scrollLeft +=
      box.left + box.width / 2 - list.getBoundingClientRect().left - list.clientWidth / 2
  }, [path])

  return (
    <>
      <Breadcrumb
        items={[
          { name: t('breadcrumb.home'), url: '/' },
          ...(path === '/admin'
            ? [{ name: t('admin.title') }]
            : [
                { name: t('admin.title'), url: '/admin' },
                ...(parent ? [parent] : []),
                { name: title },
              ]),
        ]}
      />
      <div className="admin">
        <Seo noindex title={`${title} – ${t('admin.title')}`} />
        <nav className="admin__nav" aria-label={t('admin.navLabel')}>
          <ul className="admin__menu" ref={menu}>
            {ITEMS.map(({ href, label, icon: Icon }) => {
              const current = href === '/admin' ? path === '/admin' : path.startsWith(href)
              return (
                <li key={label}>
                  <Link
                    href={href}
                    className="admin__link"
                    aria-current={current ? 'page' : undefined}
                  >
                    <span className="admin__icon">
                      <Icon size={24} aria-hidden="true" />
                    </span>
                    {t(label)}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
        <div className="admin__content">
          <h1>{title}</h1>
          {children}
        </div>
      </div>
    </>
  )
}
