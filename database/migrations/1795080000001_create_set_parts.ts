import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Parts inventory of a set, fetched from the Rebrickable API the first time
 * someone asks for it (`sets.parts_fetched_at`), then kept. The BrickLink
 * numbers are kept with each line for the wanted list export.
 *
 * `user_missing_parts`: how many of each part a member is missing in a set
 * of their collection. Removed with the set (or the line).
 */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('sets', (table) => {
      table.timestamp('parts_fetched_at').nullable()
    })

    this.schema.createTable('set_parts', (table) => {
      table.increments('id')
      table
        .integer('set_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('sets')
        .onDelete('CASCADE')
      table.string('part_num', 60).notNullable()
      table.string('part_name', 255).notNullable()
      table.integer('color_id').notNullable()
      table.string('color_name', 100).notNullable()
      table.string('color_rgb', 6).nullable()
      table.boolean('is_trans').notNullable().defaultTo(false)
      table.string('img_url', 255).nullable()
      table.string('element_id', 20).nullable()
      table.string('bricklink_part', 60).nullable()
      table.integer('bricklink_color').nullable()
      table.integer('quantity').unsigned().notNullable()
      table.unique(['set_id', 'part_num', 'color_id'])
    })

    this.schema.createTable('user_missing_parts', (table) => {
      table.increments('id')
      table
        .integer('user_set_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('user_sets')
        .onDelete('CASCADE')
      table
        .integer('set_part_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('set_parts')
        .onDelete('CASCADE')
      table.integer('quantity').unsigned().notNullable()
      table.unique(['user_set_id', 'set_part_id'])
    })
  }

  async down() {
    this.schema.dropTable('user_missing_parts')
    this.schema.dropTable('set_parts')
    this.schema.alterTable('sets', (table) => {
      table.dropColumn('parts_fetched_at')
    })
  }
}
