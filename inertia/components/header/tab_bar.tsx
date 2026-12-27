import { router, usePage } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Blocks, LayoutGrid, LibraryBig, LogIn, Sparkles } from 'lucide-react'
import MinifigHeadIcon from '~/components/header/minifig_head_icon'
import NavLink, { type NavRoute } from '~/components/nav_link'
import AccountLinks from '~/components/header/account_links'
import { useDismissableDetails } from '~/components/header/use_dismiss'
import { urlFor } from '~/client'
import { useI18n } from '~/i18n'

/**
 * Small screens: a floating bubble of icons at the bottom, within reach of the thumb. The
 * names stay for screen readers. The logo leads home. Members: Sets, Minifigs, New sets, Collection, Account (opens their menu).
 * Visitors: Sets, Minifigs, Themes, New sets, Log in.
 */
export default function TabBar() {
  const { props } = usePage()
  const { t } = useI18n()
  // The yellow brick slides to the tab as soon as it is tapped, before the page arrives
  const [pending, setPending] = useState<number | null>(null)
  useEffect(() => router.on('finish', () => setPending(null)), [])
  const go = (index: number) => () => setPending(index)
  const style = pending === null ? undefined : ({ '--tab-index': pending } as CSSProperties)

  return (
    <nav className="tab-bar" aria-label={t('site.mainMenu')}>
      <ul
        className={`tab-bar__list ${pending === null ? '' : 'tab-bar__list--pending'}`.trim()}
        style={style}
      >
        <Tab route="sets.index" href={props.catalogueUrls.sets} icon={<Blocks />} onTap={go(0)}>
          {t('nav.sets')}
        </Tab>
        <Tab
          route="minifigs.index"
          href={props.catalogueUrls.minifigs}
          icon={<MinifigHeadIcon />}
          onTap={go(1)}
        >
          {t('nav.minifigs')}
        </Tab>
        {!props.user && (
          <Tab route="themes.index" icon={<LayoutGrid />} onTap={go(2)}>
            {t('nav.themes')}
          </Tab>
        )}
        <Tab route="news.current" icon={<Sparkles />} onTap={go(props.user ? 2 : 3)}>
          {t('tabs.news')}
        </Tab>
        {props.user ? (
          <>
            <Tab route="collection.index" icon={<LibraryBig />} onTap={go(3)}>
              {t('tabs.collection')}
            </Tab>
            <li>
              <AccountTab username={props.user.username} />
            </li>
          </>
        ) : (
          <li onClickCapture={go(4)}>
            <Link route="session.create" className="tab-bar__link">
              <span className="tab-bar__icon" aria-hidden="true">
                <LogIn />
              </span>
              <span className="visually-hidden">{t('nav.login')}</span>
            </Link>
          </li>
        )}
      </ul>
    </nav>
  )
}

function Tab({
  route,
  href,
  icon,
  onTap,
  children,
}: {
  route: NavRoute
  href?: string
  icon: ReactNode
  onTap: () => void
  children: ReactNode
}) {
  return (
    <li onClickCapture={onTap}>
      <NavLink route={route} href={href} className="tab-bar__link">
        <span className="tab-bar__icon" aria-hidden="true">
          {icon}
        </span>
        <span className="visually-hidden">{children}</span>
      </NavLink>
    </li>
  )
}

/** The account tab opens the member's menu above the bar; it is also active on their pages. */
function AccountTab({ username }: { username: string }) {
  const { t } = useI18n()
  const { url } = usePage()
  const menu = useDismissableDetails()
  const path = url.split('?')[0]
  const own = ['dashboard', 'year.current', 'wishlist.index', 'account.show'] as const
  const active = own.some((route) => {
    const base = urlFor(route)
    return path === base || path.startsWith(`${base}/`)
  })

  return (
    <details className="dropdown tab-bar__account" ref={menu}>
      <summary className={`tab-bar__link ${active ? 'tab-bar__link--active' : ''}`.trim()}>
        <span className="tab-bar__icon account-menu__avatar" aria-hidden="true">
          {username.charAt(0).toUpperCase()}
        </span>
        <span className="visually-hidden">
          {t('tabs.account')} – {t('nav.accountMenu')}
        </span>
      </summary>
      <div className="dropdown__panel tab-bar__panel">
        <AccountLinks collection={false}>
          <li className="dropdown__separator">
            <Link route="themes.index" className="dropdown__item">
              <LayoutGrid size={18} aria-hidden="true" />
              {t('nav.themes')}
            </Link>
          </li>
        </AccountLinks>
      </div>
    </details>
  )
}
