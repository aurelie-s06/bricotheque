import { useState } from 'react'
import { useI18n } from '~/i18n'

export type TranslationDay = {
  day: string
  descriptions: number
  setNames: number
  minifigNames: number
}

type SeriesKey = 'descriptions' | 'setNames' | 'minifigNames'

/** The three kinds of translations, with the colour of their line */
const SERIES: { key: SeriesKey; color: string }[] = [
  { key: 'descriptions', color: 'var(--brick-red)' },
  { key: 'setNames', color: 'var(--brick-blue)' },
  { key: 'minifigNames', color: 'var(--brick-yellow-dark)' },
]

/** Drawing area (the SVG scales to the width of the card) */
const WIDTH = 960
const HEIGHT = 300
const PAD = { top: 30, right: 20, bottom: 34, left: 44 }
const PLOT_W = WIDTH - PAD.left - PAD.right
const PLOT_H = HEIGHT - PAD.top - PAD.bottom

/** A round step for the grid: 1, 2, 5, 10, 20, 50… */
function niceStep(max: number) {
  const rough = Math.max(1, max / 4)
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].find((factor) => factor * power >= rough)! * power
  return step
}

/**
 * Translations of each of the last 30 days: one line of points per kind
 * (descriptions, set names, minifig names); the figures of a day in a bubble
 * when the pointer is over it. Buttons show or hide each kind. The drawing is
 * decorative, a hidden table gives the figures of the kinds shown.
 */
export default function TranslationsChart({ days }: { days: TranslationDay[] }) {
  const { t, locale, formatNumber } = useI18n()
  const [shown, setShown] = useState<SeriesKey[]>(SERIES.map((series) => series.key))
  // Day under the pointer: its figures in a bubble
  const [hovered, setHovered] = useState<number | null>(null)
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
  const visible = SERIES.filter((series) => shown.includes(series.key))
  const total = (day: TranslationDay) => visible.reduce((sum, { key }) => sum + day[key], 0)
  const sumOf = (key: SeriesKey) => days.reduce((sum, day) => sum + day[key], 0)
  const grand = days.reduce((sum, day) => sum + total(day), 0)
  const best = days.reduce<TranslationDay | null>(
    (top, day) => (total(day) > 0 && (!top || total(day) > total(top)) ? day : top),
    null
  )

  if (SERIES.every(({ key }) => sumOf(key) === 0)) {
    return <p className="text-muted">{t('admin.health.perDayEmpty')}</p>
  }

  // Scale: the highest point of the kinds shown, rounded up to the grid
  const highest = Math.max(1, ...days.flatMap((day) => visible.map(({ key }) => day[key])))
  const step = niceStep(highest)
  const top = Math.ceil(highest / step) * step
  const grid = Array.from({ length: top / step + 1 }, (_, index) => index * step)
  const x = (index: number) =>
    PAD.left + (days.length > 1 ? (index / (days.length - 1)) * PLOT_W : 0)
  const y = (value: number) => PAD.top + PLOT_H - (value / top) * PLOT_H

  const toggle = (key: SeriesKey) =>
    setShown((current) =>
      current.includes(key)
        ? current.length > 1
          ? current.filter((other) => other !== key)
          : current
        : [...current, key]
    )

  return (
    <figure className="translations-chart">
      <div
        className="translations-chart__filters"
        role="group"
        aria-label={t('admin.health.perDayFilter')}
      >
        {SERIES.map(({ key, color }) => (
          <button
            key={key}
            type="button"
            className="translations-chart__filter"
            aria-pressed={shown.includes(key)}
            style={{ '--swatch': color } as React.CSSProperties}
            onClick={() => toggle(key)}
          >
            <span className="translations-chart__dot" aria-hidden="true" />
            {labels[key]} · <strong>{formatNumber(sumOf(key))}</strong>
          </button>
        ))}
      </div>

      <ul className="translations-chart__figures">
        <li>
          <span className="translations-chart__big">{formatNumber(grand)}</span>
          <span className="text-muted">{t('admin.health.perDayTotal')}</span>
        </li>
        <li>
          <span className="translations-chart__big">
            {formatNumber(Math.round(grand / days.length))}
          </span>
          <span className="text-muted">{t('admin.health.perDayAverage')}</span>
        </li>
        {best && (
          <li>
            <span className="translations-chart__big">{formatNumber(total(best))}</span>
            <span className="text-muted">
              {t('admin.health.perDayBest', { day: label(best.day) })}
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
                <text className="translations-chart__tick" x={PAD.left - 8} y={y(value) + 4}>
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
            {hovered !== null && (
              <line
                className="translations-chart__guide"
                x1={x(hovered)}
                x2={x(hovered)}
                y1={PAD.top}
                y2={PAD.top + PLOT_H}
              />
            )}
            {visible.map(({ key, color }) => (
              <g key={key} style={{ color }}>
                <polyline
                  className="translations-chart__line"
                  points={days.map((day, index) => `${x(index)},${y(day[key])}`).join(' ')}
                />
                {days.map((day, index) =>
                  day[key] > 0 || index === hovered ? (
                    <circle
                      key={day.day}
                      className="translations-chart__point"
                      cx={x(index)}
                      cy={y(day[key])}
                      r={index === hovered ? 6 : 3.5}
                    />
                  ) : null
                )}
              </g>
            ))}
            {/* One invisible column per day catches the pointer */}
            {days.map((day, index) => (
              <rect
                key={day.day}
                className="translations-chart__hit"
                x={x(index) - PLOT_W / (days.length - 1) / 2}
                y={PAD.top}
                width={PLOT_W / (days.length - 1)}
                height={PLOT_H}
                onMouseEnter={() => setHovered(index)}
              />
            ))}
          </svg>
          {hovered !== null && (
            <div
              className={`translations-chart__bubble${
                hovered > days.length * 0.7 ? ' translations-chart__bubble--left' : ''
              }`}
              style={{ left: `${(x(hovered) / WIDTH) * 100}%` }}
              aria-hidden="true"
            >
              <strong>{label(days[hovered].day)}</strong>
              {visible.map(({ key, color }) => (
                <span key={key} className="translations-chart__bubble-row">
                  <span
                    className="translations-chart__dot"
                    style={{ '--swatch': color } as React.CSSProperties}
                  />
                  {labels[key]}
                  <strong>{formatNumber(days[hovered][key])}</strong>
                </span>
              ))}
              {visible.length > 1 && (
                <span className="translations-chart__bubble-row translations-chart__bubble-total">
                  {t('admin.health.perDayDayTotal')}
                  <strong>{formatNumber(total(days[hovered]))}</strong>
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      <table className="visually-hidden">
        <caption>{t('admin.health.perDayTitle')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('admin.health.historyDay')}</th>
            {visible.map(({ key }) => (
              <th key={key} scope="col">
                {labels[key]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {days
            .filter((day) => total(day) > 0)
            .map((day) => (
              <tr key={day.day}>
                <th scope="row">{label(day.day)}</th>
                {visible.map(({ key }) => (
                  <td key={key}>{formatNumber(day[key])}</td>
                ))}
              </tr>
            ))}
        </tbody>
      </table>
    </figure>
  )
}
