import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import YearRecap from '#services/year_recap'
import BrickSetTransformer from '#transformers/brick_set_transformer'
import MinifigTransformer from '#transformers/minifig_transformer'

export default class YearRecapController {
  /**
   * GET /mon-annee and /mon-annee/:year: "Ton année en briques". Without a
   * year: the current one, or the last year with additions.
   */
  async show({ auth, inertia, params }: HttpContext) {
    const recap = new YearRecap(auth.getUserOrFail().id)
    const years = await recap.years()
    const current = DateTime.utc().year
    const year = params.year
      ? Number(params.year)
      : years.includes(current)
        ? current
        : (years[0] ?? current)
    const data = await recap.build(year)
    const sets = (set: typeof data.biggest) => BrickSetTransformer.transform(set ? [set] : [])

    return inertia.render('year/show', {
      year,
      years,
      figures: data.figures,
      byMonth: data.byMonth,
      themes: data.themes,
      biggest: sets(data.biggest),
      oldest: sets(data.oldest),
      first: sets(data.first),
      firstDate: data.firstDate,
      rarest: MinifigTransformer.transform(data.rarest ? [data.rarest.minifig] : []),
      rarestSets: data.rarest?.sets ?? null,
    })
  }
}
