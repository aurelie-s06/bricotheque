import { Link } from '@adonisjs/inertia/react'
import { useI18n } from '~/i18n'

export type DonutSlice = {
  key: string
  label: string
  value: number
  /** CSS colour of the slice and of its legend brick */
  color: string
  /** Collection filtered on this slice */
  url?: string
}

/** Circle of the ring: radius and length (stroke drawn along it) */
const RADIUS = 70
const LENGTH = 2 * Math.PI * RADIUS
/** Gap between two slices, along the ring */
const GAP = 3

/**
 * Ring chart: one coloured slice per value, the total in the middle, and a
 * legend of bricks with the number and the share of each. The legend says it
 * all in words: the ring itself is decorative (aria-hidden). Empty slices are
 * left out.
 */
export default function DonutChart({
  title,
  totalLabel,
  slices,
}: {
  title: string
  /** Under the total, in the middle: "sets" */
  totalLabel: (count: number) => string
  slices: DonutSlice[]
}) {
  const { formatNumber } = useI18n()
  const shown = slices.filter((slice) => slice.value > 0)
  const total = shown.reduce((sum, slice) => sum + slice.value, 0)
  const gap = shown.length > 1 ? GAP : 0

  // Each slice starts where the ones before it end
  const arcs = shown.map((slice, index) => {
    const before = shown.slice(0, index).reduce((sum, other) => sum + other.value, 0)
    const length = (slice.value / total) * LENGTH
    return { ...slice, dash: Math.max(0.5, length - gap), offset: (before / total) * LENGTH }
  })
  const percent = (value: number) => Math.round((value / total) * 100)

  return (
    <figure className="donut">
      <div className="donut__ring">
        <svg viewBox="0 0 180 180" aria-hidden="true" focusable="false">
          <circle className="donut__track" cx="90" cy="90" r={RADIUS} />
          {arcs.map((arc) => (
            <circle
              key={arc.key}
              className="donut__slice"
              cx="90"
              cy="90"
              r={RADIUS}
              stroke={arc.color}
              strokeDasharray={`${arc.dash} ${LENGTH - arc.dash}`}
              strokeDashoffset={-arc.offset}
            >
              <title>{`${arc.label} : ${formatNumber(arc.value)} (${percent(arc.value)} %)`}</title>
            </circle>
          ))}
        </svg>
        <p className="donut__total" aria-hidden="true">
          <span className="donut__total-value">{formatNumber(total)}</span>
          <span className="donut__total-label">{totalLabel(total)}</span>
        </p>
      </div>
      <figcaption className="visually-hidden">{title}</figcaption>
      <ul className="donut__legend">
        {shown.map((slice) => (
          <li key={slice.key} className="donut__item">
            <span
              className="donut__swatch"
              style={{ '--swatch': slice.color } as React.CSSProperties}
              aria-hidden="true"
            />
            <span className="donut__label">
              {slice.url ? <Link href={slice.url}>{slice.label}</Link> : slice.label}
            </span>
            <span className="donut__count">{formatNumber(slice.value)}</span>
            <span className="donut__percent">{percent(slice.value)} %</span>
          </li>
        ))}
      </ul>
    </figure>
  )
}
