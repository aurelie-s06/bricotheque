import { usePage } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import { ChevronDown } from 'lucide-react'
import { useI18n } from '~/i18n'
import { useDismissableDetails } from '~/components/header/use_dismiss'
import AccountLinks from '~/components/header/account_links'

/**
 * Large screens. Visitors: one "Log in" button (signing up is offered on the login page).
 * Members: a badge with their initial that opens the account menu.
 */
export default function AccountMenu() {
  const { props } = usePage()
  const { t } = useI18n()
  const menu = useDismissableDetails()

  if (!props.user) {
    return (
      <Link route="session.create" className="btn btn--sm header-login">
        {t('nav.login')}
      </Link>
    )
  }

  const username = props.user.username
  return (
    <details className="dropdown account-menu" ref={menu}>
      <summary className="account-menu__toggle">
        <span className="account-menu__avatar" aria-hidden="true">
          {username.charAt(0).toUpperCase()}
        </span>
        <span className="account-menu__name">{username}</span>
        <span className="visually-hidden">{t('nav.accountMenu')}</span>
        <ChevronDown size={16} aria-hidden="true" className="dropdown__chevron" />
      </summary>
      <div className="dropdown__panel">
        <AccountLinks />
      </div>
    </details>
  )
}
