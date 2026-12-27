import type { HttpContext } from '@adonisjs/core/http'
import { resolveLocale } from '#helpers/locale'
import ThemeTree from '#services/catalogue/theme_tree'
import { parseSetFilters } from '#services/catalogue/set_filters'
import { setCatalogueQuery } from '#services/catalogue/set_query'
import { minifigCatalogueQuery, parseMinifigFilters } from '#services/catalogue/minifig_query'
import BrickSetTransformer from '#transformers/brick_set_transformer'
import MinifigTransformer from '#transformers/minifig_transformer'
import { minifigPath, setPath } from '#helpers/urls'

/** Results shown per section; the full lists are one click away */
const PREVIEW_SIZE = 12
/** Suggestions under the search field, while typing */
const SUGGESTED_SETS = 5
const SUGGESTED_MINIFIGS = 3
/** Below this length a search matches too much to help */
export const SUGGEST_MIN_LENGTH = 2

const cleanQuery = (value: unknown) =>
  String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 100)

export default class SearchController {
  /**
   * GET /recherche?q=…: sets and minifigs matching the search, in two sections.
   */
  async index({ request, inertia }: HttpContext) {
    const q = cleanQuery(request.input('q', ''))
    if (!q) {
      return inertia.render('search', {
        q,
        sets: [],
        setsTotal: 0,
        minifigs: [],
        minifigsTotal: 0,
      })
    }

    const themes = await ThemeTree.load()
    const [sets, minifigs] = await Promise.all([
      setCatalogueQuery(parseSetFilters({ q }), themes, resolveLocale(request)).paginate(
        1,
        PREVIEW_SIZE
      ),
      minifigCatalogueQuery(parseMinifigFilters({ q }), themes).paginate(1, PREVIEW_SIZE),
    ])

    return inertia.render('search', {
      q,
      sets: BrickSetTransformer.transform(sets.all()),
      setsTotal: sets.total,
      minifigs: MinifigTransformer.transform(minifigs.all()),
      minifigsTotal: minifigs.total,
    })
  }

  /**
   * GET /recherche/suggestions?q=…: a few sets and minifigs while typing (JSON), with their
   * picture, for the list under the search field.
   */
  async suggestions({ request, response }: HttpContext) {
    const q = cleanQuery(request.input('q', ''))
    response.header('Cache-Control', 'public, max-age=300')
    if (q.length < SUGGEST_MIN_LENGTH) return { sets: [], minifigs: [] }

    const themes = await ThemeTree.load()
    const [sets, minifigs] = await Promise.all([
      setCatalogueQuery(parseSetFilters({ q }), themes, resolveLocale(request)).limit(
        SUGGESTED_SETS
      ),
      minifigCatalogueQuery(parseMinifigFilters({ q }), themes).limit(SUGGESTED_MINIFIGS),
    ])

    return {
      sets: sets.map((set) => ({
        number: set.setNum,
        name: set.name,
        // chosen on the page: the answer is cached whatever the language
        nameFr: set.nameFr,
        year: set.year,
        image: set.imgUrlManual ?? set.imgUrl,
        url: setPath(set),
      })),
      minifigs: minifigs.map((minifig) => ({
        number: minifig.figNum,
        name: minifig.name,
        nameFr: minifig.nameFr,
        year: minifig.yearFirst,
        image: minifig.imgUrlManual ?? minifig.imgUrl,
        url: minifigPath(minifig),
      })),
    }
  }
}
