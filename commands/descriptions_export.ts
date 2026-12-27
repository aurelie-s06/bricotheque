import { writeFile } from 'node:fs/promises'
import { BaseCommand, args, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import DescriptionFiles from '#services/translation/description_files'
import { sha1 } from '#services/translation/description_translator'

/**
 * Writes the next descriptions to translate (the most useful first) in a
 * JSON file, to be translated in a Claude Code session, then saved in
 * database/data/descriptions_fr with a description_fr field.
 */
export default class DescriptionsExport extends BaseCommand {
  static commandName = 'descriptions:export'
  static description = 'Write the next set descriptions to translate into French (JSON)'
  static options: CommandOptions = { startApp: true }

  @args.string({ description: 'JSON file to write' })
  declare file: string

  @flags.number({ description: 'Number of descriptions (50 by default)' })
  declare limit?: number

  async run() {
    const pending = await DescriptionFiles.pending(this.limit ?? 50)
    const entries = pending.map(({ number, name, description }) => ({
      number,
      name,
      source_hash: sha1(description),
      description,
    }))
    await writeFile(this.file, JSON.stringify(entries, null, 2) + '\n')
    const characters = pending.reduce((total, item) => total + item.description.length, 0)
    this.logger.success(
      `${pending.length} description(s) écrites dans ${this.file} (${characters.toLocaleString('fr-FR')} caractères). ` +
        `Encore à traduire : ${await DescriptionFiles.count()}`
    )
  }
}
