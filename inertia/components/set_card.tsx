import { Link } from '@adonisjs/inertia/react'
import { Puzzle } from 'lucide-react'
import { type Data } from '@generated/data'
import SetImage from '~/components/set_image'
import StatusBadge from '~/components/status_badge'
import CollectionButtons from '~/components/collection_buttons'
import { stateOf } from '~/components/collection_details'
import { useI18n } from '~/i18n'
import { displaySetNum } from '~/lib/set_number'

export type CollectionEntry = {
  quantity: number
  condition: string | null
  buildStatus?: 'todo' | 'building' | 'done' | null
  /** Complete or not (empty: not filled in) */
  complete?: boolean | null
  buildStep?: number | null
  /** Parts marked as missing (collection only) */
  missingParts?: number
}

export default function SetCard({
  set,
  headingLevel = 3,
  entry,
  reload = 'ids',
  showButtons = true,
  note,
  action,
  eager = false,
}: {
  set: Data.BrickSet
  headingLevel?: 2 | 3
  /** Quantity and condition in the collection (collection pages) */
  entry?: CollectionEntry
  reload?: 'ids' | 'page'
  showButtons?: boolean
  /** Extra line under the year (e.g. the release date of an announced set) */
  note?: React.ReactNode
  /** Button under the card (e.g. "notify me at release" of an announced set) */
  action?: React.ReactNode
  /** First cards of a list (seen without scrolling): the picture loads at once */
  eager?: boolean
}) {
  const { t, tc, formatSetPrice, itemName } = useI18n()
  const Heading = `h${headingLevel}` as const
  // Grey line under the name: number · year · pieces
  const meta = [
    displaySetNum(set.setNum),
    set.year,
    set.numParts > 0 ? tc('count.pieces', set.numParts) : null,
  ].filter(Boolean)

  const entryState = entry ? stateOf(entry.condition, entry.buildStatus) : null
  // Copies only from two: a single one goes without saying
  const owned = [
    entry && entry.quantity > 1 ? tc('collection.copies', entry.quantity) : null,
    entryState === 'building' && entry?.buildStep
      ? t('build.buildingStep', { step: entry.buildStep })
      : entryState
        ? t(`state.${entryState}`)
        : null,
    entry?.complete === false ? t('details.incomplete') : null,
  ].filter(Boolean)

  return (
    <article className="set-card">
      <div className="set-card__media">
        <SetImage
          src={set.imgUrl}
          alt={t('image.set', { setNum: displaySetNum(set.setNum), name: itemName(set) })}
          thumb
          eager={eager}
          item={{ kind: 'sets', id: set.id }}
        />
      </div>
      <div className="set-card__body">
        <Heading className="set-card__title">
          <Link href={set.url} className="set-card__link" prefetch="click">
            {itemName(set)}
          </Link>
        </Heading>
        <p className="set-card__meta">{meta.join(' · ')}</p>
        {note && <p className="set-card__note">{note}</p>}
        {owned.length > 0 && <p className="set-card__entry">{owned.join(' · ')}</p>}
        {entry?.missingParts ? (
          <p className="missing-badge">
            <Puzzle size={14} aria-hidden="true" />
            <Link href={`${set.url}/pieces`}>
              {tc('missingParts.set', entry.missingParts)}
              <span className="visually-hidden"> – {itemName(set)}</span>
            </Link>
          </p>
        ) : null}
        {/* Bottom of the card: the status on the left, the price on the right */}
        <div className="set-card__footer">
          <StatusBadge status={set.availabilityStatus} />
          {formatSetPrice(set) && <p className="set-card__price">{formatSetPrice(set)}</p>}
        </div>
        {action && <div className="set-card__action">{action}</div>}
        {/* After the name in the reading order; shown over the photo */}
        {showButtons && (
          <div className="set-card__quick round-buttons">
            <CollectionButtons
              kind="sets"
              id={set.id}
              name={`${displaySetNum(set.setNum)} ${itemName(set)}`}
              reload={reload}
            />
          </div>
        )}
      </div>
    </article>
  )
}
