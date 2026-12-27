import { useRef, type FormEvent, type MouseEvent, type ReactNode } from 'react'
import { router } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import { ArrowUpDown, Search, SlidersHorizontal, X } from 'lucide-react'
import { useI18n } from '~/i18n'

export type ActiveFilter = {
  /** Query parameters removed by this chip */
  keys: string[]
  label: string
}

export type SortOption = { value: string; label: string }

/** URL of the list without some parameters (and back to page 1) */
export function urlWithout(action: string, query: Record<string, string>, keys: string[]) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value && key !== 'page' && !keys.includes(key)) params.set(key, value)
  }
  const search = params.toString()
  return search ? `${action}?${search}` : action
}

/**
 * Filters of a list: the search, then a "Filters" button and the sort. The button opens
 * the filters in a panel (a modal <dialog>): at the bottom of a phone screen, on the right
 * of a computer one. Every choice applies at once, the results update behind the panel
 * and its button shows how many there are.
 *
 * It is a plain GET form, so it still works without JavaScript (the button then leads
 * to the panel). With JavaScript, empty fields are dropped from the URL.
 */
export default function FilterBar({
  action,
  query,
  hidden = {},
  defaults = {},
  searchPlaceholder,
  sortOptions,
  active,
  total,
  children,
}: {
  action: string
  query: Record<string, string>
  /** Extra fields kept when filtering (e.g. the collection tab) */
  hidden?: Record<string, string>
  /** Values left out of the URL because they are the default */
  defaults?: Record<string, string>
  searchPlaceholder: string
  sortOptions: SortOption[]
  /** Active filters, shown as chips */
  active: ActiveFilter[]
  /** Number of results, shown on the button of the phone sheet */
  total?: number
  /** Fields of the panel */
  children: ReactNode
}) {
  const { t, tc } = useI18n()
  const form = useRef<HTMLFormElement>(null)
  const panel = useRef<HTMLDialogElement>(null)

  function submit(live: boolean) {
    const params: Record<string, string> = {}
    for (const [key, value] of new FormData(form.current!)) {
      // The ready-made choices only fill the "from" and "to" fields
      if (key.endsWith('_preset')) continue
      const text = typeof value === 'string' ? value.trim() : ''
      if (text !== '' && defaults[key] !== text) params[key] = text
    }
    router.get(action, params, live ? { preserveState: true, preserveScroll: true } : {})
  }

  function closePanel() {
    if (panel.current?.open) panel.current.close()
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    closePanel()
    submit(false)
  }

  // Every choice applies at once; the search waits for its button (or Enter)
  function onChange(event: FormEvent<HTMLFormElement>) {
    const target = event.target as HTMLInputElement | HTMLSelectElement
    if (target.name !== 'q') submit(true)
  }

  function openPanel(event: MouseEvent<HTMLAnchorElement>) {
    if (!panel.current?.showModal) return
    event.preventDefault()
    panel.current.showModal()
  }

  // A tap on the dimmed page around the sheet closes it
  function onPanelClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === panel.current) closePanel()
  }

  // The words searched in the list are a filter like the others
  const chips: ActiveFilter[] = query.q
    ? [{ keys: ['q'], label: t('filters.chipQ', { q: query.q }) }, ...active]
    : active

  const clearAll = urlWithout(
    action,
    query,
    chips.flatMap((filter) => filter.keys)
  )

  return (
    <form
      ref={form}
      className="filter-bar"
      action={action}
      method="get"
      onSubmit={onSubmit}
      onChange={onChange}
    >
      {Object.entries(hidden).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}

      <div className="filter-bar__main">
        <div className="filter-bar__tools">
          <a
            href="#filter-panel"
            className="btn btn--secondary filter-bar__toggle"
            aria-haspopup="dialog"
            onClick={openPanel}
          >
            <SlidersHorizontal size={18} aria-hidden="true" />
            {t('filters.more')}
            {chips.length > 0 && (
              <span className="filter-bar__badge">
                {chips.length}
                <span className="visually-hidden"> {t('filters.activeCount')}</span>
              </span>
            )}
          </a>

          <div className="filter-bar__sort">
            <label className="field__label" htmlFor="filter-sort">
              {t('filters.sort')}
            </label>
            <ArrowUpDown size={18} aria-hidden="true" className="filter-bar__sort-icon" />
            <select className="input" id="filter-sort" name="sort" defaultValue={query.sort ?? ''}>
              <option value="">{query.q ? t('filters.relevance') : t('sort.recent')}</option>
              {sortOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {chips.length > 0 && (
        <div className="filter-bar__active">
          <p className="visually-hidden">{t('filters.activeTitle')}</p>
          <ul className="chip-list">
            {chips.map((filter) => (
              <li key={filter.keys.join()}>
                <Link
                  href={urlWithout(action, query, filter.keys)}
                  className="chip chip--active"
                  aria-label={t('filters.remove', { label: filter.label })}
                >
                  {filter.label}
                  <X size={14} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
          {chips.length > 1 && (
            <Link href={clearAll} className="filter-bar__clear">
              {t('filters.clearAll')}
            </Link>
          )}
        </div>
      )}

      <dialog
        ref={panel}
        id="filter-panel"
        className="filter-bar__panel"
        aria-labelledby="filter-panel-title"
        onClick={onPanelClick}
      >
        <div className="filter-bar__sheet">
          <div className="filter-bar__panel-head">
            <h2 id="filter-panel-title">{t('filters.more')}</h2>
            {chips.length > 0 && (
              <Link href={clearAll} className="filter-bar__clear">
                {t('filters.clearAll')}
              </Link>
            )}
            <button
              type="button"
              className="icon-button filter-bar__panel-close"
              onClick={closePanel}
              title={t('filters.close')}
            >
              <X size={20} aria-hidden="true" />
              <span className="visually-hidden">{t('filters.close')}</span>
            </button>
          </div>
          <div className="filter-bar__fields">
            <div className="field">
              <label className="field__label" htmlFor="filter-q">
                {t('filters.qInList')}
              </label>
              <div className="filter-bar__search">
                <input
                  className="input"
                  id="filter-q"
                  name="q"
                  type="search"
                  defaultValue={query.q ?? ''}
                  placeholder={searchPlaceholder}
                  enterKeyHint="search"
                />
                <button
                  type="submit"
                  className="filter-bar__search-button"
                  title={t('search.submit')}
                >
                  <Search size={18} aria-hidden="true" />
                  <span className="visually-hidden">{t('search.submit')}</span>
                </button>
              </div>
            </div>
            {children}
          </div>
          <div className="filter-bar__panel-foot">
            <button type="submit" className="btn filter-bar__show">
              {total === undefined ? t('filters.apply') : tc('filters.show', total)}
            </button>
          </div>
        </div>
      </dialog>
    </form>
  )
}

/** Choice between a few values, shown as pills (radio buttons) */
export function PillGroup({
  name,
  legend,
  options,
  value,
}: {
  name: string
  legend: string
  options: { value: string; label: string }[]
  value: string
}) {
  return (
    <fieldset className="pill-group">
      <legend className="field__label">{legend}</legend>
      <div className="pill-group__options">
        {options.map((option) => (
          <label key={option.value} className="pill">
            <input
              type="radio"
              name={name}
              value={option.value}
              defaultChecked={option.value === value}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** A ready-made choice of a range ("2000s", "500 – 999 pieces") */
export type RangePreset = { label: string; min?: number; max?: number }

/**
 * Two number inputs ("from" / "to") under one legend, with ready-made choices above
 * them: a choice fills the two inputs, typing in them unchecks it.
 */
export function Range({
  name,
  legend,
  minLabel,
  maxLabel,
  query,
  step,
  min,
  max,
  presets,
  anyLabel,
}: {
  name: 'year' | 'parts' | 'price'
  legend: string
  minLabel: string
  maxLabel: string
  query: Record<string, string>
  step?: string
  min?: number
  max?: number
  presets?: RangePreset[]
  /** Label of the choice without a limit ("Any") */
  anyLabel?: string
}) {
  const { t } = useI18n()
  const fieldset = useRef<HTMLFieldSetElement>(null)
  const keyOf = (from?: number | string, to?: number | string) => `${from ?? ''}-${to ?? ''}`
  const current = keyOf(query[`${name}_min`], query[`${name}_max`])
  // Values typed by hand, which no ready-made choice matches
  const isCustom =
    current !== '-' && !presets?.some((preset) => keyOf(preset.min, preset.max) === current)

  function fill(preset: RangePreset) {
    for (const bound of ['min', 'max'] as const) {
      const input = fieldset.current?.querySelector<HTMLInputElement>(`[name="${name}_${bound}"]`)
      if (input) input.value = String(preset[bound] ?? '')
    }
  }

  function uncheck() {
    fieldset.current
      ?.querySelectorAll<HTMLInputElement>(`[name="${name}_preset"]`)
      .forEach((radio) => (radio.checked = false))
  }

  return (
    <fieldset className="range" ref={fieldset}>
      <legend className="field__label">{legend}</legend>
      {presets && (
        <div className="pill-group__options range__presets">
          {[{ label: anyLabel ?? t('filters.any') } as RangePreset, ...presets].map((preset) => {
            const key = keyOf(preset.min, preset.max)
            return (
              <label key={key} className="pill">
                <input
                  type="radio"
                  name={`${name}_preset`}
                  value={key}
                  defaultChecked={key === current}
                  onChange={() => fill(preset)}
                />
                <span>{preset.label}</span>
              </label>
            )
          })}
        </div>
      )}
      <RangeInputs custom={Boolean(presets)} open={!presets || isCustom}>
        {(['min', 'max'] as const).map((bound) => (
          <span key={bound} className="range__bound">
            <label htmlFor={`filter-${name}-${bound}`}>
              <span aria-hidden="true">{t(bound === 'min' ? 'filters.from' : 'filters.to')}</span>
              <span className="visually-hidden">{bound === 'min' ? minLabel : maxLabel}</span>
            </label>
            <input
              className="input"
              id={`filter-${name}-${bound}`}
              name={`${name}_${bound}`}
              type="number"
              inputMode={step ? 'decimal' : 'numeric'}
              min={min}
              max={max}
              step={step}
              defaultValue={query[`${name}_${bound}`] ?? ''}
              onInput={presets ? uncheck : undefined}
            />
          </span>
        ))}
      </RangeInputs>
    </fieldset>
  )
}

/** The "from / to" inputs; under ready-made choices, folded behind "Other values" */
function RangeInputs({
  custom,
  open,
  children,
}: {
  custom: boolean
  open: boolean
  children: ReactNode
}) {
  const { t } = useI18n()
  if (!custom) return <div className="range__inputs">{children}</div>
  return (
    <details className="range__custom" open={open}>
      <summary>{t('filters.custom')}</summary>
      <div className="range__inputs">{children}</div>
    </details>
  )
}

/** Ready-made years: before 1990, each decade, then since 2020 */
export function yearPresets(t: ReturnType<typeof useI18n>['t']): RangePreset[] {
  return [
    { label: t('filters.before', { year: 1990 }), max: 1989 },
    ...[1990, 2000, 2010].map((year) => ({
      label: t('filters.decade', { year }),
      min: year,
      max: year + 9,
    })),
    { label: t('filters.since', { year: 2020 }), min: 2020 },
  ]
}

/** Ready-made numbers of pieces */
export function partsPresets(
  t: ReturnType<typeof useI18n>['t'],
  formatNumber: (value: number) => string
): RangePreset[] {
  const between = (from: number, to: number) => ({
    label: t('filters.chipRange', { min: formatNumber(from), max: formatNumber(to) }),
    min: from,
    max: to,
  })
  return [
    { label: t('filters.lessThan', { count: formatNumber(100) }), max: 99 },
    between(100, 499),
    between(500, 999),
    between(1000, 1999),
    { label: t('filters.atLeast', { count: formatNumber(2000) }), min: 2000 },
  ]
}

/** "2010 – 2015", "from 2010", "up to 2015" */
export function rangeLabel(
  t: ReturnType<typeof useI18n>['t'],
  min: string | undefined,
  max: string | undefined,
  format: (value: string) => string = (value) => value
) {
  if (min && max) return t('filters.chipRange', { min: format(min), max: format(max) })
  if (min) return t('filters.chipFrom', { min: format(min) })
  return t('filters.chipTo', { max: format(max!) })
}
