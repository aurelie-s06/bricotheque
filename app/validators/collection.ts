import vine from '@vinejs/vine'
import { COMPLETENESS, SET_STATES } from '#services/set_state'

/** Build tracking: empty status = not tracked */
const buildFields = {
  buildStatus: vine.enum(['todo', 'building', 'done'] as const).optional(),
  buildStep: vine.number().withoutDecimals().range([1, 999]).optional(),
  buildNote: vine.string().trim().maxLength(2000).optional(),
  // Empty: unknown (a set built long ago)
  buildStartedAt: vine
    .date({ formats: ['YYYY-MM-DD'] })
    .beforeOrEqual('today')
    .optional(),
  buildFinishedAt: vine
    .date({ formats: ['YYYY-MM-DD'] })
    .beforeOrEqual('today')
    .afterOrSameAs('buildStartedAt')
    .optional(),
}

export const setDetailsValidator = vine.create({
  quantity: vine.number().withoutDecimals().range([1, 999]),
  condition: vine.enum(['in_box', 'sealed', 'partial'] as const).optional(),
})

export const setBuildValidator = vine.create(buildFields)

/** The whole "In my collection" form of a set page: quantity, state, complete or not, bag or step */
export const setEntryValidator = vine.create({
  quantity: vine.number().withoutDecimals().range([1, 999]),
  // One choice for the state of the set (empty: not filled in)
  state: vine.enum(SET_STATES).optional(),
  // Complete or not (empty: not filled in)
  complete: vine.enum(COMPLETENESS).optional(),
  buildStep: buildFields.buildStep,
})

export const minifigDetailsValidator = vine.create({
  quantity: vine.number().withoutDecimals().range([1, 999]),
})

export const preferencesValidator = vine.create({
  autoAddMinifigs: vine.boolean().optional(),
  wishlistAlerts: vine.boolean().optional(),
  newSetsAlerts: vine.boolean().optional(),
})

/** Quick add: set numbers separated by commas, spaces or new lines */
export const quickAddValidator = vine.create({
  numbers: vine.string().trim().minLength(1).maxLength(5000),
  status: vine.enum(['owned', 'wanted'] as const),
})

/** Missing parts of a set: set_part_id → count (0 removes the line) */
export const missingPartsValidator = vine.create({
  missing: vine.record(vine.number().withoutDecimals().range([0, 99_999])).optional(),
})

/** A missing part found or received: its number and Rebrickable colour */
export const foundPartValidator = vine.create({
  partNum: vine.string().trim().maxLength(60),
  colorId: vine.number().withoutDecimals().min(-1),
})
