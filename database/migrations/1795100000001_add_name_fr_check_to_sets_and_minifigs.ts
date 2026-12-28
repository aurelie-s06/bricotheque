import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * French names translated with a doubt: the reason, shown in the back
 * office (Corriger le catalogue › Noms à vérifier) until someone checks it.
 */
export default class extends BaseSchema {
  async up() {
    for (const table of ['sets', 'minifigs']) {
      this.schema.alterTable(table, (builder) => {
        builder.string('name_fr_check', 255).nullable()
      })
    }
  }

  async down() {
    for (const table of ['sets', 'minifigs']) {
      this.schema.alterTable(table, (builder) => {
        builder.dropColumn('name_fr_check')
      })
    }
  }
}
