import { BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import DescriptionFiles from '#services/translation/description_files'

/** Saves the French descriptions of database/data/descriptions_fr (also run each night by sync:all) */
export default class DescriptionsImport extends BaseCommand {
  static commandName = 'descriptions:import'
  static description = 'Import the French descriptions of database/data/descriptions_fr'
  static options: CommandOptions = { startApp: true }

  async run() {
    try {
      const stats = await DescriptionFiles.importAll()
      this.logger.success(
        `Descriptions françaises : ${stats.saved} enregistrée(s), ${stats.unchanged} déjà à jour, ${stats.skipped} ignorée(s). ` +
          `Encore à traduire : ${await DescriptionFiles.count()}`
      )
    } catch (error) {
      this.logger.error(`Import des descriptions en échec : ${(error as Error).message}`)
      this.exitCode = 1
    }
  }
}
