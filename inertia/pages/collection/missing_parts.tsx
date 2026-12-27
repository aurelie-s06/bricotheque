import { Link } from '@adonisjs/inertia/react'
import { Download } from 'lucide-react'
import { type Data } from '@generated/data'
import AppLayout from '~/layouts/app'
import Seo from '~/components/seo'
import Breadcrumb from '~/components/breadcrumb'
import SetImage from '~/components/set_image'
import ExternalLink from '~/components/external_link'
import { type InertiaProps } from '~/types'
import { useI18n } from '~/i18n'
import { displaySetNum } from '~/lib/set_number'

type Props = InertiaProps<{
  sets: Data.BrickSet[]
  missing: Record<string, number>
  total: number
  lines: number
  skipped: number
}>

const BRICKLINK_UPLOAD = 'https://www.bricklink.com/v2/wanted/upload.page'

/** Missing parts of every set of the collection, exported in one list */
export default function MissingParts({ sets, missing, total, lines, skipped }: Props) {
  const { t, tc, itemName } = useI18n()

  return (
    <>
      <Seo noindex title={t('missingParts.title')} description={t('missingParts.lead')} />
      <Breadcrumb
        items={[
          { name: t('breadcrumb.home'), url: '/' },
          { name: t('dashboard.title'), url: '/tableau-de-bord' },
          { name: t('missingParts.title') },
        ]}
      />
      <div className="page-header">
        <h1>{t('missingParts.title')}</h1>
        <p className="text-muted">{t('missingParts.lead')}</p>
      </div>

      {sets.length > 0 ? (
        <>
          <div className="missing-parts__summary">
            <p>
              <strong>{tc('missingParts.summary', total)}</strong> {tc('missingParts.lines', lines)}
            </p>
            {skipped > 0 && <p className="text-muted">{tc('missingParts.skipped', skipped)}</p>}
            <p>
              <a className="btn" href="/ma-collection/pieces-manquantes/bricklink" download>
                <Download size={18} aria-hidden="true" /> {t('missingParts.exportAll')}
              </a>
            </p>
            <p className="text-muted">
              {t('parts.howTo')}{' '}
              <ExternalLink href={BRICKLINK_UPLOAD} lang="en">
                {t('parts.howToLink')}
              </ExternalLink>
            </p>
          </div>

          <ul className="missing-parts__list">
            {sets.map((set) => {
              const name = `${displaySetNum(set.setNum)} ${itemName(set)}`
              return (
                <li key={set.id} className="missing-parts__item">
                  <SetImage src={set.imgUrl} alt="" className="missing-parts__image" thumb />
                  <div>
                    <h2 className="missing-parts__name">
                      <Link href={set.url}>{name}</Link>
                    </h2>
                    <p className="text-muted">{tc('missingParts.set', missing[set.id] ?? 0)}</p>
                  </div>
                  <Link
                    href={`${set.url}/pieces`}
                    className="btn btn--secondary btn--sm"
                    aria-label={t('missingParts.editLabel', { name })}
                  >
                    {t('missingParts.edit')}
                  </Link>
                </li>
              )
            })}
          </ul>
        </>
      ) : (
        <p className="empty-state">{t('missingParts.none')}</p>
      )}
    </>
  )
}

MissingParts.layout = [AppLayout]
