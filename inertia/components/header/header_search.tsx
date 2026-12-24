import { useEffect, useId, useRef, useState } from 'react'
import { router } from '@inertiajs/react'
import { Search, X } from 'lucide-react'
import SearchForm from '~/components/search_form'
import { urlFor } from '~/client'
import { useI18n } from '~/i18n'

/**
 * The header search. Large screens: always shown. Small screens: a magnifier that opens it
 * under the logo (without JavaScript the magnifier leads to the search page).
 */
export default function HeaderSearch({ query }: { query: string }) {
  const { t } = useI18n()
  const id = useId()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLAnchorElement>(null)

  useEffect(() => router.on('navigate', () => setOpen(false)), [])
  useEffect(() => {
    if (open) box.current?.querySelector('input')?.focus()
  }, [open])

  return (
    <>
      <a
        ref={toggle}
        href={urlFor('search')}
        className="icon-button search-toggle"
        aria-controls={id}
        aria-expanded={open}
        title={t('search.submit')}
        onClick={(event) => {
          event.preventDefault()
          setOpen((value) => !value)
        }}
      >
        {open ? <X size={20} aria-hidden="true" /> : <Search size={20} aria-hidden="true" />}
        <span className="visually-hidden">{t('search.submit')}</span>
      </a>
      <div
        id={id}
        ref={box}
        className={`site-header__search ${open ? 'site-header__search--open' : ''}`.trim()}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) {
            setOpen(false)
            toggle.current?.focus()
          }
        }}
      >
        <SearchForm key={query} defaultValue={query} compact />
      </div>
    </>
  )
}
