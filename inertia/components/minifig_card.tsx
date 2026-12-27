import { Link } from '@adonisjs/inertia/react'
import { type Data } from '@generated/data'
import SetImage from '~/components/set_image'
import CollectionButtons from '~/components/collection_buttons'
import { type CollectionEntry } from '~/components/set_card'
import { useI18n } from '~/i18n'

export default function MinifigCard({
  minifig,
  headingLevel = 3,
  entry,
  reload = 'ids',
  showButtons = true,
  eager = false,
}: {
  minifig: Data.Minifig
  headingLevel?: 2 | 3
  entry?: CollectionEntry
  reload?: 'ids' | 'page'
  showButtons?: boolean
  /** First cards of a list: the picture loads at once */
  eager?: boolean
}) {
  const { t, tc, itemName } = useI18n()
  const Heading = `h${headingLevel}` as const
  // Grey line under the name: number · year · pieces
  const meta = [
    minifig.figNum,
    minifig.yearFirst,
    minifig.numParts > 0 ? tc('count.pieces', minifig.numParts) : null,
  ].filter(Boolean)

  return (
    <article className="set-card">
      <div className="set-card__media">
        <SetImage
          src={minifig.imgUrl}
          alt={t('image.minifig', { figNum: minifig.figNum, name: itemName(minifig) })}
          thumb
          eager={eager}
          item={{ kind: 'minifigs', id: minifig.id }}
        />
      </div>
      <div className="set-card__body">
        <Heading className="set-card__title">
          <Link href={minifig.url} className="set-card__link" prefetch="click">
            {itemName(minifig)}
          </Link>
        </Heading>
        <p className="set-card__meta">{meta.join(' · ')}</p>
        {/* Copies only from two: a single one goes without saying */}
        {entry && entry.quantity > 1 && (
          <p className="set-card__entry">{tc('collection.copies', entry.quantity)}</p>
        )}
        {/* After the name in the reading order; shown over the photo */}
        {showButtons && (
          <div className="set-card__quick round-buttons">
            <CollectionButtons
              kind="minifigs"
              id={minifig.id}
              name={`${minifig.figNum} ${itemName(minifig)}`}
              reload={reload}
            />
          </div>
        )}
      </div>
    </article>
  )
}
