import { Link } from '@adonisjs/inertia/react'
import { useI18n } from '~/i18n'

export type AdminFigure = { label: string; value: number; href?: string; hint?: string }

/** Figures of the back office as a brick wall; a brick with a link is clickable */
export default function AdminFigures({ figures }: { figures: AdminFigure[] }) {
  const { formatNumber } = useI18n()
  return (
    <dl className="brick-wall__row admin-figures">
      {figures.map(({ label, value, href, hint }) => (
        <div key={label} className={`brick${href ? ' admin-figures__clickable' : ''}`}>
          <dt>{label}</dt>
          <dd className="admin-figures__value">
            {href ? (
              <Link
                href={href}
                className="admin-figures__link"
                aria-label={`${formatNumber(value)} – ${label}`}
              >
                {formatNumber(value)}
              </Link>
            ) : (
              formatNumber(value)
            )}
          </dd>
          {hint && <dd>{hint}</dd>}
        </div>
      ))}
    </dl>
  )
}
