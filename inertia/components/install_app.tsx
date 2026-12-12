import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { usePage } from '@inertiajs/react'
import { Download, X } from 'lucide-react'
import { useI18n } from '~/i18n'
import { notify } from '~/lib/notify'
import {
  installApp,
  installMethod,
  installSnoozed,
  onInstallHelp,
  snoozeInstall,
  subscribeInstall,
  type InstallMethod,
} from '~/lib/install_app'

/** How this browser installs the site ("none" on the server) */
const useInstallMethod = () =>
  useSyncExternalStore<InstallMethod>(subscribeInstall, installMethod, () => 'none')

/** Can the application be installed from here, now? */
const canInstall = (method: InstallMethod) => method !== 'none' && method !== 'installed'

/**
 * Proposal shown at the first visit, at the bottom of the window. It never
 * blocks the page. "Later" hides it for a month; the link of the footer and
 * of the account menu stays.
 */
export function InstallBanner() {
  const { t } = useI18n()
  const { props } = usePage()
  const method = useInstallMethod()
  const snoozed = useSyncExternalStore(subscribeInstall, installSnoozed, () => true)
  // One question at a time: the ones about the collection come first
  const otherQuestion = Boolean(props.minifigPrompt || props.wishlistAlertsPrompt)
  const visible = canInstall(method) && method !== 'menu' && !snoozed && !otherQuestion

  function later() {
    snoozeInstall()
    notify(t('install.laterDone'), 'info')
    // The button disappears: the keyboard goes on from the content
    document.getElementById('contenu')?.focus({ preventScroll: true })
  }

  return (
    <>
      {visible && (
        <section className="brick brick--yellow install-banner" aria-labelledby="install-title">
          <img src="/icon-192.png?v=2" alt="" width={48} height={48} />
          <div>
            <h2 id="install-title" className="install-banner__title">
              {t('install.title')}
            </h2>
            <p>{t('install.text')}</p>
          </div>
          <div className="install-banner__actions">
            <button type="button" className="btn btn--secondary" onClick={installApp}>
              {t('install.yes')}
            </button>
            <button type="button" className="btn btn--ghost" onClick={later}>
              {t('install.later')}
            </button>
          </div>
        </section>
      )}
      <InstallHelp method={method} />
    </>
  )
}

/** Window with the steps, for the browsers that do not install by themselves */
function InstallHelp({ method }: { method: InstallMethod }) {
  const { t } = useI18n()
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(
    () =>
      onInstallHelp(() => {
        if (dialog.current && !dialog.current.open) dialog.current.showModal()
      }),
    []
  )
  const steps =
    method === 'ios'
      ? [t('install.ios1'), t('install.ios2'), t('install.ios3')]
      : method === 'mac'
        ? [t('install.mac1'), t('install.mac2')]
        : [t('install.menu1'), t('install.menu2')]

  return (
    <dialog
      ref={dialog}
      className="modal"
      aria-labelledby="install-help-title"
      // Read once: no need to propose it again at the next page
      onClose={snoozeInstall}
    >
      <div className="modal__header">
        <h2 id="install-help-title" className="modal__title">
          {t('install.title')}
        </h2>
        <button
          type="button"
          className="modal__close"
          onClick={() => dialog.current?.close()}
          title={t('install.close')}
        >
          <X size={20} aria-hidden="true" />
          <span className="visually-hidden">{t('install.close')}</span>
        </button>
      </div>
      <ol className="install-steps">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </dialog>
  )
}

/**
 * Permanent "Install the app" button (footer, account menu). Nothing when
 * the browser cannot install or when the app is already installed.
 */
export function InstallButton({
  className,
  wrap = (button) => button,
}: {
  className: string
  /** Element around the button, e.g. the <li> of a list */
  wrap?: (button: ReactNode) => ReactNode
}) {
  const { t } = useI18n()
  const method = useInstallMethod()
  if (!canInstall(method)) return null
  return wrap(
    <button type="button" className={className} onClick={installApp}>
      <Download size={18} aria-hidden="true" />
      {t('install.open')}
    </button>
  )
}

/** "Application" setting of the account page: always says where things are */
export function InstallPanel() {
  const { t } = useI18n()
  const method = useInstallMethod()
  if (method === 'installed') return <p>{t('install.already')}</p>
  if (method === 'none') return <p>{t('install.unavailable')}</p>
  return (
    <>
      <p>{t('install.text')}</p>
      <div className="form-actions">
        <button type="button" className="btn" onClick={installApp}>
          <Download size={18} aria-hidden="true" /> {t('install.open')}
        </button>
      </div>
    </>
  )
}
