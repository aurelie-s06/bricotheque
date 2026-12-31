import db from '@adonisjs/lucid/services/db'

export type NameKind = 'sets' | 'minifigs'

type Filterable = { whereRaw(sql: string): unknown }

/** No French name, or the English one kept as it is without being confirmed by hand (locked) */
const UNTRANSLATED = `(
  \`name_fr\` IS NULL OR \`name_fr\` = ''
  OR (BINARY \`name_fr\` = BINARY \`name\` AND COALESCE(FIND_IN_SET('name_fr', \`locked_fields\`), 0) = 0)
)`

/**
 * Names still to translate, as someone reading the site in French sees
 * them: a name identical to the English one counts, until it is confirmed
 * in the back office (Batman, Kai… have no translation).
 */
export default class UntranslatedNames {
  static only<Query extends Filterable>(query: Query) {
    query.whereRaw(UNTRANSLATED)
    return query
  }

  static except<Query extends Filterable>(query: Query) {
    query.whereRaw(`NOT ${UNTRANSLATED}`)
    return query
  }

  static async count(kind: NameKind) {
    const [row] = await this.only(db.from(kind)).count('* as total')
    return Number(row.total)
  }
}
