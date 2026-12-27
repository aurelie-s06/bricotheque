import { writeFile } from 'node:fs/promises'
import { BaseCommand, args, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import NameFiles, { csvField } from '#services/translation/name_files'

/**
 * Writes the next names to translate (the most useful first) in a CSV file,
 * to be translated in a Claude Code session, then saved in
 * database/data/names_fr with a name_fr column.
 */
export default class NamesExport extends BaseCommand {
  static commandName = 'names:export'
  static description = 'Write the next set and minifig names to translate into French (CSV)'
  static options: CommandOptions = { startApp: true }

  @args.string({ description: 'CSV file to write' })
  declare file: string

  @flags.number({ description: 'Number of names (300 by default)' })
  declare limit?: number

  async run() {
    const names = await NameFiles.pending(this.limit ?? 300)
    const lines = ['type,number,name,theme,year']
    for (const item of names) {
      lines.push([item.type, item.number, item.name, item.theme, item.year].map(csvField).join(','))
    }
    await writeFile(this.file, lines.join('\n') + '\n')
    const left = await NameFiles.count()
    this.logger.success(
      `${names.length} nom(s) écrits dans ${this.file}. Encore à traduire : ${left.sets} set(s), ${left.minifigs} minifig(s)`
    )
  }
}
