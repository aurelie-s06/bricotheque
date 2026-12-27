import { useEffect, useId, useState, type FormEvent, type KeyboardEvent } from 'react'
import { router } from '@inertiajs/react'
import { urlFor } from '~/client'
import { Search } from 'lucide-react'
import { thumbnailOf } from '~/components/set_image'
import { useI18n } from '~/i18n'

type Suggestion = {
  number: string
  name: string
  nameFr: string | null
  year: number | null
  image: string | null
  url: string
  kind: 'set' | 'minifig'
}

/** Same as the server: shorter searches match too much */
const MIN_LENGTH = 2
const DEBOUNCE_MS = 200
const PLACEHOLDER = '/images/placeholder-set.svg'

/**
 * Suggestions while typing: a few sets and minifigs from the server, kept for the visit so
 * that erasing a letter does not ask again. A failed request shows nothing.
 */
function useSuggestions(query: string) {
  const q = query.trim().replace(/\s+/g, ' ')
  const [found, setFound] = useState<Record<string, Suggestion[]>>({})
  /** Last answer received: shown while the next one comes, so the list does not flicker */
  const [latest, setLatest] = useState<Suggestion[]>([])
  const known = q in found

  useEffect(() => {
    if (q.length < MIN_LENGTH || known) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `${urlFor('search.suggestions')}?${new URLSearchParams({ q })}`,
          { signal: controller.signal, headers: { Accept: 'application/json' } }
        )
        if (!response.ok) return
        const body = (await response.json()) as {
          sets: Omit<Suggestion, 'kind'>[]
          minifigs: Omit<Suggestion, 'kind'>[]
        }
        const items = [
          ...body.sets.map((item) => ({ ...item, kind: 'set' as const })),
          ...body.minifigs.map((item) => ({ ...item, kind: 'minifig' as const })),
        ]
        setFound((current) => ({ ...current, [q]: items }))
        setLatest(items)
      } catch {
        // aborted (a new letter) or offline: keep the plain search
      }
    }, DEBOUNCE_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [q, known])

  if (q.length < MIN_LENGTH) return []
  return found[q] ?? latest
}

/**
 * Search form for sets and minifigs. It is a plain GET form, so it keeps
 * working without JavaScript; with JavaScript it navigates through Inertia
 * and suggests sets and minifigs while typing (ARIA combobox: arrows,
 * Enter, Escape). The input is uncontrolled so text typed before hydration
 * is not lost.
 */
export default function SearchForm({
  defaultValue = '',
  className = '',
  buttonClassName = 'btn',
  compact = false,
}: {
  defaultValue?: string
  className?: string
  buttonClassName?: string
  /** Header version: rounded field with a magnifier button */
  compact?: boolean
}) {
  const { t, tc, itemName } = useI18n()
  const id = useId()
  const listId = `${id}-suggestions`
  const action = urlFor('search')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const items = useSuggestions(query)

  const trimmed = query.trim()
  /** The suggestions, then "see all the results" */
  const optionCount = items.length + 1
  const expanded = open && trimmed.length >= MIN_LENGTH && items.length > 0

  // The option chosen with the arrows stays in sight when the list scrolls
  useEffect(() => {
    if (active >= 0)
      document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: 'nearest' })
  }, [active, listId])
  // A page change closes the list
  useEffect(() => router.on('navigate', () => setOpen(false)), [])

  function search(q: string) {
    setOpen(false)
    router.get(action, q ? { q } : {})
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (expanded && active >= 0 && active < items.length) {
      choose(items[active])
      return
    }
    search(String(new FormData(event.currentTarget).get('q') ?? '').trim())
  }

  function choose(item: Suggestion) {
    setOpen(false)
    router.visit(item.url)
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!expanded) {
        setOpen(true)
        return
      }
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      // -1 is the field itself: the arrows go round the options and back to it
      setActive((current) => {
        const next = current + step
        if (next >= optionCount) return -1
        if (next < -1) return optionCount - 1
        return next
      })
    } else if (event.key === 'Escape' && expanded) {
      // Close the list only (the header search closes on a second Escape)
      event.stopPropagation()
      setOpen(false)
      setActive(-1)
    } else if (event.key === 'Enter' && expanded && active === items.length) {
      event.preventDefault()
      search(trimmed)
    }
  }

  const optionId = (index: number) => `${listId}-${index}`

  return (
    <form
      className={`search ${compact ? 'search--compact' : ''} ${className}`.trim()}
      role="search"
      // Two searches on some pages (header and page): each landmark has its own name
      aria-label={compact ? t('search.siteLandmark') : t('search.pageLandmark')}
      action={action}
      method="get"
      onSubmit={onSubmit}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false)
      }}
    >
      <label className="visually-hidden" htmlFor={id}>
        {t('search.label')}
      </label>
      <input
        className="input search__input"
        type="search"
        id={id}
        name="q"
        defaultValue={defaultValue}
        placeholder={t('search.placeholder')}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-activedescendant={expanded && active >= 0 ? optionId(active) : undefined}
        onChange={(event) => {
          setQuery(event.currentTarget.value)
          setOpen(true)
          // New letters, new list: nothing chosen yet
          setActive(-1)
        }}
        onFocus={(event) => {
          if (event.currentTarget.value !== query) setQuery(event.currentTarget.value)
          setOpen(true)
        }}
        onKeyDown={onKeyDown}
      />
      {compact ? (
        <button type="submit" className="search__icon-button" title={t('search.submit')}>
          <Search size={18} aria-hidden="true" />
          <span className="visually-hidden">{t('search.submit')}</span>
        </button>
      ) : (
        <button type="submit" className={buttonClassName}>
          {t('search.submit')}
        </button>
      )}

      <ul
        id={listId}
        role="listbox"
        aria-label={t('search.suggestions')}
        className="search__suggestions"
        hidden={!expanded}
      >
        {expanded &&
          items.map((item, index) => (
            <li
              key={`${item.kind}-${item.number}`}
              id={optionId(index)}
              role="option"
              aria-selected={active === index}
              className="search__suggestion"
              // Keep the focus in the field: the click chooses
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(item)}
            >
              <img
                className="search__suggestion-image"
                src={thumbnailOf(item.image) ?? item.image ?? PLACEHOLDER}
                alt=""
                width={48}
                height={48}
                loading="lazy"
                onError={(event) => {
                  if (!event.currentTarget.src.endsWith(PLACEHOLDER)) {
                    event.currentTarget.src = PLACEHOLDER
                  }
                }}
              />
              <span className="search__suggestion-text">
                <span className="search__suggestion-name">{itemName(item)}</span>
                <span className="search__suggestion-meta">
                  {item.kind === 'set' ? t('search.kindSet') : t('search.kindMinifig')} ·{' '}
                  {item.number}
                  {item.year ? ` · ${item.year}` : ''}
                </span>
              </span>
            </li>
          ))}
        {expanded && (
          <li
            id={optionId(items.length)}
            role="option"
            aria-selected={active === items.length}
            className="search__suggestion search__suggestion--all"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => search(trimmed)}
          >
            <Search size={18} aria-hidden="true" />
            {t('search.allResults', { q: trimmed })}
          </li>
        )}
      </ul>
      <p className="visually-hidden" aria-live="polite">
        {open && trimmed.length >= MIN_LENGTH && items.length > 0
          ? tc('search.suggestionsCount', items.length)
          : ''}
      </p>
    </form>
  )
}
