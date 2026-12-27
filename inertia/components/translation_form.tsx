import { useRef } from 'react'
import { Form, Link } from '@adonisjs/inertia/react'
import { Check, Copy } from 'lucide-react'
import { displaySetNum } from '~/lib/set_number'
import { notify } from '~/lib/notify'
import { useI18n, type MessageKey } from '~/i18n'

export type TranslationItem = {
  id: number
  setNum: string
  name: string
  /** French name ('' when not translated yet) */
  nameFr: string
  url: string
  description: string
  descriptionFr: string
  translatedAt: string | null
  /** Differences of layout with the English text */
  issues: string[]
  /** Layout accepted by hand for these exact texts */
  accepted: boolean
  /** English text corrected by hand: Brickset no longer replaces it */
  englishLocked: boolean
}

/**
 * One set: the English text on the left and the French one on the right,
 * both editable and saved with one button. A translation reported "to
 * check" can also be accepted as it is.
 */
export default function TranslationForm({ item }: { item: TranslationItem }) {
  const { t, formatDateTime } = useI18n()
  const fieldId = `translation-${item.id}`
  const english = useRef<HTMLTextAreaElement>(null)

  /** Copies the whole English text at once, to paste it into a translator */
  async function copyEnglish() {
    try {
      await navigator.clipboard.writeText(english.current?.value ?? item.description)
      notify(t('admin.translations.copied'))
    } catch {
      notify(t('admin.translations.copyFailed'), 'error')
    }
  }

  return (
    <article className="admin-section translation" aria-labelledby={`${fieldId}-title`}>
      <h2 className="translation__title brick-title" id={`${fieldId}-title`}>
        <Link href={item.url}>
          {displaySetNum(item.setNum)} {item.nameFr || item.name}
        </Link>
        {item.descriptionFr && (
          <span className="translation__done">
            {' · '}
            {item.translatedAt
              ? t('admin.translations.doneOn', { date: formatDateTime(item.translatedAt) ?? '' })
              : t('admin.translations.isDone')}
          </span>
        )}
      </h2>
      {item.nameFr && (
        <p className="translation__original" lang="en">
          {item.name}
        </p>
      )}

      {item.issues.length > 0 && (
        <div className="translation__issues">
          <p>
            <strong>{t('admin.translations.issues')}</strong>
          </p>
          <ul>
            {item.issues.map((issue) => (
              <li key={issue}>{t(`admin.translations.issue.${issue}` as MessageKey)}</li>
            ))}
          </ul>
          <Form
            route="admin.translations.accept"
            routeParams={{ id: item.id }}
            options={{ preserveScroll: true }}
            className="translation__accept"
          >
            {({ processing }) => (
              <>
                <p>{t('admin.translations.acceptHint')}</p>
                <button type="submit" className="btn btn--secondary btn--sm" disabled={processing}>
                  <Check size={16} aria-hidden="true" /> {t('admin.translations.accept')}
                  <span className="visually-hidden"> {item.name}</span>
                </button>
              </>
            )}
          </Form>
        </div>
      )}
      {item.accepted && <p className="text-muted">{t('admin.translations.acceptedNote')}</p>}

      <Form
        route="admin.translations.update"
        routeParams={{ id: item.id }}
        className="translation__form"
        options={{ preserveScroll: true }}
      >
        {({ processing, errors: formErrors }) => {
          const errors = formErrors as Record<string, string | undefined>
          return (
            <>
              <div className="translation__field translation__name">
                <label className="field__label" htmlFor={`${fieldId}-name`}>
                  {t('admin.translations.nameFr')}
                </label>
                <p className="field__hint" id={`${fieldId}-name-hint`}>
                  {t('admin.translations.nameFrHint', { name: item.name })}
                </p>
                <input
                  id={`${fieldId}-name`}
                  name="nameFr"
                  type="text"
                  maxLength={255}
                  className="field__input"
                  defaultValue={item.nameFr}
                  aria-describedby={`${fieldId}-name-hint`}
                />
              </div>
              <div className="translation__columns">
                <div className="translation__field">
                  <div className="translation__label-row">
                    <label className="field__label" htmlFor={`${fieldId}-en`}>
                      {t('admin.translations.english')}
                    </label>
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      onClick={copyEnglish}
                      aria-describedby={`${fieldId}-title`}
                    >
                      <Copy size={16} aria-hidden="true" /> {t('admin.translations.copy')}
                    </button>
                  </div>
                  <p className="field__hint" id={`${fieldId}-en-hint`}>
                    {t(
                      item.englishLocked
                        ? 'admin.translations.englishLocked'
                        : 'admin.translations.englishHint'
                    )}
                  </p>
                  <textarea
                    ref={english}
                    id={`${fieldId}-en`}
                    name="description"
                    lang="en"
                    required
                    maxLength={20000}
                    className="field__input translation__textarea"
                    rows={8}
                    defaultValue={item.description}
                    aria-invalid={errors.description ? 'true' : undefined}
                    aria-describedby={`${fieldId}-en-hint${errors.description ? ` ${fieldId}-en-error` : ''}`}
                  />
                  {errors.description && (
                    <p className="field__error" id={`${fieldId}-en-error`}>
                      {errors.description}
                    </p>
                  )}
                </div>
                <div className="translation__field">
                  <label className="field__label" htmlFor={fieldId}>
                    {t('admin.translations.french')}
                  </label>
                  <p className="field__hint" id={`${fieldId}-hint`}>
                    {t('admin.translations.frenchHint')}
                  </p>
                  <textarea
                    id={fieldId}
                    name="descriptionFr"
                    maxLength={20000}
                    className="field__input translation__textarea"
                    rows={8}
                    defaultValue={item.descriptionFr}
                    aria-describedby={`${fieldId}-hint`}
                  />
                </div>
              </div>
              <div>
                <button type="submit" className="btn" disabled={processing}>
                  {processing ? t('form.saving') : t('admin.translations.save')}
                  <span className="visually-hidden"> {item.name}</span>
                </button>
              </div>
            </>
          )
        }}
      </Form>
    </article>
  )
}
