import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * French names (translated by Claude, or typed in the back office).
 * `name_fr_source` is the English name that was translated: when the
 * import changes the name, the translation is done again. A name typed by
 * hand is locked ("name_fr" in locked_fields) and never replaced.
 */
export default class extends BaseSchema {
  async up() {
    for (const tableName of ['sets', 'minifigs']) {
      this.schema.alterTable(tableName, (table) => {
        table.string('name_fr').nullable()
        table.string('name_fr_source').nullable()
        table.timestamp('name_fr_translated_at').nullable()
      })
    }
  }

  async down() {
    for (const tableName of ['sets', 'minifigs']) {
      this.schema.alterTable(tableName, (table) => {
        table.dropColumn('name_fr')
        table.dropColumn('name_fr_source')
        table.dropColumn('name_fr_translated_at')
      })
    }
  }
}
