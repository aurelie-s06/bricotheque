import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * "Built" was a condition and is now a build status: the two said the same
 * thing. Sets marked "built" become "built" in the build tracking, and the
 * condition keeps only how the set is kept (in its box, sealed, partial).
 */
export default class extends BaseSchema {
  async up() {
    this.defer(async (db) => {
      await db
        .from('user_sets')
        .where('condition', 'built')
        .whereNull('build_status')
        .update({ build_status: 'done' })
      await db.from('user_sets').where('condition', 'built').update({ condition: null })
    })
    this.schema.alterTable('user_sets', (table) => {
      table.enum('condition', ['in_box', 'sealed', 'partial']).nullable().alter()
    })
  }

  async down() {
    this.schema.alterTable('user_sets', (table) => {
      table.enum('condition', ['built', 'in_box', 'sealed', 'partial']).nullable().alter()
    })
    this.defer(async (db) => {
      await db
        .from('user_sets')
        .where('build_status', 'done')
        .whereNull('condition')
        .update({ condition: 'built' })
    })
  }
}
