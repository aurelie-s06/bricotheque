import SearchForm from '~/components/search_form'

/**
 * The header search, always shown: next to the logo on a phone, at the right of the
 * sections on a computer.
 */
export default function HeaderSearch({ query }: { query: string }) {
  return (
    <div className="site-header__search">
      <SearchForm key={query} defaultValue={query} compact />
    </div>
  )
}
