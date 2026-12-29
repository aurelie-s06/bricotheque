import { DateTime } from 'luxon'
import type { HttpContext } from '@adonisjs/core/http'
import PasswordReset from '#services/password_reset'
import Collection from '#services/collection'
import PartsPrice, { PRICES_ON_DEMAND } from '#services/parts/parts_price'
import hash from '@adonisjs/core/services/hash'
import { preferencesValidator } from '#validators/collection'
import {
  deleteAccountValidator,
  updateEmailValidator,
  updatePasswordValidator,
  updateUsernameValidator,
} from '#validators/user'
import { validationMessages } from '#validators/messages'
import { resolveLocale } from '#helpers/locale'
import { serverMessage } from '#helpers/server_messages'
import { backWithErrors } from '#helpers/form_errors'
import mail from '@adonisjs/mail/services/main'
import logger from '@adonisjs/core/services/logger'
import env from '#start/env'
import { SecurityAlertMail } from '#mails/account_mails'

const forgotUrl = () => `${env.get('APP_URL').replace(/\/$/, '')}/mot-de-passe-oublie`

export default class AccountController {
  /** GET /mon-compte */
  async show({ inertia, auth, request }: HttpContext) {
    const user = auth.getUserOrFail()
    return inertia.render('account/show', {
      account: {
        username: user.username,
        email: user.email,
        createdAt: user.createdAt.toISODate()!,
        autoAddMinifigs: user.autoAddMinifigs,
        wishlistAlerts: user.wishlistAlerts,
        newSetsAlerts: user.newSetsAlerts,
      },
      /** Minifigs of the owned sets not in the collection yet */
      missingMinifigs: await new Collection(user).countMissingMinifigsOfOwnedSets(),
      /** Missing parts of the collection and their estimated price on BrickLink */
      partsOrder: {
        ...(await PartsPrice.estimate(user.id)),
        priceAvailable: PartsPrice.isConfigured(),
      },
      shareUrl: user.wishlistShareToken
        ? `${request.protocol()}://${request.host()}/wishlist/${user.wishlistShareToken}`
        : null,
    })
  }

  /** PUT /mon-compte/pseudo */
  async updateUsername({ request, auth, session, response }: HttpContext) {
    const user = auth.getUserOrFail()
    const locale = resolveLocale(request)
    const data = await request.validateUsing(updateUsernameValidator, {
      meta: { userId: user.id },
      messagesProvider: validationMessages(locale),
    })
    user.username = data.username
    await user.save()
    session.flash('success', serverMessage(locale, 'account.usernameUpdated'))
    return response.redirect().toRoute('account.show')
  }

  /** PUT /mon-compte/email: needs the current password; the old address is warned */
  async updateEmail(ctx: HttpContext) {
    const { request, auth, session, response } = ctx
    const user = auth.getUserOrFail()
    const locale = resolveLocale(request)
    const data = await request.validateUsing(updateEmailValidator, {
      meta: { userId: user.id },
      messagesProvider: validationMessages(locale),
    })

    if (!(await hash.verify(user.password, data.currentPassword))) {
      return backWithErrors(ctx, {
        currentPassword: serverMessage(locale, 'account.wrongPassword'),
      })
    }
    if (data.email === user.email) {
      return response.redirect().toRoute('account.show')
    }

    const previousEmail = user.email
    user.email = data.email
    await user.save()
    // Reset links sent to the previous address stop working
    await PasswordReset.consumeAll(user)
    // Warn the previous address, in case someone else made the change
    await mail.send(new SecurityAlertMail(previousEmail, user, 'email', forgotUrl(), locale))
    session.flash('success', serverMessage(locale, 'account.emailUpdated'))
    return response.redirect().toRoute('account.show')
  }

  /** PUT /mon-compte/preferences: add the minifigs of a set with the set */
  async updatePreferences({ request, auth, session, response }: HttpContext) {
    const user = auth.getUserOrFail()
    const locale = resolveLocale(request)
    const data = await request.validateUsing(preferencesValidator, {
      messagesProvider: validationMessages(locale),
    })
    user.autoAddMinifigs = data.autoAddMinifigs ?? false
    user.wishlistAlerts = data.wishlistAlerts ?? false
    // Turned on now: only the sets added from now on are sent
    const newSetsAlerts = data.newSetsAlerts ?? false
    if (newSetsAlerts && !user.newSetsAlerts) user.newSetsAlertedAt = DateTime.utc()
    user.newSetsAlerts = newSetsAlerts
    // The member chose: no need to ask any more
    user.minifigPromptAnswered = true
    user.wishlistAlertsPromptAnswered = true
    // Language of the alerts, sent without a visit
    user.locale = locale
    await user.save()
    session.flash('success', serverMessage(locale, 'collection.preferencesSaved'))
    return response.redirect().toRoute('account.show')
  }

  /** POST /mon-compte/minifigs: adds the minifigs of the sets already in the collection */
  async addOwnedMinifigs({ request, auth, session, response }: HttpContext) {
    const count = await new Collection(auth.getUserOrFail()).addMinifigsOfOwnedSets()
    session.flash(
      count > 0 ? 'success' : 'info',
      serverMessage(
        resolveLocale(request),
        count > 0 ? 'collection.ownedMinifigsAdded' : 'collection.noMissingMinifigs',
        { count }
      )
    )
    return response.redirect().back()
  }

  /**
   * POST /mon-compte/minifigs/proposition (answer=yes|no): answer to the
   * question asked after the first set. "yes" turns the option on and adds
   * the minifigs of the sets already there.
   */
  async answerMinifigPrompt({ request, auth, session, response }: HttpContext) {
    const user = auth.getUserOrFail()
    const locale = resolveLocale(request)
    const yes = request.input('answer') === 'yes'
    user.minifigPromptAnswered = true
    if (yes) user.autoAddMinifigs = true
    await user.save()
    if (yes) {
      const count = await new Collection(user).addMinifigsOfOwnedSets()
      session.flash('success', serverMessage(locale, 'collection.autoMinifigsOn', { count }))
    } else {
      session.flash('info', serverMessage(locale, 'collection.autoMinifigsOff'))
    }
    return response.redirect().back()
  }

  /**
   * POST /mon-compte/pieces/prix: asks BrickLink the prices not known yet
   * (the others come with the nightly update)
   */
  async refreshPartsPrice({ request, auth, session, response }: HttpContext) {
    const user = auth.getUserOrFail()
    const locale = resolveLocale(request)
    const back = () => response.redirect().toPath('/mon-compte?reglage=pieces')
    if (!PartsPrice.isConfigured()) {
      session.flash('error', serverMessage(locale, 'partsOrder.unavailable'))
      return back()
    }
    const { items } = await PartsPrice.items(user.id)
    const { fetched, error } = await PartsPrice.refresh(items, PRICES_ON_DEMAND)
    if (error) {
      logger.warn({ err: error }, 'Prix BrickLink : appel en échec')
      session.flash('error', serverMessage(locale, 'partsOrder.failed'))
    } else {
      session.flash('success', serverMessage(locale, 'partsOrder.refreshed', { count: fetched }))
    }
    return back()
  }

  /** PUT /mon-compte/mot-de-passe */
  async updatePassword(ctx: HttpContext) {
    const { request, auth, session, response } = ctx
    const user = auth.getUserOrFail()
    const locale = resolveLocale(request)
    const data = await request.validateUsing(updatePasswordValidator, {
      messagesProvider: validationMessages(locale),
    })

    if (!(await hash.verify(user.password, data.currentPassword))) {
      return backWithErrors(ctx, {
        currentPassword: serverMessage(locale, 'account.wrongPassword'),
      })
    }

    user.password = data.password
    await user.save()
    await PasswordReset.consumeAll(user)
    // The other devices are logged out; this one gets a new session
    await auth.use('web').login(user)
    await mail.send(new SecurityAlertMail(user.email, user, 'password', forgotUrl(), locale))
    session.flash('success', serverMessage(locale, 'account.passwordUpdated'))
    return response.redirect().toRoute('account.show')
  }

  /**
   * DELETE /mon-compte: confirmed with the password. The collection and
   * the wishlist are deleted with the account (foreign keys in cascade).
   */
  async destroy(ctx: HttpContext) {
    const { request, auth, session, response } = ctx
    const user = auth.getUserOrFail()
    const locale = resolveLocale(request)
    const { password } = await request.validateUsing(deleteAccountValidator, {
      messagesProvider: validationMessages(locale),
    })

    if (!(await hash.verify(user.password, password))) {
      return backWithErrors(ctx, { deletePassword: serverMessage(locale, 'account.wrongPassword') })
    }

    await auth.use('web').logout()
    await user.delete()
    session.flash('success', serverMessage(locale, 'account.deleted'))
    return response.redirect().toRoute('home')
  }
}
