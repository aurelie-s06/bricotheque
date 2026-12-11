import { Head, usePage } from '@inertiajs/react'
import { useI18n } from '~/i18n'

/** Picture of the sharing previews when the page has none of its own */
const DEFAULT_IMAGE = '/icon-512.png'

/**
 * Canonical address of the page: the path, plus the page number of the
 * lists (filters and sorting are variants of the same page)
 */
function canonicalPath(url: string) {
  const [path, query] = url.split('?')
  const page = Number(new URLSearchParams(query).get('page'))
  return page > 1 ? `${path}?page=${page}` : path
}

/**
 * Head of the page, in the visitor's language: <title> ("… – Bricothèque"),
 * meta description, canonical link and sharing previews (Open Graph).
 * Private pages (account, collection…) get noindex.
 */
export default function Seo({
  title,
  description,
  image,
  noindex = false,
  type = 'website',
}: {
  title?: string
  description?: string
  /** Picture of the sharing preview (set, minifig…) */
  image?: string | null
  noindex?: boolean
  type?: 'website' | 'article'
}) {
  const { t, locale } = useI18n()
  const { url, props } = usePage()
  const site = props.siteUrl
  const fullTitle = title ? `${title} – Bricothèque` : t('site.defaultTitle')
  const text = description ?? t('site.defaultDescription')
  const pageUrl = `${site}${canonicalPath(url)}`
  const picture = image || DEFAULT_IMAGE
  const pictureUrl = picture.startsWith('/') ? `${site}${picture}` : picture

  // Inertia uses head-key to deduplicate the tags between pages
  /* eslint-disable react/no-unknown-property */
  return (
    <Head title={fullTitle}>
      <meta head-key="description" name="description" content={text} />
      {noindex ? (
        <meta head-key="robots" name="robots" content="noindex, nofollow" />
      ) : (
        <link head-key="canonical" rel="canonical" href={pageUrl} />
      )}
      <meta head-key="og:site_name" property="og:site_name" content="Bricothèque" />
      <meta head-key="og:type" property="og:type" content={type} />
      <meta head-key="og:title" property="og:title" content={title ?? fullTitle} />
      <meta head-key="og:description" property="og:description" content={text} />
      <meta head-key="og:url" property="og:url" content={pageUrl} />
      <meta head-key="og:image" property="og:image" content={pictureUrl} />
      <meta
        head-key="og:locale"
        property="og:locale"
        content={locale === 'en' ? 'en_GB' : 'fr_FR'}
      />
      <meta
        head-key="twitter:card"
        name="twitter:card"
        content={image ? 'summary_large_image' : 'summary'}
      />
    </Head>
  )
  /* eslint-enable react/no-unknown-property */
}

/** Structured data (schema.org) of the page, read by the search engines */
export function JsonLd({ id, data }: { id: string; data: Record<string, unknown> }) {
  // "</" would close the script element: escaped
  const json = JSON.stringify({ '@context': 'https://schema.org', ...data }).replace(
    /</g,
    '\\u003c'
  )
  return (
    <Head>
      <script
        // eslint-disable-next-line react/no-unknown-property
        head-key={`ld-${id}`}
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: json }}
      />
    </Head>
  )
}
