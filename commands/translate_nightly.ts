import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import NightlyTranslator from '#services/translation/nightly_translator'

/**
 * Translates a few descriptions with the free quota of DeepL. Run at the
 * end of `sync:all`; can also be run by hand.
 */
export default class TranslateNightly extends BaseCommand {
  static commandName = 'translate:nightly'
  static description = 'Translate a few descriptions into French with DeepL (free monthly quota)'
  static options: CommandOptions = { startApp: true }

  @flags.number({ description: 'Translate at most N descriptions' })
  declare limit?: number

  async run() {
    try {
      const stats = await NightlyTranslator.run(this.limit, (message) =>
        this.logger.warning(message)
      )
      this.logger.success(
        `Traductions DeepL : ${stats.translated} set(s), ${stats.used + stats.characters} / ${stats.limit} caractères utilisés ce mois-ci`
      )
    } catch (error) {
      this.logger.error(`Traductions en échec : ${(error as Error).message}`)
      this.exitCode = 1
    }
  }
}
