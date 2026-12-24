import { usePage } from '@inertiajs/react'
import { Form, Link } from '@adonisjs/inertia/react'
import { type ReactNode } from 'react'
import {
  CalendarHeart,
  ChartBar,
  Heart,
  LibraryBig,
  LogOut,
  Settings,
  UserRound,
} from 'lucide-react'
import { useI18n } from '~/i18n'

/**
 * The member's links (dashboard, collection, account…) and the log out button, shared by the
 * account menu of large screens and the "Account" tab of small screens.
 */
export default function AccountLinks({
  collection = true,
  children,
}: {
  /** The tab bar already has its own "Collection" tab */
  collection?: boolean
  /** Extra items placed before "Log out" */
  children?: ReactNode
}) {
  const { props } = usePage()
  const { t } = useI18n()
  if (!props.user) return null

  return (
    <ul className="dropdown__list">
      <li>
        <Link route="dashboard" className="dropdown__item">
          <ChartBar size={18} aria-hidden="true" />
          {t('nav.dashboard')}
        </Link>
      </li>
      <li>
        <Link route="year.current" className="dropdown__item">
          <CalendarHeart size={18} aria-hidden="true" />
          {t('nav.year')}
        </Link>
      </li>
      {collection && (
        <li>
          <Link route="collection.index" className="dropdown__item">
            <LibraryBig size={18} aria-hidden="true" />
            {t('nav.collection')}
          </Link>
        </li>
      )}
      <li>
        <Link route="wishlist.index" className="dropdown__item">
          <Heart size={18} aria-hidden="true" />
          {t('nav.wishlist')}
        </Link>
      </li>
      <li>
        <Link route="account.show" className="dropdown__item">
          <UserRound size={18} aria-hidden="true" />
          {t('nav.account')}
        </Link>
      </li>
      {props.user.isAdmin && (
        <li>
          <Link route="admin.dashboard" className="dropdown__item">
            <Settings size={18} aria-hidden="true" />
            {t('admin.title')}
          </Link>
        </li>
      )}
      {children}
      <li className="dropdown__separator">
        <Form route="session.destroy">
          <button type="submit" className="dropdown__item">
            <LogOut size={18} aria-hidden="true" />
            {t('nav.logout')}
          </button>
        </Form>
      </li>
    </ul>
  )
}
