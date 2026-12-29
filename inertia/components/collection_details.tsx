import { Form, Link } from '@adonisjs/inertia/react'
import { Puzzle } from 'lucide-react'
import { PillGroup } from '~/components/filter_bar'
import FormField from '~/components/form_field'
import RequiredNotice from '~/components/required_notice'
import { useI18n } from '~/i18n'

export const BUILD_STATUSES = ['todo', 'building', 'done'] as const
export type BuildStatus = (typeof BUILD_STATUSES)[number]

/** One choice for the state of an owned set (same as app/services/set_state.ts) */
export const SET_STATES = ['sealed', 'todo', 'building', 'done', 'stored'] as const
export type SetState = (typeof SET_STATES)[number]

/** State shown for the condition and the build status of an entry */
export function stateOf(
  condition: string | null,
  buildStatus: BuildStatus | null | undefined
): SetState | null {
  if (buildStatus) return buildStatus
  if (condition === 'sealed') return 'sealed'
  if (condition === 'in_box') return 'stored'
  return null
}

export type SetEntry = {
  quantity: number
  condition: string | null
  buildStatus: BuildStatus | null
  buildStep: number | null
  /** Complete or not (empty: not filled in) */
  complete: boolean | null
  /** Parts marked as missing in the parts list */
  missingParts?: number
}

/**
 * "In my collection" section of a set page, only for an owned set: quantity,
 * one state (sealed, to build, being built, built, taken apart), the bag or
 * step while building, complete or not (not asked for a sealed set). One button.
 */
export function SetCollectionPanel({
  setId,
  entry,
  hasMinifigs,
  partsUrl,
}: {
  setId: number
  entry: SetEntry
  hasMinifigs: boolean
  /** Parts list of the set, to note the missing ones (none: no parts) */
  partsUrl?: string
}) {
  const { t, tc } = useI18n()
  const state = stateOf(entry.condition, entry.buildStatus)
  const missing = entry.missingParts ?? 0
  const completeness =
    entry.complete === true ? 'complete' : entry.complete === false ? 'incomplete' : ''

  return (
    <section className="owned-panel" aria-labelledby="owned-title">
      <h2 id="owned-title" className="brick-title brick-title--green">
        <span>{t('details.title')}</span>
      </h2>
      <Form
        route="collection.set_entry"
        routeParams={{ id: setId }}
        className="details-form owned-panel__form build-form"
        options={{ preserveScroll: true }}
      >
        {({ errors, processing }) => (
          <>
            <RequiredNotice />
            <PillGroup
              name="state"
              legend={t('details.state')}
              value={state ?? ''}
              options={[
                { value: '', label: t('details.noCondition') },
                ...SET_STATES.map((value) => ({ value, label: t(`state.${value}`) })),
              ]}
            />
            {errors.state && <p className="field__error">{errors.state}</p>}

            {/* Only useful while building: hidden for the other states (CSS) */}
            <div className="build-form__step">
              <FormField
                name="buildStep"
                type="number"
                label={t('build.step')}
                min={1}
                max={999}
                defaultValue={entry.buildStep ?? ''}
                error={errors.buildStep}
              />
            </div>
            <div className="details-form__row">
              <FormField
                name="quantity"
                type="number"
                label={t('details.quantity')}
                min={1}
                max={999}
                defaultValue={entry.quantity}
                required
                error={errors.quantity}
              />
            </div>

            {/* Complete or not: not asked for a sealed set (CSS) */}
            <div className="owned-panel__completeness">
              <PillGroup
                name="complete"
                legend={t('details.completeness')}
                value={completeness}
                options={[
                  { value: '', label: t('details.noCondition') },
                  { value: 'complete', label: t('details.complete') },
                  { value: 'incomplete', label: t('details.incomplete') },
                ]}
              />
              {errors.complete && <p className="field__error">{errors.complete}</p>}
              {partsUrl && (
                <p className="owned-panel__missing">
                  <Puzzle size={18} aria-hidden="true" />
                  <span>
                    {missing > 0 ? tc('details.missing', missing) : t('details.noMissing')}{' '}
                    <Link href={partsUrl}>
                      {missing > 0 ? t('details.seeMissing') : t('details.noteMissing')}
                    </Link>
                  </span>
                </p>
              )}
            </div>

            <div className="form-actions owned-panel__actions">
              <button type="submit" className="btn" disabled={processing}>
                {processing ? t('form.saving') : t('details.save')}
              </button>
            </div>
          </>
        )}
      </Form>
      {hasMinifigs && (
        <Form
          route="collection.add_set_minifigs"
          routeParams={{ id: setId }}
          className="details-form__minifigs"
        >
          {({ processing }) => (
            <button type="submit" className="btn btn--ghost btn--sm" disabled={processing}>
              {t('details.addSetMinifigs')}
            </button>
          )}
        </Form>
      )}
    </section>
  )
}

/**
 * "In my collection" panel of a minifig page: quantity.
 */
export function MinifigDetailsForm({
  minifigId,
  entry,
}: {
  minifigId: number
  entry: { quantity: number }
}) {
  const { t } = useI18n()
  return (
    <section className="card collection-details" aria-labelledby="details-title">
      <h2 id="details-title">{t('details.title')}</h2>
      <Form
        route="collection.minifig_details"
        routeParams={{ id: minifigId }}
        className="details-form"
      >
        {({ errors, processing }) => (
          <>
            <RequiredNotice />
            <div className="details-form__row">
              <FormField
                name="quantity"
                type="number"
                label={t('details.quantity')}
                min={1}
                max={999}
                defaultValue={entry.quantity}
                required
                error={errors.quantity}
              />
            </div>
            <div className="form-actions details-form__actions">
              <button type="submit" className="btn" disabled={processing}>
                {processing ? t('form.saving') : t('details.save')}
              </button>
            </div>
          </>
        )}
      </Form>
    </section>
  )
}
