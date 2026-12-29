import type { HttpContext } from '@adonisjs/core/http'
import { Exception } from '@adonisjs/core/exceptions'
import logger from '@adonisjs/core/services/logger'
import BrickSet from '#models/brick_set'
import SetPart from '#models/set_part'
import SetPartsImporter from '#services/rebrickable/set_parts_importer'
import Collection from '#services/collection'
import SetInventory, { brickLinkPartUrl, brickLinkXml } from '#services/parts/set_inventory'
import BrickSetTransformer from '#transformers/brick_set_transformer'
import { setNumCandidates, setPath } from '#helpers/urls'
import { resolveLocale, type Locale } from '#helpers/locale'
import { serverMessage } from '#helpers/server_messages'
import { validationMessages } from '#validators/messages'
import { foundPartValidator, missingPartsValidator } from '#validators/collection'

async function findSet(ref: string) {
  const candidates = await BrickSet.query().whereIn('set_num', setNumCandidates(ref.toLowerCase()))
  const set = candidates.sort((a, b) => b.setNum.length - a.setNum.length)[0]
  if (!set) {
    throw new Exception(`Set ${ref} introuvable`, { status: 404, code: 'E_SET_NOT_FOUND' })
  }
  return set
}

const partsPath = (set: BrickSet) => `${setPath(set)}/pieces`
const displayName = (set: BrickSet, locale: Locale) => (locale === 'fr' && set.nameFr) || set.name

/** Wanted list file, downloaded (BrickLink: Want › Upload) */
function sendXml(response: HttpContext['response'], xml: string, fileName: string) {
  response.header('Content-Type', 'application/xml; charset=utf-8')
  response.header('Content-Disposition', `attachment; filename="${fileName}"`)
  response.header('Cache-Control', 'private, no-store')
  return response.send(xml)
}

/**
 * Parts list of a set (public) and the missing parts of a set of the
 * collection, with the BrickLink wanted list export.
 */
export default class SetPartsController {
  /** GET /sets/:ref/pieces */
  async show({ params, request, response, inertia, auth }: HttpContext) {
    const set = await findSet(String(params.ref))
    const canonical = partsPath(set)
    if (request.url() !== canonical) {
      return response.redirect().status(301).toPath(canonical)
    }

    const lines = set.partsFetchedAt ? await SetInventory.lines(set.id) : null
    const user = auth.user
    const entry = user ? await new Collection(user).ownedSet(set.id) : null

    return inertia.render('sets/parts', {
      set: BrickSetTransformer.transform(set),
      parts:
        lines?.map((line) => ({
          id: line.id,
          partNum: line.partNum,
          name: line.partName,
          colorName: line.colorName,
          colorRgb: line.colorRgb,
          isTrans: line.isTrans,
          imgUrl: line.imgUrl,
          quantity: line.quantity,
          buyUrl: brickLinkPartUrl(line),
        })) ?? null,
      requested: set.partsRequestedAt !== null,
      owned: entry
        ? {
            userSetId: entry.id,
            copies: entry.quantity,
            missing: await SetInventory.missingOf(entry),
          }
        : null,
    })
  }

  /**
   * POST /sets/:ref/pieces: the list right away from the Rebrickable files;
   * when they cannot be read, the set waits for the next night.
   */
  async load({ params, request, response, session }: HttpContext) {
    const locale = resolveLocale(request)
    const set = await findSet(String(params.ref))
    try {
      await SetPartsImporter.loadNow({ id: set.id, setNum: set.setNum })
      const lines = await SetPart.query().where('set_id', set.id).count('* as total')
      const found = Number(lines[0].$extras.total) > 0
      session.flash(
        found ? 'success' : 'info',
        serverMessage(locale, found ? 'parts.loaded' : 'parts.empty')
      )
    } catch (error) {
      logger.warn(
        { setNum: set.setNum, err: error },
        'Liste des pièces : fichiers Rebrickable illisibles'
      )
      await SetInventory.request(set)
      session.flash('success', serverMessage(locale, 'parts.requested'))
    }
    return response.redirect().toPath(partsPath(set))
  }

  /** PUT /collection/sets/:id/pieces-manquantes */
  async saveMissing({ params, request, auth, session, response }: HttpContext) {
    const locale = resolveLocale(request)
    const entry = await new Collection(auth.getUserOrFail()).ownedSet(Number(params.id))
    if (!entry) {
      throw new Exception('Set absent de la collection', { status: 404, code: 'E_NOT_OWNED' })
    }
    const data = await request.validateUsing(missingPartsValidator, {
      messagesProvider: validationMessages(locale),
    })
    const count = await SetInventory.saveMissing(entry, data.missing ?? {})
    const set = await BrickSet.findOrFail(entry.setId)
    session.flash(
      'success',
      serverMessage(locale, 'parts.saved', { name: displayName(set, locale), count })
    )
    return response.redirect().back()
  }

  /** DELETE /ma-collection/pieces-manquantes/piece: a part found or received */
  async found({ request, auth, session, response }: HttpContext) {
    const locale = resolveLocale(request)
    const data = await request.validateUsing(foundPartValidator, {
      messagesProvider: validationMessages(locale),
    })
    const count = await SetInventory.removeFound(
      auth.getUserOrFail().id,
      data.partNum,
      data.colorId
    )
    session.flash(
      count > 0 ? 'success' : 'info',
      serverMessage(locale, count > 0 ? 'parts.found' : 'parts.notMissing', {
        partNum: data.partNum,
        count,
      })
    )
    return response.redirect().toPath('/ma-collection/pieces-manquantes')
  }

  /** GET /collection/sets/:id/pieces-manquantes/bricklink */
  async exportSet({ params, auth, response }: HttpContext) {
    const user = auth.getUserOrFail()
    const entry = await new Collection(user).ownedSet(Number(params.id))
    if (!entry) {
      throw new Exception('Set absent de la collection', { status: 404, code: 'E_NOT_OWNED' })
    }
    const set = await BrickSet.findOrFail(entry.setId)
    const { xml } = brickLinkXml(await SetInventory.wanted(user.id, entry.id))
    return sendXml(response, xml, `pieces-manquantes-${set.setNum}.xml`)
  }

  /** GET /ma-collection/pieces-manquantes/bricklink: every set at once */
  async exportAll({ auth, response }: HttpContext) {
    const { xml } = brickLinkXml(await SetInventory.wanted(auth.getUserOrFail().id))
    return sendXml(response, xml, 'pieces-manquantes.xml')
  }

  /** GET /ma-collection/pieces-manquantes */
  async missing({ auth, inertia }: HttpContext) {
    const user = auth.getUserOrFail()
    const counts = await SetInventory.missingBySet(user.id)
    const sets = await BrickSet.query()
      .whereIn('id', [...counts.keys()])
      .orderBy('name')
    const { items, skipped } = brickLinkXml(await SetInventory.wanted(user.id))
    return inertia.render('collection/missing_parts', {
      sets: BrickSetTransformer.transform(sets),
      missing: Object.fromEntries(counts),
      total: [...counts.values()].reduce((sum, count) => sum + count, 0),
      lines: items,
      skipped,
      parts: await SetInventory.missingDetails(user.id),
    })
  }
}
