import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Parts lists come from the Rebrickable files of the nightly update (the
 * API does not answer the server): a set asked for on the site waits for
 * the next night.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('sets', (table) => {
      table.timestamp('parts_requested_at').nullable()
    })
  }

  async down() {
    this.schema.alterTable('sets', (table) => {
      table.dropColumn('parts_requested_at')
    })
  }
}
