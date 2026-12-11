import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import UserTransformer from '#transformers/user_transformer'
import BaseInertiaMiddleware from '@adonisjs/inertia/inertia_middleware'
import { resolveLocale } from '#helpers/locale'
import { catalogueUrls } from '#helpers/catalogue_memory'
import Collection from '#services/collection'
import type User from '#models/user'
import env from '#start/env'

async function minifigPrompt(user: User | undefined) {
  if (!user || user.autoAddMinifigs || user.minifigPromptAnswered) return null
  const collection = new Collection(user)
  const { ownedSets } = await collection.ids()
  if (ownedSets.length === 0) return null
  return { missing: await collection.countMissingMinifigsOfOwnedSets() }
}

async function wishlistAlertsPrompt(user: User | undefined) {
  if (!user || user.wishlistAlerts || user.wishlistAlertsPromptAnswered) return false
  // One question at a time: the minifigs one first
  if (await minifigPrompt(user)) return false
  const { wantedSets } = await new Collection(user).ids()
  return wantedSets.length > 0
}

export default class InertiaMiddleware extends BaseInertiaMiddleware {
  async share(ctx: HttpContext) {
    /**
     * The share method is called everytime an Inertia page is rendered. In
     * certain cases, a page may get rendered before the session middleware
     * or the auth middleware are executed. For example: During a 404 request.
     *
     * In that case, we must always assume that HttpContext is not fully hydrated
     * with all the properties
     */
    const { auth, request } = ctx as Partial<HttpContext>

    /**
     * Data shared with all Inertia pages. Make sure you are using
     * transformers for rich data-types like Models.
     */
    return {
      errors: ctx.inertia.always(this.getValidationErrors(ctx)),
      user: ctx.inertia.always(auth?.user ? UserTransformer.transform(auth.user) : undefined),
      locale: ctx.inertia.always(resolveLocale(request)),
      /** Address of the site, for the canonical links and the sharing previews */
      siteUrl: ctx.inertia.always(env.get('APP_URL').replace(/\/$/, '')),
      catalogueUrls: ctx.inertia.always(catalogueUrls(ctx)),
      /** What the visitor owns and wants, for the buttons of every page */
      collectionIds: ctx.inertia.always(auth?.user ? await new Collection(auth.user).ids() : null),
      /**
       * Asked once, after the first set in the collection: add the minifigs
       * of the sets too? (null: nothing to ask)
       */
      minifigPrompt: ctx.inertia.always(await minifigPrompt(auth?.user)),
      /** Asked once, after the first set in the wishlist: email alerts? */
      wishlistAlertsPrompt: ctx.inertia.always(await wishlistAlertsPrompt(auth?.user)),
      /** For the plain forms that must work without JavaScript */
      csrfToken: ctx.inertia.always(request?.csrfToken ?? ''),
    }
  }

  flash(ctx: HttpContext) {
    /**
     * Flash messages travel in the dedicated `flash` field of the page
     * object instead of props, and the client strips them from history
     * state so they never reappear when navigating back.
     */
    const { session } = ctx as Partial<HttpContext>

    const success: string | undefined = session?.flashMessages.get('success')
    const info: string | undefined = session?.flashMessages.get('info')
    const error: string | undefined = session?.flashMessages.get('error')

    /** Result of the quick add by set numbers (shown above the list) */
    const quickAdd:
      | {
          added: number
          alreadyThere: number
          fromWishlist: number
          minifigs: number
          unknown: string[]
          status: 'owned' | 'wanted'
        }
      | undefined = session?.flashMessages.get('quickAdd')

    /** The success message can be undone (button in the notification) */
    const undo: boolean | undefined = session?.flashMessages.get('undo')

    return { success, info, error, quickAdd, undo }
  }

  async handle(ctx: HttpContext, next: NextFn) {
    await this.init(ctx)

    const output = await next()
    this.dispose(ctx)

    return output
  }
}

declare module '@adonisjs/inertia/types' {
  type MiddlewareSharedProps = InferSharedProps<InertiaMiddleware>
  export interface SharedProps extends MiddlewareSharedProps {}
}
