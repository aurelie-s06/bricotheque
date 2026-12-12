/**
 * Installing the site as an application (PWA).
 *
 * - Chrome, Edge, Android: the browser gives an event that opens its own
 *   install window ("native").
 * - Safari (iPhone, iPad, Mac): no such event, we explain the two steps.
 * - Other browsers: nothing is offered.
 *
 * Loaded by app.tsx, so that the event is caught as soon as possible.
 */
export type InstallMethod = 'none' | 'installed' | 'native' | 'ios' | 'mac' | 'menu'

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/** "Later" hides the proposal for this long; the footer link stays */
const SNOOZE_DAYS = 30
const SNOOZE_KEY = 'install-later'

let deferred: InstallPromptEvent | null = null
let method: InstallMethod = 'none'
let snoozed = false

const listeners = new Set<() => void>()
const helpListeners = new Set<() => void>()
const changed = () => listeners.forEach((listener) => listener())

/** Already opened as an application (window without address bar) */
function isInstalledWindow() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

function manualMethod(): InstallMethod {
  const agent = navigator.userAgent
  // Browsers inside other apps cannot install anything
  if (/FBAN|FBAV|Instagram/.test(agent)) return 'none'
  // An iPad says it is a Mac, but a Mac has no touch screen
  const isIPad = /Macintosh/.test(agent) && navigator.maxTouchPoints > 1
  if (/iPhone|iPad|iPod/.test(agent) || isIPad) return 'ios'
  // "Add to Dock" exists since Safari 17
  const safari = /Macintosh.*Version\/(\d+).*Safari\//.exec(agent)
  return safari && Number(safari[1]) >= 17 ? 'mac' : 'none'
}

/** The storage can be blocked by the browser: the proposal then comes back */
function readSnooze() {
  try {
    return Number(localStorage.getItem(SNOOZE_KEY)) > Date.now()
  } catch {
    return false
  }
}

export function snoozeInstall() {
  snoozed = true
  try {
    localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_DAYS * 86_400_000))
  } catch {
    // only hidden until the next visit
  }
  changed()
}

/** Opens the window of the browser, or our explanations */
export async function installApp() {
  if (!deferred) {
    helpListeners.forEach((listener) => listener())
    return
  }
  const event = deferred
  // The event works only once: afterwards, the menu of the browser remains
  deferred = null
  await event.prompt()
  const { outcome } = await event.userChoice
  if (!deferred) method = outcome === 'accepted' ? 'installed' : 'menu'
  snoozeInstall()
}

if (typeof window !== 'undefined') {
  snoozed = readSnooze()
  if (isInstalledWindow()) {
    method = 'installed'
  } else {
    method = manualMethod()
    window.addEventListener('beforeinstallprompt', (event) => {
      // Our own proposal replaces the one of the browser
      event.preventDefault()
      deferred = event as InstallPromptEvent
      method = 'native'
      changed()
    })
    window.addEventListener('appinstalled', () => {
      deferred = null
      method = 'installed'
      changed()
    })
  }
}

/* For useSyncExternalStore */
export function subscribeInstall(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
export const installMethod = () => method
export const installSnoozed = () => snoozed

export function onInstallHelp(listener: () => void) {
  helpListeners.add(listener)
  return () => {
    helpListeners.delete(listener)
  }
}
