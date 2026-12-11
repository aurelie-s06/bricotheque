import { useState, type InputHTMLAttributes } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { useI18n } from '~/i18n'
import PasswordStrength from '~/components/password_strength'

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'name'> & {
  name: string
  label: string
  hint?: string
  error?: string
  /** Strength meter under a new password */
  strengthMeter?: boolean
  /** HTML id, when the same field name appears in several forms of a page */
  id?: string
}

/**
 * Labelled input with its hint and its error, both linked to the input
 * (aria-describedby). Required fields are marked with an asterisk.
 */
export default function FormField({
  name,
  label,
  hint,
  error,
  required,
  strengthMeter = false,
  id = name,
  ...input
}: FieldProps) {
  const { t, formatNumber } = useI18n()
  // Opquast rule 72: the length limit of a field is told before typing
  // (not repeated when the hint already gives it, e.g. "3 to 30 characters")
  const limit =
    input.maxLength && input.maxLength > 0 && !hint?.includes(String(input.maxLength))
      ? t('form.maxLength', { max: formatNumber(input.maxLength) })
      : null
  const fullHint = [hint, limit].filter(Boolean).join(' ')
  const hintId = fullHint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const strengthId = strengthMeter ? `${id}-strength` : undefined
  const describedBy = [hintId, strengthId, errorId].filter(Boolean).join(' ') || undefined
  const [visible, setVisible] = useState(false)
  const [typed, setTyped] = useState('')
  const isPassword = input.type === 'password'

  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
        {required && (
          <>
            <span aria-hidden="true"> *</span>
            <span className="visually-hidden"> ({t('form.required')})</span>
          </>
        )}
      </label>
      {fullHint && (
        <p id={hintId} className="field__hint">
          {fullHint}
        </p>
      )}
      <div className={isPassword ? 'password-input' : undefined}>
        <input
          {...input}
          type={isPassword && visible ? 'text' : input.type}
          id={id}
          name={name}
          required={required}
          className="field__input"
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          onInput={
            strengthMeter
              ? (event) => setTyped((event.target as HTMLInputElement).value)
              : input.onInput
          }
        />
        {isPassword && (
          // Eye inside the field; the state is given by aria-pressed, the
          // name stays "Show password" for screen readers
          <button
            type="button"
            className="password-input__toggle"
            aria-pressed={visible}
            aria-controls={id}
            title={visible ? t('form.hidePassword') : t('form.showPassword')}
            onClick={() => setVisible((value) => !value)}
          >
            {visible ? (
              <EyeOff size={20} aria-hidden="true" />
            ) : (
              <Eye size={20} aria-hidden="true" />
            )}
            <span className="visually-hidden">{t('form.showPassword')}</span>
          </button>
        )}
      </div>
      {strengthMeter && <PasswordStrength password={typed} id={strengthId!} />}
      {error && (
        <p id={errorId} className="field__error">
          {error}
        </p>
      )}
    </div>
  )
}
