import { Link } from '@adonisjs/inertia/react'
import { type Data } from '@generated/data'
import AppLayout from '~/layouts/app'
import Seo from '~/components/seo'
import AdminEditLink from '~/components/admin_edit_link'
import SetImage from '~/components/set_image'
import StatusBadge from '~/components/status_badge'
import Breadcrumb from '~/components/breadcrumb'
import CollectionButtons from '~/components/collection_buttons'
import { MinifigDetailsForm } from '~/components/collection_details'
import { usePage } from '@inertiajs/react'
import ExternalLink from '~/components/external_link'
import { type InertiaProps } from '~/types'
import { useI18n } from '~/i18n'
import { displaySetNum } from '~/lib/set_number'

type MinifigDetail = Data.Minifig.Variants['forDetail']
type Props = InertiaProps<{
  minifig: MinifigDetail
  themeChain: { name: string; url: string }[]
  ownedEntry: { quantity: number } | null
}>

function EstimatedValue({ minifig }: { minifig: MinifigDetail }) {
  const { t, formatPrice, formatDate } = useI18n()
  const currency = minifig.estimatedValueCurrency ?? 'EUR'
  const newValue = formatPrice(minifig.estimatedValueNew, currency)
  const usedValue = formatPrice(minifig.estimatedValueUsed, currency)
  if (!newValue && !usedValue) {
    return null
  }
  const parts = [
    newValue ? t('set.estimateNew', { price: newValue }) : null,
    usedValue ? t('set.estimateUsed', { price: usedValue }) : null,
  ].filter(Boolean)
  return (
    <>
      <dt>{t('set.estimatedValue')}</dt>
      <dd>
        {parts.join(' / ')}
        <span className="text-muted">
          {t('set.estimateSource')}
          {minifig.estimatedValueUpdatedAt &&
            t('set.estimateUpdated', { date: formatDate(minifig.estimatedValueUpdatedAt)! })}
        </span>
      </dd>
    </>
  )
}

export default function MinifigShow({ minifig, themeChain, ownedEntry }: Props) {
  const { props } = usePage()
  const { t, tc, formatNumber, itemName, originalName } = useI18n()
  const sets = minifig.sets ?? []
  const imageAlt = t('image.minifig', { figNum: minifig.figNum, name: itemName(minifig) })

  return (
    <>
      <Seo
        title={`${minifig.figNum} ${itemName(minifig)}`}
        image={minifig.imgUrl}
        description={
          sets.length
            ? t('minifig.metaDescription', {
                figNum: minifig.figNum,
                name: itemName(minifig),
                sets: tc('count.sets', sets.length),
              })
            : t('minifig.metaDescriptionNoSet', { figNum: minifig.figNum, name: itemName(minifig) })
        }
      />
      <Breadcrumb
        items={[
          { name: t('breadcrumb.home'), url: '/' },
          { name: t('nav.minifigs'), url: props.catalogueUrls.minifigs },
          { name: `${minifig.figNum} ${itemName(minifig)}` },
        ]}
      />

      <article className="set-detail">
        <div className="set-detail__media">
          <SetImage
            src={minifig.imgUrl}
            alt={imageAlt}
            eager
            item={{ kind: 'minifigs', id: minifig.id }}
          />
          <AdminEditLink kind="minifigs" id={minifig.id} />
        </div>

        <div className="set-detail__info">
          <p className="number-brick number-brick--red">
            {t('minifig.number', { figNum: minifig.figNum })}
          </p>
          <h1>{itemName(minifig)}</h1>
          {originalName(minifig) && (
            <p className="set-page__original" lang="en">
              {originalName(minifig)}
            </p>
          )}
          <div className="round-buttons">
            <CollectionButtons
              kind="minifigs"
              id={minifig.id}
              name={`${minifig.figNum} ${itemName(minifig)}`}
              reload="page"
            />
          </div>

          <dl className="facts">
            {themeChain.length > 0 && (
              <>
                <dt>{t('minifig.mainTheme')}</dt>
                <dd>
                  {themeChain.map((theme, index) => (
                    <span key={theme.url}>
                      {index > 0 && <span aria-hidden="true"> › </span>}
                      <Link href={theme.url}>{theme.name}</Link>
                    </span>
                  ))}
                </dd>
              </>
            )}

            {minifig.yearFirst && (
              <>
                <dt>{t('minifig.firstYear')}</dt>
                <dd>{minifig.yearFirst}</dd>
              </>
            )}

            <dt>{t('minifig.pieces')}</dt>
            <dd>{formatNumber(minifig.numParts)}</dd>

            <dt>{t('minifig.inSets')}</dt>
            <dd>{tc('count.sets', sets.length)}</dd>

            <EstimatedValue minifig={minifig} />
          </dl>

          <ul className="link-list">
            <li>
              <ExternalLink href={minifig.rebrickableUrl} lang="en">
                {t('minifig.onRebrickable')}
              </ExternalLink>
            </li>
          </ul>
        </div>
      </article>

      {ownedEntry && <MinifigDetailsForm minifigId={minifig.id} entry={ownedEntry} />}

      <hr className="section-divider studs studs--muted" />

      <section aria-labelledby="sets-title">
        <h2 id="sets-title" className="year-heading brick-title">
          {t('minifig.setsTitle', { count: formatNumber(sets.length) })}
        </h2>
        {sets.length ? (
          <ul className="card-grid">
            {sets.map((set) => (
              <li key={set.id}>
                <article className="set-card">
                  <div className="set-card__media">
                    <SetImage
                      src={set.imgUrl}
                      alt={t('image.set', {
                        setNum: displaySetNum(set.setNum),
                        name: itemName(set),
                      })}
                      thumb
                    />
                  </div>
                  <div className="set-card__body">
                    <h3 className="set-card__title">
                      <Link href={set.url} className="set-card__link">
                        {itemName(set)}
                      </Link>
                    </h3>
                    <p className="set-card__meta">
                      {[
                        displaySetNum(set.setNum),
                        set.year,
                        set.quantity ? t('minifig.quantity', { count: set.quantity }) : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    <div className="set-card__footer">
                      <StatusBadge status={set.availabilityStatus} />
                    </div>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">{t('minifig.noSets')}</p>
        )}
      </section>
    </>
  )
}

MinifigShow.layout = [AppLayout]
