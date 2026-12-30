import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useI18n } from '~/i18n'

export type TranslationDay = {
  day: string
  descriptions: number
  setNames: number
  minifigNames: number
}

type SeriesKey = 'descriptions' | 'setNames' | 'minifigNames'

/** The three kinds of translations, one chart each, with their colour */
const SERIES: { key: SeriesKey; color: string }[] = [
  { key: 'descriptions', color: 'var(--brick-red)' },
  { key: 'setNames', color: 'var(--brick-blue)' },
  { key: 'minifigNames', color: '#a35f0a' },
]

/** Drawing area (the SVG scales to the width of the card) */
const WIDTH = 960
const HEIGHT = 300
const PAD = { top: 20, right: 20, bottom: 34, left: 52 }
const PLOT_W = WIDTH - PAD.left - PAD.right
const PLOT_H = HEIGHT - PAD.top - PAD.bottom
/** Length of the move from one chart to the other */
const DURATION = 650

/** A round step for the grid: 1, 2, 5, 10, 20, 50… */
function niceStep(max: number) {
  const rough = Math.max(1, max / 4)
  const power = 10 ** Math.floor(Math.log10(rough))
  return [1, 2, 5, 10].find((factor) => factor * power >= rough)! * power
}

/** Top of the scale: the highest day rounded up to the grid */
const topOf = (values: number[]) => {
  const highest = Math.max(1, ...values)
  const step = niceStep(highest)
  return Math.ceil(highest / step) * step
}

const easeInOut = (time: number) => (time < 0.5 ? 4 * time ** 3 : 1 - (-2 * time + 2) ** 3 / 2)

/**
 * Numbers that glide from their old values to the new ones (the values of
 * the days, then the top of the scale). Starts from zero once in the browser;
 * no movement for those who asked for less motion.
 */
function useGliding(target: number[]) {
  // Flat at first: the curve rises once the page is shown
  const [shown, setShown] = useState(() => target.map(() => 0))
  const from = useRef<number[] | null>(null)
  const key = target.join(',')

  useEffect(() => {
    const start = from.current ?? target.map(() => 0)
    // Less motion asked: straight to the end
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : DURATION
    let frame = 0
    const began = performance.now()
    const step = (now: number) => {
      const progress = duration > 0 ? Math.min(1, (now - began) / duration) : 1
      const eased = easeInOut(progress)
      const current = target.map((value, index) => start[index] + (value - start[index]) * eased)
      from.current = current
      setShown(current)
      if (progress < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
    // The target is followed through its values
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return shown
}

/** Smooth curve through the points that never goes above or below them (monotone) */
function smoothPath(points: { x: number; y: number }[]) {
  if (points.length < 2) return ''
  const slopes = points.slice(0, -1).map((point, index) => {
    const next = points[index + 1]
    return (next.y - point.y) / (next.x - point.x)
  })
  const tangents = points.map((_, index) => {
    if (index === 0) return slopes[0]
    if (index === points.length - 1) return slopes[slopes.length - 1]
    const before = slopes[index - 1]
    const after = slopes[index]
    if (before * after <= 0) return 0
    // Kept gentle enough not to go past the points (Fritsch–Carlson)
    const mean = (before + after) / 2
    const limit = 3 * Math.min(Math.abs(before), Math.abs(after))
    return Math.sign(mean) * Math.min(Math.abs(mean), limit)
  })
  let path = `M${points[0].x},${points[0].y}`
  for (let index = 0; index < points.length - 1; index++) {
    const point = points[index]
    const next = points[index + 1]
    const third = (next.x - point.x) / 3
    path +=
      ` C${point.x + third},${point.y + tangents[index] * third}` +
      ` ${next.x - third},${next.y - tangents[index + 1] * third}` +
      ` ${next.x},${next.y}`
  }
  return path
}

/**
 * Translations of each of the last 30 days, one kind at a time (descriptions,
 * set names, minifig names): a smooth curve that glides from one kind to the
 * other, the figures of a day in a bubble under the pointer. The drawing is
 * decorative, a hidden table gives the figures.
 */
export default function TranslationsChart({ days }: { days: TranslationDay[] }) {
  const { t, locale, formatNumber } = useI18n()
  const [current, setCurrent] = useState<SeriesKey>('descriptions')
  const [hovered, setHovered] = useState<number | null>(null)
  // Place of the line under the choice, measured in the browser
  const switchRef = useRef<HTMLDivElement>(null)
  const [underline, setUnderline] = useState<{ left: number; width: number } | null>(null)
  useLayoutEffect(() => {
    const measure = () => {
      const chosen = switchRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]')
      if (chosen) setUnderline({ left: chosen.offsetLeft, width: chosen.offsetWidth })
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [current])
  const dayFormat = new Intl.DateTimeFormat(locale === 'fr' ? 'fr-FR' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
  const label = (day: string) => dayFormat.format(new Date(`${day}T12:00:00Z`))
  const labels: Record<SeriesKey, string> = {
    descriptions: t('admin.health.perDayDescriptions'),
    setNames: t('admin.health.perDaySetNames'),
    minifigNames: t('admin.health.perDayMinifigNames'),
  }
  const color = SERIES.find((series) => series.key === current)!.color
  const values = days.map((day) => day[current])
  const sumOf = (key: SeriesKey) => days.reduce((sum, day) => sum + day[key], 0)
  const total = sumOf(current)
  const bestIndex = values.reduce((best, value, index) => (value > values[best] ? index : best), 0)

  // The values and the top of the scale glide together
  const glided = useGliding([...values, topOf(values)])
  const top = glided[glided.length - 1]
  const shownValues = glided.slice(0, -1)

  if (SERIES.every(({ key }) => sumOf(key) === 0)) {
    return <p className="text-muted">{t('admin.health.perDayEmpty')}</p>
  }

  const step = niceStep(topOf(values))
  const grid = Array.from({ length: Math.round(topOf(values) / step) + 1 }, (_, i) => i * step)
  const x = (index: number) => PAD.left + (index / Math.max(1, days.length - 1)) * PLOT_W
  const y = (value: number) => PAD.top + PLOT_H - (value / Math.max(1, top)) * PLOT_H
  const points = shownValues.map((value, index) => ({ x: x(index), y: y(value) }))
  const line = smoothPath(points)
  const column = PLOT_W / Math.max(1, days.length - 1)

  return (
    <figure className="translations-chart" style={{ '--line-color': color } as React.CSSProperties}>
      {/* One choice out of three: a coloured line slides under the one chosen */}
      <div
        ref={switchRef}
        className="translations-chart__switch"
        role="group"
        aria-label={t('admin.health.perDayFilter')}
      >
        {SERIES.map((series) => (
          <button
            key={series.key}
            type="button"
            className="translations-chart__choice"
            aria-pressed={series.key === current}
            onClick={() => setCurrent(series.key)}
          >
            {labels[series.key]}
            <span className="translations-chart__choice-count">
              {formatNumber(sumOf(series.key))}
            </span>
          </button>
        ))}
        <span
          className="translations-chart__underline"
          style={underline ?? undefined}
          aria-hidden="true"
        />
      </div>

      <ul className="translations-chart__figures" aria-live="polite">
        <li>
          <span className="translations-chart__big">{formatNumber(total)}</span>
          <span className="text-muted">{t('admin.health.perDayTotal')}</span>
        </li>
        <li>
          <span className="translations-chart__big">
            {formatNumber(Math.round(total / days.length))}
          </span>
          <span className="text-muted">{t('admin.health.perDayAverage')}</span>
        </li>
        {total > 0 && (
          <li>
            <span className="translations-chart__big">{formatNumber(values[bestIndex])}</span>
            <span className="text-muted">
              {t('admin.health.perDayBest', { day: label(days[bestIndex].day) })}
            </span>
          </li>
        )}
      </ul>

      <div className="translations-chart__scroll">
        <div className="translations-chart__canvas" onMouseLeave={() => setHovered(null)}>
          <svg
            className="translations-chart__svg"
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            aria-hidden="true"
            focusable="false"
          >
            {grid.map((value) => (
              <g key={value}>
                <line
                  className="translations-chart__grid"
                  x1={PAD.left}
                  x2={WIDTH - PAD.right}
                  y1={y(value)}
                  y2={y(value)}
                />
                <text className="translations-chart__tick" x={PAD.left - 10} y={y(value) + 4}>
                  {formatNumber(value)}
                </text>
              </g>
            ))}
            {days.map((day, index) =>
              index % 5 === 0 || index === days.length - 1 ? (
                <text
                  key={day.day}
                  className="translations-chart__date"
                  x={x(index)}
                  y={HEIGHT - 10}
                >
                  {label(day.day)}
                </text>
              ) : null
            )}
            <g className="translations-chart__series">
              <path className="translations-chart__line" d={line} />
              {hovered !== null && (
                <>
                  <line
                    className="translations-chart__guide"
                    x1={x(hovered)}
                    x2={x(hovered)}
                    y1={PAD.top}
                    y2={PAD.top + PLOT_H}
                  />
                  <circle
                    className="translations-chart__point"
                    cx={x(hovered)}
                    cy={y(shownValues[hovered])}
                    r={6}
                  />
                </>
              )}
            </g>
            {/* One invisible column per day catches the pointer */}
            {days.map((day, index) => (
              <rect
                key={day.day}
                className="translations-chart__hit"
                x={x(index) - column / 2}
                y={PAD.top}
                width={column}
                height={PLOT_H}
                onMouseEnter={() => setHovered(index)}
              />
            ))}
          </svg>
          <div
            className={`translations-chart__bubble${
              hovered === null ? '' : ' translations-chart__bubble--shown'
            }${hovered !== null && hovered > days.length * 0.7 ? ' translations-chart__bubble--left' : ''}`}
            style={{ left: `${(x(hovered ?? 0) / WIDTH) * 100}%` }}
            aria-hidden="true"
          >
            {hovered !== null && (
              <>
                <strong>{label(days[hovered].day)}</strong>
                <span className="translations-chart__bubble-row">
                  <span
                    className="translations-chart__dot"
                    style={{ '--swatch': color } as React.CSSProperties}
                  />
                  {labels[current]}
                  <strong>{formatNumber(values[hovered])}</strong>
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      <table className="visually-hidden">
        <caption>
          {t('admin.health.perDayTitle')} · {labels[current]}
        </caption>
        <thead>
          <tr>
            <th scope="col">{t('admin.health.historyDay')}</th>
            <th scope="col">{labels[current]}</th>
          </tr>
        </thead>
        <tbody>
          {days
            .filter((day) => day[current] > 0)
            .map((day) => (
              <tr key={day.day}>
                <th scope="row">{label(day.day)}</th>
                <td>{formatNumber(day[current])}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </figure>
  )
}
