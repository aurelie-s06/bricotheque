import { BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import NewSetsAlerts from '#services/new_sets_alerts'

/**
 * Sends the "new sets" emails. Run at the end of `sync:all`; can also be
 * run by hand, e.g. to check why an email did not arrive.
 */
export default class NewSetsAlertsCommand extends BaseCommand {
  static commandName = 'new-sets:alerts'
  static description = 'Email the members who asked for the sets added since their last email'
  static options: CommandOptions = { startApp: true }

  async run() {
    const members = await NewSetsAlerts.countMembers()
    const sent = await NewSetsAlerts.run()
    this.logger.success(
      `Alertes nouveaux sets : ${members} inscrit(s), ${sent} e-mail(s) envoyé(s)`
    )
  }
}
