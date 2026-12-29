import type { HttpContext } from '@adonisjs/core/http'
import BrickSet from '#models/brick_set'
import Minifig from '#models/minifig'
import Collection, {
  type Acquisition,
  type CollectionKind,
  type CollectionStatus,
} from '#services/collection'
import {
  minifigDetailsValidator,
  quickAddValidator,
  setBuildValidator,
  setDetailsValidator,
  setEntryValidator,
} from '#validators/collection'
import { validationMessages } from '#validators/messages'
import { resolveLocale } from '#helpers/locale'
import { serverMessage } from '#helpers/server_messages'
import { Exception } from '@adonisjs/core/exceptions'
import { applyBuild } from '#services/build_tracking'
import { columnsOf, completeOf } from '#services/set_state'

/** Session key of the last move that can be undone */
const UNDO_KEY = 'collectionUndo'

async function itemName(kind: CollectionKind, id: number) {
  const item = kind === 'sets' ? await BrickSet.find(id) : await Minifig.find(id)
  if (!item) {
    throw new Exception('Introuvable', { status: 404, code: 'E_ITEM_NOT_FOUND' })
  }
  return item.name
}

/**
 * Buttons "Je l'ai" / "Je le veux", undo, and the collection
 * details. Every action works on the logged-in user's own entries.
 * Each action is a plain POST form (works without JavaScript) that goes
 * back to the page.
 */
export default class CollectionActionsController {
  /** POST /collection/:kind/:id/:status  (action=add|remove) */
  async toggle({ params, request, auth, session, response }: HttpContext) {
    const kind = params.kind as CollectionKind
    const status = params.status as CollectionStatus
    const id = Number(params.id)
    const locale = resolveLocale(request)
    const name = await itemName(kind, id)
    const user = auth.getUserOrFail()
    const collection = new Collection(user)

    if (request.input('action') === 'remove') {
      await collection.remove(kind, id, status)
      session.flash(
        'success',
        serverMessage(
          locale,
          status === 'owned' ? 'collection.removedOwned' : 'collection.removedWanted',
          { name }
        )
      )
      return response.redirect().back()
    }

    // "Je l'ai" on an item of the wishlist: it leaves the wishlist
    const moved = status === 'owned' ? await collection.acquire(kind, id) : null
    if (moved) {
      session.put(UNDO_KEY, { ...moved, userId: user.id })
      session.flash('undo', true)
      session.flash('success', serverMessage(locale, 'collection.acquired', { name }))
    } else {
      const minifigs = await collection.add(kind, id, status)
      const key =
        status === 'wanted'
          ? 'collection.addedWanted'
          : minifigs > 0
            ? 'collection.addedOwnedWithMinifigs'
            : 'collection.addedOwned'
      session.flash('success', serverMessage(locale, key, { name, count: minifigs }))
    }
    return response.redirect().back()
  }

  /**
   * POST /collection/sets/:id/prevenir: "notify me at release" of an announced set. The set
   * goes to the wishlist and the wishlist emails are turned on: the nightly update sends the
   * email when the set comes out.
   */
  async releaseAlert({ params, request, auth, session, response }: HttpContext) {
    const id = Number(params.id)
    const locale = resolveLocale(request)
    const name = await itemName('sets', id)
    const user = auth.getUserOrFail()
    const collection = new Collection(user)

    const ids = await collection.ids()
    if (!ids.wantedSets.includes(id) && !ids.ownedSets.includes(id)) {
      await collection.add('sets', id, 'wanted')
    }
    if (!user.wishlistAlerts) {
      user.wishlistAlerts = true
      user.wishlistAlertsPromptAnswered = true
      user.locale = locale
      await user.save()
    }
    session.flash('success', serverMessage(locale, 'collection.releaseAlertOn', { name }))
    return response.redirect().back()
  }

  /**
   * POST /collection/ajout-rapide: adds the sets typed by number to the
   * collection (status=owned) or the wishlist (status=wanted)
   */
  async quickAdd({ request, auth, session, response }: HttpContext) {
    const { numbers, status } = await request.validateUsing(quickAddValidator, {
      messagesProvider: validationMessages(resolveLocale(request)),
    })
    const result = await new Collection(auth.getUserOrFail()).quickAdd(numbers, status)
    session.flash('quickAdd', { ...result, status })
    return response.redirect().back()
  }

  /** POST /collection/annuler: undoes the last move from the wishlist */
  async undo({ request, auth, session, response }: HttpContext) {
    const user = auth.getUserOrFail()
    const last: (Acquisition & { userId: number }) | undefined = session.pull(UNDO_KEY)
    if (last && last.userId === user.id) {
      const name = await itemName(last.kind, last.id)
      await new Collection(user).undoAcquire(last)
      session.flash('info', serverMessage(resolveLocale(request), 'collection.undone', { name }))
    }
    return response.redirect().back()
  }

  /** POST /collection/sets/:id/minifigs: add the minifigs of an owned set */
  async addSetMinifigs({ params, request, auth, session, response }: HttpContext) {
    const count = await new Collection(auth.getUserOrFail()).addMinifigsOfSet(Number(params.id))
    session.flash(
      'success',
      serverMessage(resolveLocale(request), 'collection.minifigsAdded', { count })
    )
    return response.redirect().back()
  }

  /** PUT /collection/sets/:id/details: quantity and condition */
  async updateSetDetails({ params, request, auth, session, response }: HttpContext) {
    const locale = resolveLocale(request)
    const entry = await new Collection(auth.getUserOrFail()).ownedSet(Number(params.id))
    if (!entry) {
      throw new Exception('Set absent de la collection', { status: 404, code: 'E_NOT_OWNED' })
    }
    const data = await request.validateUsing(setDetailsValidator, {
      messagesProvider: validationMessages(locale),
    })
    entry.merge({ quantity: data.quantity, condition: data.condition ?? null })
    await entry.save()
    const name = await itemName('sets', entry.setId)
    session.flash('success', serverMessage(locale, 'collection.detailsSaved', { name }))
    return response.redirect().back()
  }

  /**
   * PUT /collection/sets/:id: the whole form of the set page (quantity, one
   * state for the condition and the build, complete or not), with one button
   */
  async updateSetEntry({ params, request, auth, session, response }: HttpContext) {
    const locale = resolveLocale(request)
    const entry = await new Collection(auth.getUserOrFail()).ownedSet(Number(params.id))
    if (!entry) {
      throw new Exception('Set absent de la collection', { status: 404, code: 'E_NOT_OWNED' })
    }
    const data = await request.validateUsing(setEntryValidator, {
      messagesProvider: validationMessages(locale),
    })
    const wasDone = entry.buildStatus === 'done'
    const { condition, buildStatus } = columnsOf(data.state)
    entry.merge({
      quantity: data.quantity,
      condition,
      complete: completeOf(data.state, data.complete),
    })
    // No dates nor note in this form: the ones saved before stay
    await applyBuild(entry, {
      buildStatus,
      buildStep: data.buildStep,
      buildNote: entry.buildNote ?? undefined,
      buildStartedAt: entry.buildStartedAt ?? undefined,
      buildFinishedAt: entry.buildFinishedAt ?? undefined,
    }).save()
    const name = await itemName('sets', entry.setId)
    const message = entry.buildStatus === 'done' && !wasDone ? 'buildDone' : 'detailsSaved'
    session.flash('success', serverMessage(locale, `collection.${message}`, { name }))
    return response.redirect().back()
  }

  /** PUT /collection/sets/:id/montage: build status, bag or step, note */
  async updateSetBuild({ params, request, auth, session, response }: HttpContext) {
    const locale = resolveLocale(request)
    const entry = await new Collection(auth.getUserOrFail()).ownedSet(Number(params.id))
    if (!entry) {
      throw new Exception('Set absent de la collection', { status: 404, code: 'E_NOT_OWNED' })
    }
    const data = await request.validateUsing(setBuildValidator, {
      messagesProvider: validationMessages(locale),
    })
    const wasDone = entry.buildStatus === 'done'
    await applyBuild(entry, data).save()
    const name = await itemName('sets', entry.setId)
    const message = entry.buildStatus === 'done' && !wasDone ? 'buildDone' : 'buildSaved'
    session.flash('success', serverMessage(locale, `collection.${message}`, { name }))
    return response.redirect().back()
  }

  /** PUT /collection/minifigs/:id/details: quantity */
  async updateMinifigDetails({ params, request, auth, session, response }: HttpContext) {
    const locale = resolveLocale(request)
    const entry = await new Collection(auth.getUserOrFail()).ownedMinifig(Number(params.id))
    if (!entry) {
      throw new Exception('Minifig absente de la collection', { status: 404, code: 'E_NOT_OWNED' })
    }
    const data = await request.validateUsing(minifigDetailsValidator, {
      messagesProvider: validationMessages(locale),
    })
    entry.merge({ quantity: data.quantity })
    await entry.save()
    const name = await itemName('minifigs', entry.minifigId)
    session.flash('success', serverMessage(locale, 'collection.detailsSaved', { name }))
    return response.redirect().back()
  }
}
