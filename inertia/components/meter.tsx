/** A quota (or a progress): label, bar, percentage; a quota bar turns yellow then red near the end */
export default function Meter({
  value,
  max,
  label,
  quota = false,
}: {
  value: number
  max: number
  label: string
  quota?: boolean
}) {
  const percent = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0
  const tone = !quota ? 'progress' : percent >= 90 ? 'error' : percent >= 70 ? 'warning' : 'ok'
  return (
    <div className={`health-meter health-meter--${tone}`}>
      <p className="health-meter__label">
        <span>{label}</span>
        <strong className="health-meter__percent">{percent} %</strong>
      </p>
      <div className="health-meter__track" aria-hidden="true">
        <div className="health-meter__bar" style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}
