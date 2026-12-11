import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Build tracking of an owned set: to build, being built, built; the bag or
 * step reached, a personal note, and when the build started and ended
 * (filled in by the site when the status changes).
 */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('user_sets', (table) => {
      table.enum('build_status', ['todo', 'building', 'done']).nullable()
      table.smallint('build_step').unsigned().nullable()
      table.text('build_note').nullable()
      table.timestamp('build_started_at').nullable()
      table.timestamp('build_finished_at').nullable()
    })
  }

  async down() {
    this.schema.alterTable('user_sets', (table) => {
      table.dropColumn('build_status')
      table.dropColumn('build_step')
      table.dropColumn('build_note')
      table.dropColumn('build_started_at')
      table.dropColumn('build_finished_at')
    })
  }
}
