import { DateTime } from 'luxon'
import type UserSet from '#models/user_set'

export const BUILD_STATUSES = ['todo', 'building', 'done'] as const
export type BuildStatus = (typeof BUILD_STATUSES)[number]

/** A day of the form (the validator gives Luxon dates), at midnight UTC */
const asDay = (value: DateTime | undefined) =>
  value?.isValid ? DateTime.utc(value.year, value.month, value.day) : null

/**
 * Build tracking of an owned set. The dates are the ones of the form (empty:
 * unknown, e.g. a set built long ago). Today is only filled in when it is
 * true: the build starts now, or a build in progress ends now.
 * The bag or step reached only means something while building.
 */
export function applyBuild(
  entry: UserSet,
  data: {
    buildStatus?: BuildStatus
    buildStep?: number
    buildNote?: string
    buildStartedAt?: DateTime
    buildFinishedAt?: DateTime
  },
  now: DateTime = DateTime.utc()
) {
  const before = entry.buildStatus
  const status = data.buildStatus ?? null
  const today = now.startOf('day')
  const started = asDay(data.buildStartedAt)
  const finished = asDay(data.buildFinishedAt)

  entry.buildStatus = status
  entry.buildNote = data.buildNote || null
  entry.buildStep = status === 'building' ? (data.buildStep ?? null) : null

  if (status === 'building') {
    const starting = before !== 'building' && before !== 'done'
    entry.buildStartedAt = started ?? (starting ? today : null)
    entry.buildFinishedAt = null
  } else if (status === 'done') {
    entry.buildStartedAt = started
    entry.buildFinishedAt = finished ?? (before === 'building' ? today : null)
  } else {
    entry.buildStartedAt = null
    entry.buildFinishedAt = null
  }
  return entry
}
