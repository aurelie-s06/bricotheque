import type { HttpContext } from '@adonisjs/core/http'
import { errors as authErrors } from '@adonisjs/auth'
import type User from '#models/user'
import AccountLimits from '#services/account_limits'
import EmailVerification from '#services/email_verification'
import { loginValidator } from '#validators/user'
import { validationMessages } from '#validators/messages'
import { resolveLocale, safeReturnPath } from '#helpers/locale'
import { serverMessage } from '#helpers/server_messages'
import { backWithErrors } from '#helpers/form_errors'
import { PENDING_EMAIL_KEY } from '#controllers/new_account_controller'

/** Session key of the page a visitor wanted before being asked to log in */
export const INTENDED_URL_KEY = 'auth.intended'

export default class SessionController {
  async create({ inertia, session, request, response }: HttpContext) {
    // "?retour=/sets/…": buttons of visitors who are not logged in. The page
    // is remembered, then the login page is shown with a notification.
    const returnTo = request.input('retour')
    if (returnTo && safeReturnPath(returnTo) === returnTo) {
      session.put(INTENDED_URL_KEY, returnTo)
      session.flash('info', serverMessage(resolveLocale(request), 'auth.loginRequired'))
      return response.redirect().clearQs().toRoute('session.create')
    }
    // Email typed before an error, or given at signup
    const email =
      (session.flashMessages.get('email') as string | undefined) ??
      (session.get(PENDING_EMAIL_KEY) as string | undefined) ??
      ''
    return inertia.render('auth/login', { email })
  }

  async store(ctx: HttpContext) {
    const { request, auth, response, session } = ctx
    const locale = resolveLocale(request)
    const { email, password, remember } = await request.validateUsing(loginValidator, {
      messagesProvider: validationMessages(locale),
    })

    let user: User
    try {
      const result = await AccountLimits.verifyCredentials(request.ip(), email, password)
      if ('waitSeconds' in result) {
        const minutes = Math.max(1, Math.ceil(result.waitSeconds / 60))
        return backWithErrors(ctx, {
          form: serverMessage(locale, 'auth.tooManyAttempts', { minutes }),
        })
      }
      user = result.user
    } catch (error) {
      if (error instanceof authErrors.E_INVALID_CREDENTIALS) {
        // Same message whether the email exists or not
        return backWithErrors(ctx, { form: serverMessage(locale, 'auth.invalidCredentials') })
      }
      throw error
    }

    // Account not activated yet: send the link again instead of logging in
    if (!user.emailVerifiedAt) {
      await EmailVerification.send(user, locale)
      return backWithErrors(ctx, { form: serverMessage(locale, 'auth.notVerified') })
    }

    await auth.use('web').login(user, remember === true)
    session.flash('success', serverMessage(locale, 'auth.loggedIn', { username: user.username }))
    return response.redirect().toPath(safeReturnPath(session.pull(INTENDED_URL_KEY)))
  }

  async destroy({ auth, response, session, request }: HttpContext) {
    await auth.use('web').logout()
    session.flash('success', serverMessage(resolveLocale(request), 'auth.loggedOut'))
    return response.redirect().toRoute('home')
  }
}
