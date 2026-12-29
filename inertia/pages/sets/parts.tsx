import { memo, useCallback, useEffect, useMemo, useState } from 'react'
import { Form, Link } from '@adonisjs/inertia/react'
import { router } from '@inertiajs/react'
import { Minus, Plus, Download, ShoppingCart } from 'lucide-react'
import { type Data } from '@generated/data'
import AppLayout from '~/layouts/app'
import Seo from '~/components/seo'
import Breadcrumb from '~/components/breadcrumb'
import ExternalLink from '~/components/external_link'
import { type InertiaProps } from '~/types'
import { useI18n } from '~/i18n'
import { displaySetNum } from '~/lib/set_number'

type Part = {
  id: number
  partNum: string
  name: string
  colorName: string
  colorRgb: string | null
  isTrans: boolean
  imgUrl: string | null
  quantity: number
  /** BrickLink page of the part in its colour */
  buyUrl: string
}

type Owned = { userSetId: number; copies: number; missing: Record<string, number> }

type Props = InertiaProps<{
  set: Data.BrickSet
  parts: Part[] | null
  requested: boolean
  owned: Owned | null
}>

const BRICKLINK_UPLOAD = 'https://www.bricklink.com/v2/wanted/upload.page'
const PART_IMAGES = 'https://cdn.rebrickable.com/media/parts/'

/** 85 px thumbnail of the Rebrickable CDN (the full picture if it fails) */
function PartImage({ src }: { src: string | null }) {
  const thumb = src?.startsWith(PART_IMAGES)
    ? `https://cdn.rebrickable.com/media/thumbs/parts/${src.slice(PART_IMAGES.length)}/85x85p.jpg`
    : null
  const [current, setCurrent] = useState(thumb ?? src)
  if (!current) return <span className="part-card__image part-card__image--empty" />
  return (
    <img
      className="part-card__image"
      src={current}
      alt=""
      width={85}
      height={85}
      loading="lazy"
      decoding="async"
      onError={() => setCurrent(current === thumb && src ? src : null)}
    />
  )
}

const PartCard = memo(function PartCardItem({
  part,
  max,
  missing,
  onChange,
}: {
  part: Part
  max: number
  /** null: the set is not in the collection */
  missing: number | null
  onChange: (id: number, value: number) => void
}) {
  const { t, formatNumber } = useI18n()
  const color = part.isTrans ? `${part.colorName} (${t('parts.trans')})` : part.colorName
  const inputId = `missing-${part.id}`
  const names = { name: part.name, color: part.colorName }
  return (
    <li className={`part-card${missing ? ' part-card--missing' : ''}`}>
      <div className="part-card__media">
        <PartImage src={part.imgUrl} />
        <span
          className="part-card__quantity"
          aria-label={t('parts.quantityLabel', { count: formatNumber(part.quantity) })}
        >
          {t('parts.quantity', { count: formatNumber(part.quantity) })}
        </span>
      </div>
      <div className="part-card__body">
        <p className="part-card__name" lang="en">
          {part.name}
        </p>
        <p className="part-card__color">
          <span
            className="part-card__swatch"
            style={part.colorRgb ? { backgroundColor: `#${part.colorRgb}` } : undefined}
            aria-hidden="true"
          />
          <span lang="en">{color}</span>
        </p>
        <p className="part-card__ref">{t('parts.number', { partNum: part.partNum })}</p>
        {missing !== null && (
          <div className="part-card__stepper">
            <label htmlFor={inputId} className="part-card__label">
              {t('parts.missingLabel')}
            </label>
            <span className="stepper">
              <button
                type="button"
                className="stepper__button"
                onClick={() => onChange(part.id, missing - 1)}
                disabled={missing <= 0}
                aria-label={t('parts.less', names)}
              >
                <Minus size={16} aria-hidden="true" />
              </button>
              <input
                id={inputId}
                className="stepper__input"
                type="number"
                inputMode="numeric"
                min={0}
                max={max}
                value={missing}
                aria-label={t('parts.missingFor', names)}
                onChange={(event) => onChange(part.id, Number(event.target.value) || 0)}
              />
              <button
                type="button"
                className="stepper__button"
                onClick={() => onChange(part.id, missing + 1)}
                disabled={missing >= max}
                aria-label={t('parts.more', names)}
              >
                <Plus size={16} aria-hidden="true" />
              </button>
            </span>
          </div>
        )}
        {missing ? (
          <p className="part-card__buy">
            <ShoppingCart size={16} aria-hidden="true" />
            <ExternalLink href={part.buyUrl} lang="en">
              {t('parts.buy')}
              <span className="visually-hidden"> {t('parts.buyFor', names)}</span>
            </ExternalLink>
          </p>
        ) : null}
      </div>
    </li>
  )
})

const sameCounts = (a: Record<string, number>, b: Record<string, number>) => {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  return [...keys].every((key) => (a[key] ?? 0) === (b[key] ?? 0))
}

export default function SetParts({ set, parts, requested, owned }: Props) {
  const { t, tc, formatNumber, itemName } = useI18n()
  const name = `${displaySetNum(set.setNum)} ${itemName(set)}`
  const title = t('parts.title', { name })

  const [draft, setDraft] = useState<Record<string, number>>(owned?.missing ?? {})
  const [saving, setSaving] = useState(false)
  const [query, setQuery] = useState('')
  const [color, setColor] = useState('')
  const [onlyMissing, setOnlyMissing] = useState(false)

  // After a save the server sends the stored counts back: start from them
  const saved = owned?.missing
  const [baseline, setBaseline] = useState(saved)
  if (saved !== baseline) {
    setBaseline(saved)
    setDraft(saved ?? {})
  }

  const dirty = owned !== null && !sameCounts(draft, owned.missing)

  // Leaving the page with unsaved counts asks first
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const copies = owned?.copies ?? 1
  const maxOf = useMemo(
    () => new Map((parts ?? []).map((part) => [part.id, part.quantity * copies])),
    [parts, copies]
  )
  const onChange = useCallback(
    (id: number, value: number) => {
      const limit = maxOf.get(id) ?? 0
      setDraft((current) => ({ ...current, [id]: Math.max(0, Math.min(limit, value)) }))
    },
    [maxOf]
  )

  const colors = useMemo(() => {
    const counts = new Map<string, number>()
    for (const part of parts ?? [])
      counts.set(part.colorName, (counts.get(part.colorName) ?? 0) + 1)
    return [...counts.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [parts])

  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const shown = (parts ?? []).filter((part) => {
    if (color && part.colorName !== color) return false
    if (onlyMissing && !draft[part.id]) return false
    const haystack = `${part.name} ${part.partNum} ${part.colorName}`.toLowerCase()
    return words.every((word) => haystack.includes(word))
  })

  const total = (parts ?? []).reduce((sum, part) => sum + part.quantity, 0)
  const missingTotal = Object.values(draft).reduce((sum, count) => sum + count, 0)

  function save() {
    if (!owned) return
    const missing = Object.fromEntries(Object.entries(draft).filter(([, count]) => count > 0))
    router.put(
      `/collection/sets/${set.id}/pieces-manquantes`,
      { missing },
      {
        preserveScroll: true,
        preserveState: true,
        onStart: () => setSaving(true),
        onFinish: () => setSaving(false),
      }
    )
  }

  return (
    <>
      <Seo
        title={title}
        image={set.imgUrl}
        description={t('parts.metaDescription', {
          setNum: displaySetNum(set.setNum),
          name: itemName(set),
        })}
        noindex={parts === null}
      />
      <Breadcrumb
        items={[
          { name: t('breadcrumb.home'), url: '/' },
          { name: t('nav.sets'), url: '/sets' },
          { name, url: set.url },
          { name: t('parts.breadcrumb') },
        ]}
      />
      <div className="page-header">
        <h1>{title}</h1>
        {parts && parts.length > 0 && (
          <p className="text-muted">
            {t('parts.summary', {
              lines: formatNumber(parts.length),
              total: formatNumber(total),
            })}{' '}
            {t('parts.source')}
          </p>
        )}
      </div>

      {parts === null ? (
        <div className="parts-empty">
          {requested ? (
            <p>{t('parts.requestedInfo')}</p>
          ) : (
            <>
              <p>{t('parts.notLoaded')}</p>
              <Form route="sets.parts_load" routeParams={{ ref: set.url.split('/').pop()! }}>
                {({ processing }) => (
                  <button type="submit" className="btn" disabled={processing}>
                    {processing ? t('parts.loading') : t('parts.load')}
                  </button>
                )}
              </Form>
            </>
          )}
        </div>
      ) : parts.length === 0 ? (
        <p className="empty-state">{t('parts.none')}</p>
      ) : (
        <>
          {owned && (
            <div className="parts-owned">
              <p>{t('parts.ownedLead')}</p>
              {owned.copies > 1 && (
                <p className="text-muted">
                  {t('parts.ownedCopies', { count: formatNumber(owned.copies) })}
                </p>
              )}
            </div>
          )}

          <form
            className="parts-filters"
            role="search"
            aria-label={t('parts.filters')}
            onSubmit={(event) => event.preventDefault()}
          >
            <div className="field">
              <label className="field__label" htmlFor="parts-search">
                {t('parts.search')}
              </label>
              <input
                id="parts-search"
                className="field__input"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-describedby="parts-search-hint"
              />
              <p id="parts-search-hint" className="field__hint">
                {t('parts.searchHint')}
              </p>
            </div>
            <div className="field">
              <label className="field__label" htmlFor="parts-color">
                {t('parts.color')}
              </label>
              <select
                id="parts-color"
                className="field__input"
                value={color}
                onChange={(event) => setColor(event.target.value)}
              >
                <option value="">{t('parts.allColors')}</option>
                {colors.map(([colorName, count]) => (
                  <option key={colorName} value={colorName} lang="en">
                    {colorName} ({formatNumber(count)})
                  </option>
                ))}
              </select>
            </div>
            {owned && (
              <label className="field--checkbox parts-filters__check">
                <input
                  type="checkbox"
                  checked={onlyMissing}
                  onChange={(event) => setOnlyMissing(event.target.checked)}
                />
                {t('parts.onlyMissing')}
              </label>
            )}
          </form>

          <p className="text-muted results-count" role="status">
            {tc('parts.shown', shown.length)}
          </p>
          {shown.length > 0 ? (
            <ul className="parts-grid">
              {shown.map((part) => (
                <PartCard
                  key={part.id}
                  part={part}
                  max={maxOf.get(part.id) ?? part.quantity}
                  missing={owned ? (draft[part.id] ?? 0) : null}
                  onChange={onChange}
                />
              ))}
            </ul>
          ) : (
            <p className="empty-state">{t('parts.noMatch')}</p>
          )}

          {owned && (
            <div className="parts-savebar">
              <p className="parts-savebar__count" aria-live="polite">
                <strong>{tc('parts.missingTotal', missingTotal)}</strong>
                {dirty && <span className="parts-savebar__dirty">{t('parts.unsaved')}</span>}
              </p>
              <div className="parts-savebar__actions">
                <button type="button" className="btn" onClick={save} disabled={!dirty || saving}>
                  {saving ? t('form.saving') : t('parts.save')}
                </button>
                <a
                  className="btn btn--secondary"
                  href={`/collection/sets/${set.id}/pieces-manquantes/bricklink`}
                  download
                  aria-disabled={dirty || Object.keys(owned.missing).length === 0 || undefined}
                  aria-describedby={dirty ? 'parts-export-hint' : undefined}
                  onClick={(event) => {
                    if (dirty || Object.keys(owned.missing).length === 0) event.preventDefault()
                  }}
                >
                  <Download size={18} aria-hidden="true" /> {t('parts.export')}
                </a>
              </div>
              {dirty && (
                <p id="parts-export-hint" className="parts-savebar__hint text-muted">
                  {t('parts.exportUnsaved')}
                </p>
              )}
            </div>
          )}

          {owned && (
            <p className="parts-howto text-muted">
              {t('parts.howTo')}{' '}
              <ExternalLink href={BRICKLINK_UPLOAD} lang="en">
                {t('parts.howToLink')}
              </ExternalLink>
            </p>
          )}
        </>
      )}

      <p>
        <Link href={set.url}>{t('parts.backToSet')}</Link>
      </p>
    </>
  )
}

SetParts.layout = [AppLayout]
