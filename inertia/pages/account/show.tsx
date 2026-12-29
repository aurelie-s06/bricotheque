import { usePage } from '@inertiajs/react'
import {
  Download,
  KeyRound,
  Mail,
  Pencil,
  Share2,
  ShoppingCart,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react'
import { Form, Link } from '@adonisjs/inertia/react'
import AppLayout from '~/layouts/app'
import Seo from '~/components/seo'
import FormField from '~/components/form_field'
import FormAlert from '~/components/form_alert'
import RequiredNotice from '~/components/required_notice'
import SharePanel from '~/components/share_panel'
import Breadcrumb from '~/components/breadcrumb'
import { type InertiaProps } from '~/types'
import { useI18n } from '~/i18n'
import { InstallPanel } from '~/components/install_app'
import PartsOrderPanel, { type PartsOrder } from '~/components/parts_order_panel'

type Props = InertiaProps<{
  account: {
    username: string
    email: string
    createdAt: string
    autoAddMinifigs: boolean
    wishlistAlerts: boolean
    newSetsAlerts: boolean
  }
  missingMinifigs: number
  partsOrder: PartsOrder
  shareUrl: string | null
}>

/** Submit button, under the fields it saves */
function SaveButton({
  processing,
  label,
  danger = false,
}: {
  processing: boolean
  label: string
  danger?: boolean
}) {
  const { t } = useI18n()
  return (
    <div className="form-actions">
      <button type="submit" className={`btn${danger ? ' btn--danger' : ''}`} disabled={processing}>
        {processing ? t('form.saving') : label}
      </button>
    </div>
  )
}

/**
 * Account page: the member's card, then one round button per setting. Its
 * form opens below, one at a time; the deletion is confirmed.
 */
export default function AccountShow({ account, missingMinifigs, partsOrder, shareUrl }: Props) {
  const { t, tc, tn, dateNode } = useI18n()
  const { url } = usePage()
  const settings = [
    { key: 'pseudo', label: t('account.usernameTitle'), icon: Pencil },
    { key: 'email', label: t('account.emailShort'), icon: Mail },
    { key: 'mot-de-passe', label: t('account.passwordTitle'), icon: KeyRound },
    { key: 'preferences', label: t('account.preferencesTitle'), icon: SlidersHorizontal },
    {
      key: 'pieces',
      label: t('partsOrder.setting'),
      icon: ShoppingCart,
      title: t('partsOrder.title'),
    },
    {
      key: 'partage',
      label: t('account.shareShort'),
      icon: Share2,
      title: t('wishlist.shareTitle'),
    },
    {
      key: 'application',
      label: t('install.setting'),
      icon: Download,
      title: t('install.title'),
    },
    {
      key: 'suppression',
      label: t('account.deleteOpen'),
      icon: Trash2,
      title: t('account.deleteTitle'),
    },
  ].map((setting) => ({ ...setting, title: setting.title ?? setting.label }))
  // In the address: works without JavaScript, and the form with errors stays open
  const asked = new URLSearchParams(url.split('?')[1]).get('reglage')
  const opened = settings.find((setting) => setting.key === asked)
  const current = opened?.key

  return (
    <>
      <Seo
        noindex
        title={opened ? `${opened.title} – ${t('account.title')}` : t('account.title')}
      />
      <Breadcrumb
        items={[{ name: t('breadcrumb.home'), url: '/' }, { name: t('account.title') }]}
      />

      <div className="page-header">
        <h1>{t('account.title')}</h1>
      </div>

      {/* The member's card */}
      <div className="brick brick--yellow member-card">
        <span className="member-card__avatar" aria-hidden="true">
          {account.username.charAt(0).toUpperCase()}
        </span>
        <div className="member-card__text">
          <p className="member-card__name">{account.username}</p>
          <p>{account.email}</p>
          <p>{tn('account.memberSince', { date: dateNode(account.createdAt) })}</p>
        </div>
      </div>

      <nav aria-label={t('account.settings')}>
        <ul className="account-settings">
          {settings.map(({ key, label, icon: Icon }) => (
            <li key={key}>
              <Link
                href={key === current ? '/mon-compte' : `/mon-compte?reglage=${key}`}
                className={`account-settings__link${key === 'suppression' ? ' account-settings__link--danger' : ''}`}
                aria-current={key === current ? 'true' : undefined}
                preserveScroll
              >
                <span className="account-settings__icon">
                  <Icon size={26} aria-hidden="true" />
                </span>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {opened && (
        <section className="account-panel" key={opened.key} aria-labelledby="setting-title">
          <h2 id="setting-title">{opened.title}</h2>
          {current === 'application' && <InstallPanel />}
          {current === 'pieces' && <PartsOrderPanel order={partsOrder} />}
          {current === 'pseudo' && (
            <>
              <Form route="account.update_username" className="account-form">
                {({ errors, processing }) => (
                  <>
                    <FormAlert errors={errors} />
                    <RequiredNotice />
                    <FormField
                      name="username"
                      label={t('auth.username')}
                      hint={t('auth.usernameHint')}
                      autoComplete="username"
                      defaultValue={account.username}
                      minLength={3}
                      maxLength={30}
                      required
                      error={errors.username}
                    />
                    <SaveButton processing={processing} label={t('account.saveUsername')} />
                  </>
                )}
              </Form>
            </>
          )}
          {current === 'email' && (
            <>
              <p className="text-muted">{t('account.emailLead')}</p>
              <Form
                route="account.update_email"
                className="account-form"
                resetOnSuccess={['currentPassword']}
                resetOnError={['currentPassword']}
              >
                {({ errors, processing }) => (
                  <>
                    <FormAlert errors={errors} />
                    <RequiredNotice />
                    <FormField
                      name="email"
                      type="email"
                      label={t('auth.email')}
                      hint={t('auth.emailHint')}
                      autoComplete="email"
                      defaultValue={account.email}
                      required
                      error={errors.email}
                    />
                    <FormField
                      name="currentPassword"
                      id="email-currentPassword"
                      type="password"
                      label={t('account.currentPassword')}
                      autoComplete="current-password"
                      required
                      error={errors.currentPassword}
                    />
                    <SaveButton processing={processing} label={t('account.saveEmail')} />
                  </>
                )}
              </Form>
            </>
          )}
          {current === 'mot-de-passe' && (
            <>
              <Form
                route="account.update_password"
                className="account-form"
                resetOnSuccess
                resetOnError
              >
                {({ errors, processing }) => (
                  <>
                    <FormAlert errors={errors} />
                    <RequiredNotice />
                    <FormField
                      name="currentPassword"
                      type="password"
                      label={t('account.currentPassword')}
                      autoComplete="current-password"
                      required
                      error={errors.currentPassword}
                    />
                    <FormField
                      name="password"
                      type="password"
                      label={t('auth.newPassword')}
                      hint={t('auth.passwordHint')}
                      autoComplete="new-password"
                      strengthMeter
                      minLength={10}
                      required
                      error={errors.password}
                    />
                    <FormField
                      name="passwordConfirmation"
                      type="password"
                      label={t('auth.newPasswordConfirmation')}
                      autoComplete="new-password"
                      required
                      error={errors.passwordConfirmation}
                    />
                    <SaveButton processing={processing} label={t('account.savePassword')} />
                  </>
                )}
              </Form>
            </>
          )}
          {current === 'preferences' && (
            <>
              <Form route="account.update_preferences" className="account-form">
                {({ processing }) => (
                  <>
                    <div className="field field--checkbox">
                      <input
                        type="checkbox"
                        id="autoAddMinifigs"
                        name="autoAddMinifigs"
                        value="true"
                        defaultChecked={account.autoAddMinifigs}
                      />
                      <label htmlFor="autoAddMinifigs">{t('account.autoAddMinifigs')}</label>
                    </div>
                    <div className="field field--checkbox">
                      <input
                        type="checkbox"
                        id="wishlistAlerts"
                        name="wishlistAlerts"
                        value="true"
                        defaultChecked={account.wishlistAlerts}
                        aria-describedby="wishlistAlerts-hint"
                      />
                      <label htmlFor="wishlistAlerts">{t('account.wishlistAlerts')}</label>
                    </div>
                    <p className="field__hint" id="wishlistAlerts-hint">
                      {t('account.wishlistAlertsHint')}
                    </p>
                    <div className="field field--checkbox">
                      <input
                        type="checkbox"
                        id="newSetsAlerts"
                        name="newSetsAlerts"
                        value="true"
                        defaultChecked={account.newSetsAlerts}
                        aria-describedby="newSetsAlerts-hint"
                      />
                      <label htmlFor="newSetsAlerts">{t('account.newSetsAlerts')}</label>
                    </div>
                    <p className="field__hint" id="newSetsAlerts-hint">
                      {t('account.newSetsAlertsHint')}
                    </p>
                    <SaveButton processing={processing} label={t('account.savePreferences')} />
                  </>
                )}
              </Form>
              {missingMinifigs > 0 && (
                <div className="account-panel__extra">
                  <p className="text-muted">{tc('account.missingMinifigs', missingMinifigs)}</p>
                  <Form route="account.add_owned_minifigs">
                    {({ processing }) => (
                      <button type="submit" className="btn btn--secondary" disabled={processing}>
                        {t('account.addOwnedMinifigs')}
                      </button>
                    )}
                  </Form>
                </div>
              )}
            </>
          )}
          {current === 'partage' && (
            <>
              <SharePanel shareUrl={shareUrl} bare />
            </>
          )}
          {current === 'suppression' && (
            <>
              <p className="text-muted">{t('account.deleteWarning')}</p>
              <Form route="account.destroy" className="account-form" resetOnError={['password']}>
                {({ errors, processing }) => (
                  <>
                    <FormAlert errors={errors} />
                    <RequiredNotice />
                    <div className="field field--checkbox">
                      <input type="checkbox" id="delete-understand" name="understand" required />
                      <label htmlFor="delete-understand">
                        {t('account.deleteUnderstand')}
                        <span aria-hidden="true"> *</span>
                      </label>
                    </div>
                    <FormField
                      name="password"
                      id="delete-password"
                      type="password"
                      label={t('account.deletePassword')}
                      autoComplete="current-password"
                      required
                      error={
                        errors.password ??
                        // set by the server when the password does not match
                        (errors as Record<string, string | undefined>).deletePassword
                      }
                    />
                    <SaveButton processing={processing} label={t('account.deleteButton')} danger />
                  </>
                )}
              </Form>
            </>
          )}
        </section>
      )}
    </>
  )
}

AccountShow.layout = [AppLayout]
