import { Link } from '@adonisjs/inertia/react'
import { usePage } from '@inertiajs/react'
import { JsonLd } from '~/components/seo'
import { useI18n } from '~/i18n'

export type BreadcrumbItem = { name: string; url?: string }

/**
 * "Fil d'Ariane": the last item is the current page (no link).
 */
export default function Breadcrumb({ items }: { items: BreadcrumbItem[] }) {
  const { t } = useI18n()
  const { url, props } = usePage()
  const site = props.siteUrl
  return (
    <>
      {/* The same trail for the search engines (BreadcrumbList) */}
      <JsonLd
        id="breadcrumb"
        data={{
          '@type': 'BreadcrumbList',
          'itemListElement': items.map((item, index) => ({
            '@type': 'ListItem',
            'position': index + 1,
            'name': item.name,
            'item': `${site}${item.url ?? url.split('?')[0]}`,
          })),
        }}
      />
      <nav className="breadcrumb" aria-label={t('breadcrumb.label')}>
        <ol className="breadcrumb__list">
          {items.map((item, index) => {
            const isCurrent = index === items.length - 1
            return (
              <li key={`${item.name}-${index}`} className="breadcrumb__item">
                {isCurrent || !item.url ? (
                  <span aria-current={isCurrent ? 'page' : undefined}>{item.name}</span>
                ) : (
                  <Link href={item.url}>{item.name}</Link>
                )}
              </li>
            )
          })}
        </ol>
      </nav>
    </>
  )
}
