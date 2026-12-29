import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Whether an owned set is complete, chosen apart from its state (built, to
 * build…). Empty: not filled in. The old "partial" condition becomes
 * "incomplete".
 */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('user_sets', (table) => {
      table.boolean('complete').nullable()
    })
    this.defer(async (db) => {
      await db
        .from('user_sets')
        .where('condition', 'partial')
        .update({ complete: false, condition: null })
    })
  }

  async down() {
    this.defer(async (db) => {
      await db
        .from('user_sets')
        .where('complete', false)
        .whereNull('condition')
        .update({ condition: 'partial' })
    })
    this.schema.alterTable('user_sets', (table) => {
      table.dropColumn('complete')
    })
  }
}
