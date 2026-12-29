import type { BuildStatus } from '#services/build_tracking'

/**
 * State of an owned set, one choice for the visitor: still sealed, to build,
 * being built, built, or taken apart and put away. Stored in the two columns
 * condition and build_status. Whether it is complete is a second choice
 * (column complete), not asked for a sealed set.
 */
export const SET_STATES = ['sealed', 'todo', 'building', 'done', 'stored'] as const
export type SetState = (typeof SET_STATES)[number]

/** State shown for the two columns */
export function stateOf(
  condition: string | null,
  buildStatus: BuildStatus | null
): SetState | null {
  if (buildStatus) return buildStatus
  if (condition === 'sealed') return 'sealed'
  if (condition === 'in_box') return 'stored'
  return null
}

/** The two columns of a state chosen in the form (empty: not filled in) */
export function columnsOf(state: SetState | undefined): {
  condition: 'sealed' | 'in_box' | null
  buildStatus: BuildStatus | undefined
} {
  if (state === 'sealed') return { condition: 'sealed', buildStatus: undefined }
  if (state === 'stored') return { condition: 'in_box', buildStatus: undefined }
  return { condition: null, buildStatus: state }
}

export const COMPLETENESS = ['complete', 'incomplete'] as const
export type Completeness = (typeof COMPLETENESS)[number]

/** Column complete of the choice in the form (a sealed set: not asked) */
export function completeOf(state: SetState | undefined, choice: Completeness | undefined) {
  if (state === 'sealed' || !choice) return null
  return choice === 'complete'
}
