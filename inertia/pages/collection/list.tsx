import { usePage } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import { Puzzle, Share2 } from 'lucide-react'
import { type Data } from '@generated/data'
import AppLayout from '~/layouts/app'
import Seo from '~/components/seo'
import Breadcrumb from '~/components/breadcrumb'
import SetCard, { type CollectionEntry } from '~/components/set_card'
import MinifigCard from '~/components/minifig_card'
import SetFilters, { type ThemeOption } from '~/components/set_filters'
import MinifigFilters from '~/components/minifig_filters'
import Pagination, { type PaginationData } from '~/components/pagination'
import { type InertiaProps } from '~/types'
import SharePanel from '~/components/share_panel'
import QuickAdd from '~/components/quick_add'
import { useI18n } from '~/i18n'
import Mascot from '~/components/mascot'

type Props = InertiaProps<{
  mode: 'collection' | 'wishlist' | 'shared'
  owner: { username: string } | null
  tab: 'sets' | 'minifigs'
  counts: { sets: number; setCopies: number; minifigs: number; minifigCopies: number }
  sets: Data.BrickSet[]
  minifigs: Data.Minifig[]
  pagination: PaginationData
  query: Record<string, string>
  themeOptions: ThemeOption[]
  entries: Record<string, CollectionEntry>
  wishlistTotal: { total: number; unknownPrices: number; currency: string } | null
  shareUrl: string | null
}>

export default function CollectionList(props: Props) {
  const { mode, owner, tab, counts, sets, minifigs, pagination, query, themeOptions, entries } =
    props
  const { t, tc, formatNumber, formatPrice } = useI18n()
  const { url } = usePage()
  const path = url.split('?')[0]
  const readOnly = mode === 'shared'

  const title =
    mode === 'collection'
      ? t('collection.title')
      : mode === 'wishlist'
        ? t('wishlist.title')
        : t('shared.title', { username: owner?.username ?? '' })
  const description =
    mode === 'collection'
      ? t('collection.metaDescription')
      : mode === 'wishlist'
        ? t('wishlist.metaDescription')
        : t('shared.metaDescription', { username: owner?.username ?? '' })
  const totalItems = counts.sets + counts.minifigs
  // Price and numbers as bricks (wishlist), instead of a line of text
  const showWall = props.wishlistTotal !== null && totalItems > 0
  // Copies only when there are several of the same item
  const setCopies =
    counts.setCopies > counts.sets ? tc('collection.copies', counts.setCopies) : null
  const minifigCopies =
    counts.minifigCopies > counts.minifigs ? tc('collection.copies', counts.minifigCopies) : null
  const pageQuery = tab === 'minifigs' ? { ...query, tab: 'minifigs' } : query
  const items = tab === 'sets' ? sets : minifigs

  const emptyTitle =
    mode === 'collection'
      ? t('collection.empty')
      : mode === 'wishlist'
        ? t('wishlist.empty')
        : t('shared.empty')
  const emptyHint =
    mode === 'collection'
      ? t('collection.emptyHint')
      : mode === 'wishlist'
        ? t('wishlist.emptyHint')
        : null

  return (
    <>
      <Seo
        noindex
        // Each tab and page has its own title: "Minifigs – Ma collection – page 2"
        title={[
          tab === 'minifigs' ? t('search.minifigsSection') : null,
          title,
          pagination.currentPage > 1
            ? t('pagination.short', { page: pagination.currentPage })
            : null,
        ]
          .filter(Boolean)
          .join(' – ')}
        description={description}
      />
      <Breadcrumb items={[{ name: t('breadcrumb.home'), url: '/' }, { name: title }]} />

      <div className="page-header">
        <div className="page-header__row">
          <h1>{title}</h1>
          {mode !== 'shared' && (
            <div className="page-header__actions">
              {mode === 'wishlist' && (
                // Opens without JavaScript too
                <details className="share-menu">
                  <summary className="btn btn--secondary">
                    <Share2 size={18} aria-hidden="true" /> {t('wishlist.shareOpen')}
                  </summary>
                  <SharePanel shareUrl={props.shareUrl} />
                </details>
              )}
              {mode === 'collection' && (
                <Link href="/ma-collection/pieces-manquantes" className="btn btn--secondary">
                  <Puzzle size={18} aria-hidden="true" /> {t('missingParts.link')}
                </Link>
              )}
              <QuickAdd status={mode === 'collection' ? 'owned' : 'wanted'} />
            </div>
          )}
        </div>
        {!showWall && (
          <p className="text-muted">
            {tc('count.sets', counts.sets)}
            {setCopies && ` (${setCopies})`} · {tc('count.minifigs', counts.minifigs)}
            {minifigCopies && ` (${minifigCopies})`}
          </p>
        )}
        {readOnly && <p>{t('shared.readonly', { username: owner?.username ?? '' })}</p>}
      </div>

      {showWall && props.wishlistTotal && (
        <div className="brick-wall wishlist-wall" role="status">
          <dl className="brick-wall__row brick-wall__figures">
            <div className="brick">
              <dt>{t('wishlist.totalLabel')}</dt>
              <dd className="brick-wall__value">
                {formatPrice(props.wishlistTotal.total, props.wishlistTotal.currency)}
              </dd>
            </div>
            <div className="brick">
              <dt>{t('search.setsSection')}</dt>
              <dd className="brick-wall__value">{formatNumber(counts.sets)}</dd>
              {setCopies && <dd>{setCopies}</dd>}
            </div>
            <div className="brick">
              <dt>{t('search.minifigsSection')}</dt>
              <dd className="brick-wall__value">{formatNumber(counts.minifigs)}</dd>
              {minifigCopies && <dd>{minifigCopies}</dd>}
            </div>
          </dl>
          <p className="field__hint">
            {t('wishlist.totalHint')}{' '}
            {props.wishlistTotal.unknownPrices > 0 &&
              tc('wishlist.totalUnknown', props.wishlistTotal.unknownPrices)}
          </p>
        </div>
      )}

      <nav className="tabs tabs--segmented" aria-label={t('collection.tabs')}>
        <ul className="tabs__list">
          <li>
            <Link
              href={path}
              className="tabs__link"
              aria-current={tab === 'sets' ? 'page' : undefined}
            >
              {t('search.setsSection')} <span className="chip__count">{counts.sets}</span>
            </Link>
          </li>
          <li>
            <Link
              href={`${path}?tab=minifigs`}
              className="tabs__link"
              aria-current={tab === 'minifigs' ? 'page' : undefined}
            >
              {t('search.minifigsSection')} <span className="chip__count">{counts.minifigs}</span>
            </Link>
          </li>
        </ul>
      </nav>

      {totalItems === 0 ? (
        <div className="empty-state">
          <Mascot variant="empty" />
          <h2>{emptyTitle}</h2>
          {emptyHint && <p className="text-muted">{emptyHint}</p>}
          {!readOnly && (
            <Link href="/sets" className="btn">
              {t('collection.browse')}
            </Link>
          )}
        </div>
      ) : (
        <div className={readOnly ? undefined : 'catalogue'}>
          {!readOnly && (
            <>
              {tab === 'sets' ? (
                <SetFilters
                  query={query}
                  themeOptions={themeOptions}
                  action={path}
                  defaultType="all"
                  showCondition={mode === 'collection'}
                  total={pagination.total}
                />
              ) : (
                <MinifigFilters
                  query={query}
                  themeOptions={themeOptions}
                  action={path}
                  hidden={{ tab: 'minifigs' }}
                  total={pagination.total}
                />
              )}
            </>
          )}

          <section className="catalogue__results" aria-label={t('sets.resultsLabel')}>
            {tab === 'minifigs' && props.query.doubles === '1' && (
              <p className="doubles-note">
                {t('doubles.filtered')}{' '}
                <Link href="/ma-collection?tab=minifigs">{t('doubles.showAll')}</Link>
              </p>
            )}
            <p className="text-muted results-count" role="status">
              {tc('sets.results', pagination.total)}
              {pagination.lastPage > 1 &&
                ` · ${t('sets.pageOf', { page: pagination.currentPage, last: pagination.lastPage, perPage: pagination.perPage })}`}
            </p>
            {items.length === 0 ? (
              <p className="empty-state">{t('collection.noMatch')}</p>
            ) : (
              <ul className="card-grid">
                {tab === 'sets'
                  ? sets.map((set, index) => (
                      <li key={set.id}>
                        <SetCard
                          eager={index < 4}
                          set={set}
                          headingLevel={2}
                          entry={mode === 'collection' ? entries[set.id] : undefined}
                          reload="page"
                          showButtons={!readOnly}
                        />
                      </li>
                    ))
                  : minifigs.map((minifig, index) => (
                      <li key={minifig.id}>
                        <MinifigCard
                          eager={index < 4}
                          minifig={minifig}
                          headingLevel={2}
                          entry={mode === 'collection' ? entries[minifig.id] : undefined}
                          reload="page"
                          showButtons={!readOnly}
                        />
                      </li>
                    ))}
              </ul>
            )}
            <Pagination pagination={pagination} path={path} query={pageQuery} />
          </section>
        </div>
      )}
    </>
  )
}

CollectionList.layout = [AppLayout]
