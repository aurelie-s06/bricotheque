import { Form } from '@adonisjs/inertia/react'
import { Hammer, Package } from 'lucide-react'
import { PillGroup } from '~/components/filter_bar'
import FormField from '~/components/form_field'
import RequiredNotice from '~/components/required_notice'
import { useI18n } from '~/i18n'

const CONDITIONS = ['in_box', 'sealed', 'partial'] as const

export const BUILD_STATUSES = ['todo', 'building', 'done'] as const
export type BuildStatus = (typeof BUILD_STATUSES)[number]

export type SetEntry = {
  quantity: number
  condition: string | null
  buildStatus: BuildStatus | null
  buildStep: number | null
  buildNote: string | null
  buildStartedAt: string | null
  buildFinishedAt: string | null
  /** Parts marked as missing in the parts list */
  missingParts?: number
}

/** Whole days between two ISO dates (the day it began counts) */
const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1

/**
 * "In my collection" section of a set page, only for an owned set: my copy
 * (quantity, condition) and my build, side by side on a wide screen.
 */
export function SetCollectionPanel({
  setId,
  entry,
  hasMinifigs,
}: {
  setId: number
  entry: SetEntry
  hasMinifigs: boolean
}) {
  const { t } = useI18n()
  return (
    <section className="owned-panel" aria-labelledby="owned-title">
      <h2 id="owned-title" className="brick-title brick-title--green">
        <span>{t('details.title')}</span>
      </h2>
      <div className="owned-panel__parts">
        <CopyPart setId={setId} entry={entry} hasMinifigs={hasMinifigs} />
        <BuildPart setId={setId} entry={entry} />
      </div>
    </section>
  )
}

/** My copy: quantity and condition, and the minifigs of the set */
function CopyPart({
  setId,
  entry,
  hasMinifigs,
}: {
  setId: number
  entry: SetEntry
  hasMinifigs: boolean
}) {
  const { t } = useI18n()
  return (
    <div className="owned-panel__part">
      <h3 className="owned-panel__title">
        <Package size={20} aria-hidden="true" /> {t('details.copy')}
      </h3>
      <Form route="collection.set_details" routeParams={{ id: setId }} className="details-form">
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
              <div className="field">
                <label className="field__label" htmlFor="condition">
                  {t('details.condition')}
                </label>
                <select
                  className="field__input"
                  id="condition"
                  name="condition"
                  defaultValue={entry.condition ?? ''}
                  aria-invalid={errors.condition ? 'true' : undefined}
                >
                  <option value="">{t('details.noCondition')}</option>
                  {CONDITIONS.map((condition) => (
                    <option key={condition} value={condition}>
                      {t(`condition.${condition}`)}
                    </option>
                  ))}
                </select>
                {errors.condition && <p className="field__error">{errors.condition}</p>}
              </div>
            </div>
            <div className="form-actions details-form__actions">
              <button type="submit" className="btn btn--secondary" disabled={processing}>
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
    </div>
  )
}

/**
 * My build: a coloured brick says where it is, then the form (status, bag
 * or step while building, personal note folded when empty).
 */
function BuildPart({ setId, entry }: { setId: number; entry: SetEntry }) {
  const { t, tc, tn, dateNode } = useI18n()
  const { buildStatus, buildStartedAt, buildFinishedAt, buildStep } = entry
  // Latest date of the date fields (the server checks it too)
  const today = new Date().toISOString().slice(0, 10)
  // The status is already in the buttons: the brick only tells what they don't
  const facts =
    buildStatus === 'done' && buildFinishedAt
      ? [
          tn('build.finishedOn', { date: dateNode(buildFinishedAt) }),
          buildStartedAt ? tc('build.days', daysBetween(buildStartedAt, buildFinishedAt)) : null,
        ]
      : buildStatus === 'building' && buildStartedAt
        ? [
            tn('build.startedOn', { date: dateNode(buildStartedAt) }),
            buildStep ? t('build.stepShort', { step: buildStep }) : null,
          ]
        : []
  const shown = facts.filter(Boolean)
  return (
    <div className="owned-panel__part">
      <h3 className="owned-panel__title">
        <Hammer size={20} aria-hidden="true" /> {t('build.title')}
      </h3>
      {shown.length > 0 && (
        <p className={`brick build-badge build-badge--${buildStatus}`}>
          {shown.map((fact, index) => (
            <span key={index}>
              {index > 0 && ' · '}
              {fact}
            </span>
          ))}
        </p>
      )}
      <Form
        route="collection.set_build"
        routeParams={{ id: setId }}
        className="details-form build-form"
      >
        {({ errors, processing }) => (
          <>
            <PillGroup
              name="buildStatus"
              legend={t('build.status')}
              value={buildStatus ?? ''}
              options={[
                { value: '', label: t('build.notTracked') },
                ...BUILD_STATUSES.map((status) => ({
                  value: status,
                  label: t(`build.${status}`),
                })),
              ]}
            />
            {errors.buildStatus && <p className="field__error">{errors.buildStatus}</p>}
            {/* Only useful while building: hidden for the other statuses (CSS) */}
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
            {/* Dates: started (building or built), finished (built). Empty: unknown */}
            <div className="details-form__row build-form__dates">
              <div className="build-form__started">
                <FormField
                  name="buildStartedAt"
                  type="date"
                  label={t('build.startedLabel')}
                  max={today}
                  defaultValue={entry.buildStartedAt ?? ''}
                  error={errors.buildStartedAt}
                />
              </div>
              <div className="build-form__finished">
                <FormField
                  name="buildFinishedAt"
                  type="date"
                  label={t('build.finishedLabel')}
                  max={today}
                  defaultValue={entry.buildFinishedAt ?? ''}
                  error={errors.buildFinishedAt}
                />
              </div>
            </div>
            <p className="field__hint build-form__dates-hint">{t('build.datesHint')}</p>
            <details
              className="build-form__note"
              open={Boolean(entry.buildNote || errors.buildNote)}
            >
              <summary>{entry.buildNote ? t('build.note') : t('build.addNote')}</summary>
              <div className="field">
                <label className="visually-hidden" htmlFor="buildNote">
                  {t('build.note')}
                </label>
                <p className="field__hint" id="buildNote-hint">
                  {t('build.noteHint')}
                </p>
                <textarea
                  className="field__input"
                  id="buildNote"
                  name="buildNote"
                  maxLength={2000}
                  defaultValue={entry.buildNote ?? ''}
                  aria-describedby={
                    errors.buildNote ? 'buildNote-hint buildNote-error' : 'buildNote-hint'
                  }
                  aria-invalid={errors.buildNote ? 'true' : undefined}
                />
                {errors.buildNote && (
                  <p className="field__error" id="buildNote-error">
                    {errors.buildNote}
                  </p>
                )}
              </div>
            </details>
            <div className="form-actions details-form__actions">
              <button type="submit" className="btn" disabled={processing}>
                {processing ? t('form.saving') : t('build.save')}
              </button>
            </div>
          </>
        )}
      </Form>
    </div>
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
