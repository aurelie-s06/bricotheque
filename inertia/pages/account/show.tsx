import { useState, type ReactNode } from 'react'
import { usePage } from '@inertiajs/react'
import { ChevronDown } from 'lucide-react'
import { Form } from '@adonisjs/inertia/react'
import AppLayout from '~/layouts/app'
import Seo from '~/components/seo'
import FormField from '~/components/form_field'
import FormAlert from '~/components/form_alert'
import RequiredNotice from '~/components/required_notice'
import SharePanel from '~/components/share_panel'
import Breadcrumb from '~/components/breadcrumb'
import { type InertiaProps } from '~/types'
import { useI18n } from '~/i18n'

type Props = InertiaProps<{
  account: {
    username: string
    email: string
    createdAt: string
    autoAddMinifigs: boolean
    wishlistAlerts: boolean
  }
  missingMinifigs: number
  shareUrl: string | null
}>

/** Once saved, the line closes */
function closeRow(id: string) {
  const row = document.getElementById(`${id}-row`)
  if (row instanceof HTMLDetailsElement) row.open = false
}

/**
 * One line of the page: name, current value and "Edit". Its form opens under
 * it (without JavaScript too), stays open on errors and closes once saved.
 */
function Row({
  id,
  title,
  value,
  open = false,
  danger = false,
  children,
}: {
  id: string
  title: string
  value?: ReactNode
  /** Errors of its form: shown at once */
  open?: boolean
  danger?: boolean
  children: ReactNode
}) {
  const { t } = useI18n()
  // Errors sent with a whole page (no JavaScript); afterwards the member decides
  const [openAtFirst] = useState(open)
  return (
    <details
      id={`${id}-row`}
      open={openAtFirst}
      className={`account-row${danger ? ' account-row--danger' : ''}`}
    >
      <summary>
        <h2 id={`${id}-title`}>{title}</h2>
        {value && <span className="account-row__value">{value}</span>}
        <span className="account-row__edit">
          {danger ? t('account.deleteOpen') : t('account.edit')}
          <ChevronDown size={18} aria-hidden="true" />
        </span>
      </summary>
      <div className="account-row__body">{children}</div>
    </details>
  )
}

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
 * Account page: the member as a brick, then one line per setting. Each form
 * opens on demand; the account deletion comes last and is confirmed.
 */
export default function AccountShow({ account, missingMinifigs, shareUrl }: Props) {
  const { t, tc, tn, dateNode } = useI18n()
  const preferences = [
    account.autoAddMinifigs ? t('account.prefMinifigs') : null,
    account.wishlistAlerts ? t('account.prefAlerts') : null,
  ].filter(Boolean)
  const failed: Record<string, unknown> = usePage().props.errors ?? {}

  return (
    <>
      <Seo title={t('account.title')} />
      <Breadcrumb
        items={[{ name: t('breadcrumb.home'), url: '/' }, { name: t('account.title') }]}
      />

      <div className="page-header">
        <h1>{t('account.title')}</h1>
      </div>

      <div className="account-layout">
        {/* The member, as a brick */}
        <div className="brick brick--yellow account-profile">
          <span className="account-profile__avatar" aria-hidden="true">
            {account.username.charAt(0).toUpperCase()}
          </span>
          <p className="account-profile__name">{account.username}</p>
          <p>{tn('account.memberSince', { date: dateNode(account.createdAt) })}</p>
        </div>

        <div className="account-rows">
          <Row
            id="username"
            title={t('account.usernameTitle')}
            value={account.username}
            open={'username' in failed}
          >
            <>
              <Form
                route="account.update_username"
                className="account-form"
                onSuccess={() => closeRow('username')}
              >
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
          </Row>

          <Row
            id="email"
            title={t('account.emailTitle')}
            value={account.email}
            open={'email' in failed || 'currentPassword' in failed}
          >
            <>
              <p className="text-muted">{t('account.emailLead')}</p>
              <Form
                route="account.update_email"
                className="account-form"
                onSuccess={() => closeRow('email')}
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
          </Row>

          <Row
            id="password"
            title={t('account.passwordTitle')}
            value={
              <>
                <span aria-hidden="true">••••••••••</span>
                <span className="visually-hidden">{t('account.passwordHidden')}</span>
              </>
            }
            open={
              'password' in failed ||
              'passwordConfirmation' in failed ||
              'currentPassword' in failed
            }
          >
            <>
              <Form
                route="account.update_password"
                className="account-form"
                onSuccess={() => closeRow('password')}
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
          </Row>

          <Row
            id="preferences"
            title={t('account.preferencesTitle')}
            value={preferences.length ? preferences.join(' · ') : t('account.prefNone')}
          >
            <Form
              route="account.update_preferences"
              className="account-form"
              onSuccess={() => closeRow('preferences')}
            >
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
                  <SaveButton processing={processing} label={t('account.savePreferences')} />
                </>
              )}
            </Form>
            {missingMinifigs > 0 && (
              <div className="account-row__extra">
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
          </Row>

          <Row
            id="share"
            title={t('wishlist.shareTitle')}
            value={shareUrl ? t('account.shareOn') : t('account.shareOff')}
          >
            <SharePanel shareUrl={shareUrl} bare />
          </Row>

          <Row
            id="delete"
            title={t('account.deleteTitle')}
            danger
            open={'deletePassword' in failed || 'understand' in failed}
          >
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
          </Row>
        </div>
      </div>
    </>
  )
}

AccountShow.layout = [AppLayout]
