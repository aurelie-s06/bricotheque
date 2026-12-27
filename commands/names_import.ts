import { BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import NameFiles from '#services/translation/name_files'

/** Saves the French names of database/data/names_fr (also run each night by sync:all) */
export default class NamesImport extends BaseCommand {
  static commandName = 'names:import'
  static description = 'Import the French names of database/data/names_fr'
  static options: CommandOptions = { startApp: true }

  async run() {
    try {
      const stats = await NameFiles.importAll()
      const left = await NameFiles.count()
      this.logger.success(
        `Noms français : ${stats.saved} enregistré(s), ${stats.unchanged} déjà à jour, ${stats.skipped} ignoré(s). ` +
          `Encore à traduire : ${left.sets} set(s), ${left.minifigs} minifig(s)`
      )
    } catch (error) {
      this.logger.error(`Import des noms en échec : ${(error as Error).message}`)
      this.exitCode = 1
    }
  }
}
