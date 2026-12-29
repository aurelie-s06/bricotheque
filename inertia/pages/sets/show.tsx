import { Link } from '@adonisjs/inertia/react'
import { Puzzle } from 'lucide-react'
import { type Data } from '@generated/data'
import AppLayout from '~/layouts/app'
import Seo from '~/components/seo'
import SetImage from '~/components/set_image'
import SetGallery, { type GalleryImage } from '~/components/set_gallery'
import StatusBadge from '~/components/status_badge'
import Breadcrumb from '~/components/breadcrumb'
import CollectionButtons from '~/components/collection_buttons'
import ReleaseAlert from '~/components/release_alert'
import { SetCollectionPanel, type SetEntry } from '~/components/collection_details'
import { usePage } from '@inertiajs/react'
import DescriptionText from '~/components/description_text'
import ExternalLink from '~/components/external_link'
import { type InertiaProps } from '~/types'
import { useI18n } from '~/i18n'
import { displaySetNum } from '~/lib/set_number'

type SetDetail = Data.BrickSet.Variants['forDetail']
type Props = InertiaProps<{
  set: SetDetail
  themeChain: { name: string; url: string }[]
  gallery: GalleryImage[]
  ownedEntry: SetEntry | null
  fallbackDescription: string | null
}>

function EstimatedValue({ set }: { set: SetDetail }) {
  const { t, formatPrice, formatDate } = useI18n()
  const currency = set.estimatedValueCurrency ?? 'EUR'
  const newValue = formatPrice(set.estimatedValueNew, currency)
  const usedValue = formatPrice(set.estimatedValueUsed, currency)
  if (!newValue && !usedValue) {
    return null
  }
  const parts = [
    newValue ? t('set.estimateNew', { price: newValue }) : null,
    usedValue ? t('set.estimateUsed', { price: usedValue }) : null,
  ].filter(Boolean)
  return (
    <div>
      <dt>{t('set.estimatedValue')}</dt>
      <dd>
        {parts.join(' / ')}
        <span className="text-muted">
          {t('set.estimateSource')}
          {set.estimatedValueUpdatedAt &&
            t('set.estimateUpdated', { date: formatDate(set.estimatedValueUpdatedAt)! })}
        </span>
      </dd>
    </div>
  )
}

function Availability({ set }: { set: SetDetail }) {
  const { t, tn, dateNode } = useI18n()
  const from = dateNode(set.dateFirstAvailable)
  const to = dateNode(set.dateLastAvailable)
  if (!from && !to) {
    return null
  }
  return (
    <div>
      <dt>{t('set.availability')}</dt>
      <dd>
        {from && to
          ? tn('set.availableFromTo', { from, to })
          : from
            ? // Not out yet: "à partir du 1 janvier 2027", not "depuis"
              tn(
                set.availabilityStatus === 'upcoming'
                  ? 'set.availableFromFuture'
                  : 'set.availableFrom',
                { from }
              )
            : tn('set.availableUntil', { to })}
      </dd>
    </div>
  )
}

/**
 * French visitors read the machine translation (with the original one
 * click away); English visitors read the original.
 */
function Description({ set, fallback }: { set: SetDetail; fallback: string | null }) {
  const { t, locale } = useI18n()

  if (!set.description?.trim()) {
    return <p>{fallback}</p>
  }

  if (locale === 'fr' && set.descriptionFr?.trim()) {
    return (
      <>
        <DescriptionText text={set.descriptionFr} />
        <p className="text-muted description__source">{t('set.descriptionTranslated')}</p>
        <details className="original-text">
          <summary>{t('set.showOriginal')}</summary>
          <DescriptionText text={set.description} lang="en" />
        </details>
      </>
    )
  }

  return (
    <>
      <DescriptionText text={set.description} lang="en" />
      <p className="text-muted description__source">{t('set.descriptionOriginal')}</p>
    </>
  )
}

function metaText(set: SetDetail, locale: string, fallback: string | null) {
  const text = (locale === 'fr' && set.descriptionFr) || set.description || fallback || ''
  const flat = text.replace(/\s+/g, ' ')
  return flat.length > 155 ? `${flat.slice(0, 155)}…` : flat
}

export default function SetShow({
  set,
  themeChain,
  gallery,
  ownedEntry,
  fallbackDescription,
}: Props) {
  const { props } = usePage()
  const { t, tc, formatNumber, formatSetPrice, locale, itemName, originalName } = useI18n()
  const price = formatSetPrice(set)
  const lastTheme = themeChain.at(-1)
  const showSubtheme = set.subtheme && set.subtheme !== lastTheme?.name
  const imageAlt = t('image.set', { setNum: displaySetNum(set.setNum), name: itemName(set) })

  return (
    <>
      <Seo
        title={`${displaySetNum(set.setNum)} ${itemName(set)}`}
        image={set.imgUrl}
        description={t('set.metaDescription', {
          setNum: displaySetNum(set.setNum),
          name: itemName(set),
          text: metaText(set, locale, fallbackDescription),
        })}
      />
      <Breadcrumb
        items={[
          { name: t('breadcrumb.home'), url: '/' },
          { name: t('nav.sets'), url: props.catalogueUrls.sets },
          ...themeChain,
          { name: `${displaySetNum(set.setNum)} ${itemName(set)}` },
        ]}
      />

      <article className="set-detail set-page">
        <SetGallery setId={set.id} imgUrl={set.imgUrl} gallery={gallery} alt={imageAlt} />

        <div className="set-page__info">
          <header>
            <div className="set-page__meta">
              <p className="set-page__number">
                {t('set.number', { setNum: displaySetNum(set.setNum) })}
              </p>
              <StatusBadge status={set.availabilityStatus} />
            </div>
            <h1>{itemName(set)}</h1>
            {originalName(set) && (
              <p className="set-page__original" lang="en">
                {originalName(set)}
              </p>
            )}
          </header>

          <dl className="set-rows">
            <div>
              <dt>{t('set.pieces')}</dt>
              <dd>{formatNumber(set.numParts)}</dd>
            </div>
            <div>
              <dt>{t('set.minifigs')}</dt>
              <dd>{formatNumber(set.numMinifigs)}</dd>
            </div>
            {set.year && (
              <div>
                <dt>{t('set.year')}</dt>
                <dd>{set.year}</dd>
              </div>
            )}
            <div>
              <dt>{t('set.theme')}</dt>
              <dd>
                {themeChain.map((theme, index) => (
                  <span key={theme.url}>
                    {index > 0 && <span aria-hidden="true"> › </span>}
                    <Link href={theme.url}>{theme.name}</Link>
                  </span>
                ))}
              </dd>
            </div>
            {showSubtheme && (
              <div>
                <dt>{t('set.subtheme')}</dt>
                <dd>{set.subtheme}</dd>
              </div>
            )}
            <Availability set={set} />
            <EstimatedValue set={set} />
            {price && (
              <div className="set-rows__price">
                <dt>{t('set.originalPrice')}</dt>
                <dd>{price}</dd>
              </div>
            )}
          </dl>

          {ownedEntry?.missingParts ? (
            <p className="missing-badge missing-badge--large">
              <Puzzle size={18} aria-hidden="true" />
              {tc('missingParts.set', ownedEntry.missingParts)}
            </p>
          ) : null}
          {set.numParts > 0 && (
            <Link href={`${set.url}/pieces`} className="btn btn--secondary btn--block">
              {ownedEntry?.missingParts ? t('parts.editMissing') : t('parts.seeList')}
            </Link>
          )}

          {/* Links on the left, the two small round buttons on the right */}
          <div className="set-page__bottom">
            <ul className="link-list">
              <li>
                <ExternalLink href={set.rebrickableUrl} lang="en">
                  {t('set.onRebrickable')}
                </ExternalLink>
              </li>
              {set.kind === 'set' && (
                <li>
                  {/* Official building instructions (LEGO site, in the visitor's language) */}
                  <ExternalLink
                    href={`https://www.lego.com/service/buildinginstructions/${set.number}`}
                  >
                    {t('set.instructions')}
                  </ExternalLink>
                </li>
              )}
              {set.bricksetUrl && (
                <li>
                  <ExternalLink href={set.bricksetUrl} lang="en">
                    {t('set.onBrickset')}
                  </ExternalLink>
                </li>
              )}
            </ul>
            <div className="round-buttons">
              <CollectionButtons
                kind="sets"
                id={set.id}
                name={`${displaySetNum(set.setNum)} ${itemName(set)}`}
                reload="page"
              />
            </div>
          </div>

          {/* Announced set with a release date: an email the day it comes out */}
          {set.availabilityStatus === 'upcoming' && set.releaseDate && (
            <div className="set-page__release-alert">
              <ReleaseAlert
                setId={set.id}
                name={`${displaySetNum(set.setNum)} ${itemName(set)}`}
                reload="page"
              />
              <p className="text-muted">{t('releaseAlert.hint')}</p>
            </div>
          )}
        </div>
      </article>

      {ownedEntry && (
        <SetCollectionPanel
          setId={set.id}
          entry={ownedEntry}
          hasMinifigs={set.numMinifigs > 0}
          partsUrl={set.numParts > 0 ? `${set.url}/pieces` : undefined}
        />
      )}

      <hr className="section-divider studs studs--muted" />

      <section aria-labelledby="description-title">
        <h2 id="description-title" className="brick-title">
          {t('set.description')}
        </h2>
        <Description set={set} fallback={fallbackDescription} />
      </section>

      {set.minifigs && set.minifigs.length > 0 && (
        <section aria-labelledby="minifigs-title" className="set-minifigs">
          <h2 id="minifigs-title" className="brick-title brick-title--red">
            {t('set.minifigsTitle', { count: formatNumber(set.numMinifigs) })}
          </h2>
          <ul className="minifig-grid">
            {set.minifigs.map((minifig) => (
              <li key={minifig.id} className="minifig-card">
                <SetImage
                  src={minifig.imgUrl}
                  alt={t('image.minifig', { figNum: minifig.figNum, name: itemName(minifig) })}
                  className="minifig-card__image"
                  thumb
                />
                <div>
                  <Link href={minifig.url} className="minifig-card__link">
                    {itemName(minifig)}
                  </Link>
                  <p className="text-muted minifig-card__meta">
                    {minifig.figNum}
                    {minifig.quantity && minifig.quantity > 1 && ` · ×${minifig.quantity}`}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

SetShow.layout = [AppLayout]
