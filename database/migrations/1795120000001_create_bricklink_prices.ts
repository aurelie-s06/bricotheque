import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * BrickLink price of a part in a colour (new parts for sale in Europe),
 * kept a few weeks: the API is asked once per part, not at each visit.
 * price is null when BrickLink has no offer or does not know the part.
 */
export default class extends BaseSchema {
  protected tableName = 'bricklink_prices'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.string('item_no', 60).notNullable()
      table.integer('color_id').unsigned().notNullable()
      table.decimal('price', 12, 4).nullable()
      table.string('currency', 3).notNullable()
      table.timestamp('fetched_at').notNullable()
      table.unique(['item_no', 'color_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
