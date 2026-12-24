import { usePage } from '@inertiajs/react'
import { BellRing, Lock } from 'lucide-react'
import { ActionForm } from '~/components/collection_buttons'
import { useI18n } from '~/i18n'

/**
 * "Notify me at release" for an announced set: puts it in the wishlist and turns the wishlist
 * emails on (the email leaves the night the set comes out). A toggle (aria-pressed, same
 * label): pressed when both are already done; pressing it again takes the set out of the
 * wishlist. Nothing for a set already owned.
 * Visitors get a link to the login page, which brings them back here.
 */
export default function ReleaseAlert({
  setId,
  name,
  reload = 'ids',
}: {
  setId: number
  name: string
  reload?: 'ids' | 'page'
}) {
  const { props, url } = usePage()
  const { t } = useI18n()
  const ids = props.collectionIds

  if (!ids || !props.user) {
    return (
      <a
        href={`/connexion?retour=${encodeURIComponent(url)}`}
        className="release-alert"
        title={t('collection.loginToUse')}
      >
        <BellRing size={16} aria-hidden="true" />
        {t('releaseAlert.button')}
        <span className="visually-hidden"> ({t('collection.loginRequired')})</span>
        <Lock size={12} aria-hidden="true" className="release-alert__lock" />
      </a>
    )
  }
  if (ids.ownedSets.includes(setId)) return null

  const on = ids.wantedSets.includes(setId) && props.user.wishlistAlerts
  return (
    <ActionForm
      action={on ? `/collection/sets/${setId}/wanted` : `/collection/sets/${setId}/prevenir`}
      fields={on ? { action: 'remove' } : {}}
      reload={reload}
    >
      {(busy) => (
        <button type="submit" className="release-alert" aria-pressed={on} disabled={busy}>
          <BellRing size={16} aria-hidden="true" fill={on ? 'currentColor' : 'none'} />
          {t('releaseAlert.button')}
          <span className="visually-hidden"> – {name}</span>
        </button>
      )}
    </ActionForm>
  )
}
