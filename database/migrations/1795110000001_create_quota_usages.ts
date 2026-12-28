import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * What each API key used, one line per day and per key, for the history
 * of the quotas on the health page (DeepL counts the month so far,
 * Brickset the day).
 */
export default class extends BaseSchema {
  protected tableName = 'quota_usages'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.date('day').notNullable()
      table.string('source', 20).notNullable()
      table.integer('used').unsigned().notNullable()
      table.integer('quota').unsigned().notNullable()
      table.unique(['day', 'source'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
