import { SimpleMessagesProvider } from '@vinejs/vine'
import type { Locale } from '#helpers/locale'
import { PASSWORD_MIN_LENGTH } from '#validators/user'

/**
 * Validation messages next to each field, in the visitor's language.
 */
const messages: Record<Locale, Record<string, string>> = {
  fr: {
    'required': 'Le champ « {{ field }} » est obligatoire.',
    'string': 'Le champ « {{ field }} » doit être un texte.',
    'email': 'Saisis une adresse e-mail valide (ex. nom@exemple.fr).',
    'minLength': 'Le champ « {{ field }} » doit contenir au moins {{ min }} caractères.',
    'maxLength': 'Le champ « {{ field }} » doit contenir au plus {{ max }} caractères.',
    'username.regex':
      'Le pseudo ne peut contenir que des lettres sans accent, des chiffres et les signes « _ », « . » et « - ».',
    'password.minLength': `Le mot de passe doit contenir au moins ${PASSWORD_MIN_LENGTH} caractères.`,
    'sameAs': 'Les deux mots de passe ne sont pas identiques.',
    'username.database.unique': 'Ce pseudo est déjà pris.',
    'email.database.unique': 'Un compte existe déjà avec cette adresse e-mail.',
    'number': 'Le champ « {{ field }} » doit être un nombre.',
    'withoutDecimals': 'Le champ « {{ field }} » doit être un nombre entier.',
    'range': 'Le champ « {{ field }} » doit être compris entre {{ min }} et {{ max }}.',
    'enum': 'Choisis une valeur dans la liste.',
    'boolean': 'Valeur invalide.',
    'accepted': 'Coche cette case pour confirmer.',
    'date': 'Saisis une date valide.',
    'date.beforeOrEqual': 'La date ne peut pas être dans le futur.',
    'date.afterOrSameAs': 'La fin du montage ne peut pas être avant son début.',
  },
  en: {
    'required': 'The “{{ field }}” field is required.',
    'string': 'The “{{ field }}” field must be text.',
    'email': 'Enter a valid email address (e.g. name@example.com).',
    'minLength': 'The “{{ field }}” field must be at least {{ min }} characters long.',
    'maxLength': 'The “{{ field }}” field must be at most {{ max }} characters long.',
    'username.regex':
      'The username can only contain letters without accents, numbers and the “_”, “.” and “-” signs.',
    'password.minLength': `The password must be at least ${PASSWORD_MIN_LENGTH} characters long.`,
    'sameAs': 'The two passwords do not match.',
    'username.database.unique': 'This username is already taken.',
    'email.database.unique': 'An account already exists with this email address.',
    'number': 'The “{{ field }}” field must be a number.',
    'withoutDecimals': 'The “{{ field }}” field must be a whole number.',
    'range': 'The “{{ field }}” field must be between {{ min }} and {{ max }}.',
    'enum': 'Choose a value from the list.',
    'boolean': 'Invalid value.',
    'accepted': 'Tick this box to confirm.',
    'date': 'Enter a valid date.',
    'date.beforeOrEqual': 'The date cannot be in the future.',
    'date.afterOrSameAs': 'The build cannot end before it started.',
  },
}

const fields: Record<Locale, Record<string, string>> = {
  fr: {
    username: 'Pseudo',
    email: 'Adresse e-mail',
    password: 'Mot de passe',
    passwordConfirmation: 'Confirmation du mot de passe',
    currentPassword: 'Mot de passe actuel',
    quantity: 'Quantité',
    condition: 'État',
    state: 'État du set',
    buildStatus: 'Où en est le montage',
    buildStep: 'Sachet ou étape en cours',
    buildNote: 'Note',
    buildStartedAt: 'Commencé le',
    buildFinishedAt: 'Terminé le',
  },
  en: {
    username: 'Username',
    email: 'Email address',
    password: 'Password',
    passwordConfirmation: 'Password confirmation',
    currentPassword: 'Current password',
    quantity: 'Quantity',
    condition: 'Condition',
    state: 'Set state',
    buildStatus: 'Build status',
    buildStep: 'Current bag or step',
    buildNote: 'Note',
    buildStartedAt: 'Started on',
    buildFinishedAt: 'Finished on',
  },
}

export function validationMessages(locale: Locale) {
  return new SimpleMessagesProvider(messages[locale], fields[locale])
}
