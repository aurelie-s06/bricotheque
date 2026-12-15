import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * A translation whose layout differs from the English text can be accepted
 * by hand in the back office: the hash of both texts is kept, so the
 * question comes back only when one of them changes.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('sets', (table) => {
      table
        .string('description_fr_checked_hash', 40)
        .nullable()
        .after('description_fr_translated_at')
    })
  }

  async down() {
    this.schema.alterTable('sets', (table) => {
      table.dropColumn('description_fr_checked_hash')
    })
  }
}
