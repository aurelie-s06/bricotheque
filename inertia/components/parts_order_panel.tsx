import { Download } from 'lucide-react'
import { Form, Link } from '@adonisjs/inertia/react'
import ExternalLink from '~/components/external_link'
import { useI18n } from '~/i18n'

export type PartsOrder = {
  parts: number
  lines: number
  skipped: number
  total: number
  priced: number
  unavailable: number
  pending: number
  oldest: string | null
  priceAvailable: boolean
}

const BRICKLINK_UPLOAD = 'https://www.bricklink.com/v2/wanted/upload.page'

/**
 * Account › Parts to order: the missing parts of the whole collection,
 * their estimated price on BrickLink and the steps to order them there.
 */
export default function PartsOrderPanel({ order }: { order: PartsOrder }) {
  const { t, tc, tn, formatPrice, dateNode } = useI18n()

  if (order.parts === 0) {
    return (
      <div className="account-panel__extra">
        <p className="text-muted">{t('partsOrder.none')}</p>
        <Link href="/ma-collection" className="btn btn--secondary">
          {t('partsOrder.toCollection')}
        </Link>
      </div>
    )
  }

  return (
    <div className="parts-order">
      <div className="parts-order__price">
        <p className="parts-order__count">{tc('missingParts.summary', order.parts)}</p>
        {order.priceAvailable && order.priced > 0 && (
          <>
            <p className="parts-order__total">
              {t('partsOrder.about')} <strong>{formatPrice(order.total, 'EUR')}</strong>
            </p>
            <p className="text-muted">
              {t('partsOrder.priceHint')}
              {order.oldest && <> {tn('partsOrder.since', { date: dateNode(order.oldest) })}</>}
            </p>
          </>
        )}
        {order.priceAvailable && order.pending > 0 && (
          <>
            <p className="text-muted">{tc('partsOrder.pending', order.pending)}</p>
            <Form route="account.refresh_parts_price">
              {({ processing }) => (
                <button type="submit" className="btn btn--secondary" disabled={processing}>
                  {processing ? t('partsOrder.computing') : t('partsOrder.compute')}
                </button>
              )}
            </Form>
          </>
        )}
        {order.priceAvailable && order.unavailable > 0 && (
          <p className="text-muted">{tc('partsOrder.unavailable', order.unavailable)}</p>
        )}
        {!order.priceAvailable && <p className="text-muted">{t('partsOrder.noPrice')}</p>}
        {order.skipped > 0 && (
          <p className="text-muted">{tc('missingParts.skipped', order.skipped)}</p>
        )}
      </div>

      <h3 className="parts-order__title">{t('partsOrder.howTitle')}</h3>
      <ol className="parts-order__steps">
        <li>
          <p>{t('partsOrder.step1')}</p>
          <a className="btn" href="/ma-collection/pieces-manquantes/bricklink" download>
            <Download size={18} aria-hidden="true" /> {t('partsOrder.download')}
          </a>
        </li>
        <li>
          <p>{t('parts.howTo')}</p>
          <ExternalLink href={BRICKLINK_UPLOAD} lang="en">
            {t('parts.howToLink')}
          </ExternalLink>
        </li>
        <li>
          <p>{t('partsOrder.step3')}</p>
        </li>
      </ol>

      <p>
        <Link href="/ma-collection/pieces-manquantes">{t('partsOrder.detail')}</Link>
      </p>
    </div>
  )
}
