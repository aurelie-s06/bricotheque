import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Email when new sets are added to the catalogue (after the nightly
 * update). Off by default: the member turns it on. `new_sets_alerted_at`
 * is the last time the member was told: only sets added after it are sent.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('users', (table) => {
      table.boolean('new_sets_alerts').notNullable().defaultTo(false)
      table.timestamp('new_sets_alerted_at').nullable()
    })
  }

  async down() {
    this.schema.alterTable('users', (table) => {
      table.dropColumn('new_sets_alerts')
      table.dropColumn('new_sets_alerted_at')
    })
  }
}
