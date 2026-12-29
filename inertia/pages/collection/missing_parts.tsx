import { Form, Link } from '@adonisjs/inertia/react'
import { Check, Download } from 'lucide-react'
import { type Data } from '@generated/data'
import AppLayout from '~/layouts/app'
import Seo from '~/components/seo'
import Breadcrumb from '~/components/breadcrumb'
import SetImage from '~/components/set_image'
import ExternalLink from '~/components/external_link'
import { type InertiaProps } from '~/types'
import { useI18n } from '~/i18n'
import { displaySetNum } from '~/lib/set_number'

type Props = InertiaProps<{
  sets: Data.BrickSet[]
  missing: Record<string, number>
  total: number
  lines: number
  skipped: number
  parts: {
    partNum: string
    colorId: number
    name: string
    colorName: string
    colorRgb: string | null
    isTrans: boolean
    imgUrl: string | null
    quantity: number
    buyUrl: string
  }[]
}>

const BRICKLINK_UPLOAD = 'https://www.bricklink.com/v2/wanted/upload.page'

/** Missing parts of every set of the collection, exported in one list */
export default function MissingParts({ sets, missing, total, lines, skipped, parts }: Props) {
  const { t, tc, itemName, formatNumber } = useI18n()

  return (
    <>
      <Seo noindex title={t('missingParts.title')} description={t('missingParts.lead')} />
      <Breadcrumb
        items={[
          { name: t('breadcrumb.home'), url: '/' },
          { name: t('dashboard.title'), url: '/tableau-de-bord' },
          { name: t('missingParts.title') },
        ]}
      />
      <div className="page-header">
        <h1>{t('missingParts.title')}</h1>
        <p className="text-muted">{t('missingParts.lead')}</p>
      </div>

      {sets.length > 0 ? (
        <>
          <div className="missing-parts__summary">
            <p>
              <strong>{tc('missingParts.summary', total)}</strong> {tc('missingParts.lines', lines)}
            </p>
            {skipped > 0 && <p className="text-muted">{tc('missingParts.skipped', skipped)}</p>}
            <p>
              <a className="btn" href="/ma-collection/pieces-manquantes/bricklink" download>
                <Download size={18} aria-hidden="true" /> {t('missingParts.exportAll')}
              </a>
            </p>
            <p className="text-muted">
              {t('parts.howTo')}{' '}
              <ExternalLink href={BRICKLINK_UPLOAD} lang="en">
                {t('parts.howToLink')}
              </ExternalLink>
            </p>
          </div>

          <ul className="missing-parts__list">
            {sets.map((set) => {
              const name = `${displaySetNum(set.setNum)} ${itemName(set)}`
              return (
                <li key={set.id} className="missing-parts__item">
                  <SetImage src={set.imgUrl} alt="" className="missing-parts__image" thumb />
                  <div>
                    <h2 className="missing-parts__name">
                      <Link href={set.url}>{name}</Link>
                    </h2>
                    <p className="text-muted">{tc('missingParts.set', missing[set.id] ?? 0)}</p>
                  </div>
                  <Link
                    href={`${set.url}/pieces`}
                    className="btn btn--secondary btn--sm"
                    aria-label={t('missingParts.editLabel', { name })}
                  >
                    {t('missingParts.edit')}
                  </Link>
                </li>
              )
            })}
          </ul>

          <h2 className="missing-parts__heading">{t('missingParts.partsTitle')}</h2>
          <p className="text-muted">{t('missingParts.partsLead')}</p>
          <ul className="missing-parts__parts">
            {parts.map((part) => {
              const color = part.isTrans
                ? `${part.colorName} (${t('parts.trans')})`
                : part.colorName
              return (
                <li key={`${part.partNum}|${part.colorId}`} className="missing-part">
                  {part.imgUrl ? (
                    <img
                      className="missing-part__image"
                      src={part.imgUrl}
                      alt=""
                      width={56}
                      height={56}
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <span className="missing-part__image" />
                  )}
                  <div className="missing-part__body">
                    <p className="missing-part__name" lang="en">
                      <strong>{formatNumber(part.quantity)} ×</strong> {part.name}
                    </p>
                    <p className="missing-part__color text-muted">
                      <span
                        className="part-card__swatch"
                        style={part.colorRgb ? { backgroundColor: `#${part.colorRgb}` } : undefined}
                        aria-hidden="true"
                      />
                      <span lang="en">{color}</span> ·{' '}
                      {t('parts.number', { partNum: part.partNum })}
                    </p>
                  </div>
                  <div className="missing-part__actions">
                    <ExternalLink href={part.buyUrl} lang="en">
                      {t('parts.buy')}
                      <span className="visually-hidden">
                        {' '}
                        {t('parts.buyFor', { name: part.name, color: part.colorName })}
                      </span>
                    </ExternalLink>
                    <Form route="collection.missing_part_found" options={{ preserveScroll: true }}>
                      {({ processing }) => (
                        <>
                          <input type="hidden" name="partNum" value={part.partNum} />
                          <input type="hidden" name="colorId" value={part.colorId} />
                          <button
                            type="submit"
                            className="btn btn--secondary btn--sm"
                            disabled={processing}
                          >
                            <Check size={16} aria-hidden="true" /> {t('missingParts.found')}
                            <span className="visually-hidden">
                              {' '}
                              {t('parts.buyFor', { name: part.name, color: part.colorName })}
                            </span>
                          </button>
                        </>
                      )}
                    </Form>
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      ) : (
        <p className="empty-state">{t('missingParts.none')}</p>
      )}
    </>
  )
}

MissingParts.layout = [AppLayout]
