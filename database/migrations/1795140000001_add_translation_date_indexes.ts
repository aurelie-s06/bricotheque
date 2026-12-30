import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Indexes for the pages that read the dates of the translations (health
 * page chart, latest translations) and the default order of the catalogue
 * (newest first): no more reading the whole table of sets each time.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('sets', (table) => {
      table.index(['description_fr_translated_at'])
      table.index(['name_fr_translated_at'])
      table.index(['year', 'set_num'])
    })
    this.schema.alterTable('minifigs', (table) => {
      table.index(['name_fr_translated_at'])
    })
  }

  async down() {
    this.schema.alterTable('sets', (table) => {
      table.dropIndex(['description_fr_translated_at'])
      table.dropIndex(['name_fr_translated_at'])
      table.dropIndex(['year', 'set_num'])
    })
    this.schema.alterTable('minifigs', (table) => {
      table.dropIndex(['name_fr_translated_at'])
    })
  }
}
