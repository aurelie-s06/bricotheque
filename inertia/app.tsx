import './css/app.css'
import './lib/install_app'
import { client } from './client'
import { pageTitle } from './title'
import { hydrateRoot } from 'react-dom/client'
import { TuyauProvider } from '@adonisjs/inertia/react'
import { resolvePageComponent } from '@adonisjs/inertia/helpers'
import { createInertiaApp, type ResolvedComponent } from '@inertiajs/react'

// Page shown without network (see public/sw.js). Not in development, where it
// would get in the way of the Vite server.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}

createInertiaApp({
  title: pageTitle,
  resolve: async (name) => {
    const page = await resolvePageComponent(
      `./pages/${name}.tsx`,
      import.meta.glob<{ default: ResolvedComponent }>('./pages/**/*.tsx')
    )
    return page.default
  },
  setup({ el, App, props }) {
    hydrateRoot(
      el,
      <TuyauProvider client={client}>
        <App {...props} />
      </TuyauProvider>
    )
  },
  progress: {
    color: '#2D6CB5',
  },
  defaults: {
    // A short transition when going to another page (not when a filter or a button
    // updates the same page). Browsers without view transitions just change the page.
    visitOptions: (href, options) => {
      const target = new URL(href, window.location.href)
      const otherPage = target.pathname !== window.location.pathname
      const plainVisit = options.method === 'get' && !options.preserveState
      return otherPage && plainVisit ? { ...options, viewTransition: true } : options
    },
  },
})
