import { BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import SyncJob from '#services/jobs/sync_job'
import WishlistAlerts from '#services/wishlist_alerts'
import NewSetsAlerts from '#services/new_sets_alerts'
import ImageHealth, { NIGHTLY_LIMIT } from '#services/admin/image_health'
import DbBackup from '#services/admin/db_backup'
import NightlyTranslator from '#services/translation/nightly_translator'
import NameFiles from '#services/translation/name_files'
import DescriptionFiles from '#services/translation/description_files'
import SetGallery from '#services/brickset/set_gallery'
import SiteHealth from '#services/admin/site_health'
import SiteAlerts from '#services/admin/site_alerts'
import PartsPrice from '#services/parts/parts_price'

/**
 * Full data update now (Rebrickable, then Brickset), e.g. from a nightly
 * cron, after the weekly backup of the database, then the wishlist and new sets alerts
 * a batch of picture checks and a few translations. It shares the lock of the back office: when an
 * update is already running, it waits for its end instead of starting another one.
 */
export default class SyncAll extends BaseCommand {
  static commandName = 'sync:all'
  static description = 'Update all the data now (Rebrickable, then Brickset)'
  static options: CommandOptions = { startApp: true }

  /** What failed tonight, sent to the administrators at the end */
  #failures: string[] = []

  #fail(message: string) {
    this.logger.error(message)
    this.#failures.push(message.split('\n')[0].slice(0, 300))
    this.exitCode = 1
  }

  async run() {
    // Once a week, a backup of the database first (before anything changes)
    try {
      if (await DbBackup.isDue()) {
        const backup = await DbBackup.run()
        this.logger.success(`Sauvegarde de la base : storage/backups/${backup.name}`)
      }
    } catch (error) {
      this.#fail(`Sauvegarde de la base en échec : ${(error as Error).message}`)
    }

    await this.#update()

    // From here, even after a failed update: the sets imported before the
    // failure are announced, and the members get their emails
    // With fresh dates: the wishlist alerts of the day
    try {
      const sent = await WishlistAlerts.run()
      this.logger.success(`Alertes wishlist : ${sent} e-mail(s) envoyé(s)`)
    } catch (error) {
      this.#fail(`Alertes wishlist en échec : ${(error as Error).message}`)
    }

    // The sets added tonight, to the members who asked for them
    try {
      const members = await NewSetsAlerts.countMembers()
      const sent = await NewSetsAlerts.run()
      this.logger.success(
        `Alertes nouveaux sets : ${members} inscrit(s), ${sent} e-mail(s) envoyé(s)`
      )
    } catch (error) {
      this.#fail(`Alertes nouveaux sets en échec : ${(error as Error).message}`)
    }

    // A batch of pictures: all are checked within a few nights, then monthly
    try {
      const stats = await ImageHealth.run({ limit: NIGHTLY_LIMIT })
      this.logger.success(
        `Images : ${stats.checked} vérifiée(s), ${stats.broken} cassée(s), ${stats.replaced} remplacée(s), ${stats.unknown} sans réponse`
      )
    } catch (error) {
      this.#fail(`Vérification des images en échec : ${(error as Error).message}`)
    }

    // Additional pictures of the most collected sets, with the quota kept for them
    try {
      const fetched = await SetGallery.prefetch((message) => this.logger.warning(message))
      this.logger.success(`Photos supplémentaires : ${fetched} set(s) mis à jour`)
    } catch (error) {
      this.#fail(`Photos supplémentaires en échec : ${(error as Error).message}`)
    }

    // French descriptions translated in Claude Code sessions, before DeepL (which then skips them)
    try {
      const descriptions = await DescriptionFiles.importAll()
      this.logger.success(
        `Descriptions françaises : ${descriptions.saved} description(s) enregistrée(s)`
      )
    } catch (error) {
      this.#fail(`Descriptions françaises en échec : ${(error as Error).message}`)
    }

    // A few descriptions in French, with the free quota of DeepL
    if (NightlyTranslator.isConfigured()) {
      try {
        const stats = await NightlyTranslator.run(undefined, (message) =>
          this.logger.warning(message)
        )
        this.logger.success(
          `Traductions DeepL : ${stats.translated} set(s), ${stats.used + stats.characters} / ${stats.limit} caractères utilisés ce mois-ci`
        )
      } catch (error) {
        this.#fail(`Traductions en échec : ${(error as Error).message}`)
      }
    }

    // BrickLink prices of the missing parts of the members (account page)
    if (PartsPrice.isConfigured()) {
      try {
        const prices = await PartsPrice.refreshAll()
        if (prices.error) this.logger.warning(`Prix BrickLink interrompus : ${prices.error}`)
        this.logger.success(`Prix BrickLink : ${prices.fetched} pièce(s) mise(s) à jour`)
      } catch (error) {
        this.#fail(`Prix BrickLink en échec : ${(error as Error).message}`)
      }
    }

    // French names translated in Claude Code sessions, shipped with the site
    try {
      const names = await NameFiles.importAll()
      this.logger.success(`Noms français : ${names.saved} nom(s) enregistré(s)`)
    } catch (error) {
      this.#fail(`Noms français en échec : ${(error as Error).message}`)
    }

    // What the keys used today, for the history of the health page
    try {
      await SiteHealth.quotas()
      this.logger.success('Quotas du jour enregistrés')
    } catch (error) {
      this.logger.error(`Quotas du jour en échec : ${(error as Error).message}`)
    }

    // An email to the administrators when something failed or a quota is nearly used up
    try {
      const sent = await SiteAlerts.notify(this.#failures)
      if (sent > 0) this.logger.warning(`Alerte envoyée à ${sent} administrateur(s)`)
    } catch (error) {
      this.logger.error(`Alerte aux administrateurs en échec : ${(error as Error).message}`)
    }
  }

  /** The data update, by this command or by the cron task of the button */
  async #update() {
    await SyncJob.enqueue(null)
    const claimed = await SyncJob.claim('sync')
    if (!claimed) {
      // `jobs:work` starts every minute: it can take the update first
      this.logger.info('Mise à jour déjà en cours dans une autre tâche : attente de la fin')
      await SyncJob.waitForCurrent()
      return
    }
    const done = await SyncJob.run(claimed, (line) => this.logger.log(line))
    if (done.status === 'failed') {
      this.#fail(`Mise à jour des données en échec : ${done.error ?? 'erreur inconnue'}`)
      return
    }
    const { newSets = [], newMinifigs = [] } = done.result ?? {}
    this.logger.success(
      `Mise à jour terminée : ${newSets.length} nouveau(x) set(s), ${newMinifigs.length} nouvelle(s) minifig(s)`
    )
  }
}
