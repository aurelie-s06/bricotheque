import router from '@adonisjs/core/services/router'

/**
 * The routes are made usable ("committed") when the web server starts. The ace commands
 * (nightly update, alerts) do not start it: without this, building a link of an email fails
 * with "Cannot lookup route".
 */
export function routesReady() {
  if (!router.commited) router.commit()
}
