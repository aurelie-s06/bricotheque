/* eslint-disable prettier/prettier */
import type { routes } from './index.ts'

export interface ApiDefinition {
  home: typeof routes['home']
  sets: {
    index: typeof routes['sets.index']
    show: typeof routes['sets.show']
    parts: typeof routes['sets.parts']
    partsLoad: typeof routes['sets.parts_load']
  }
  news: {
    current: typeof routes['news.current']
    added: typeof routes['news.added']
    retiring: typeof routes['news.retiring']
    retiringMonth: typeof routes['news.retiring_month']
    month: typeof routes['news.month']
  }
  themes: {
    index: typeof routes['themes.index']
    show: typeof routes['themes.show']
  }
  minifigs: {
    index: typeof routes['minifigs.index']
    show: typeof routes['minifigs.show']
  }
  pages: {
    about: typeof routes['pages.about']
    legal: typeof routes['pages.legal']
    privacy: typeof routes['pages.privacy']
    terms: typeof routes['pages.terms']
    siteMap: typeof routes['pages.site_map']
  }
  robots: typeof routes['robots']
  sitemap: {
    index: typeof routes['sitemap.index']
    show: typeof routes['sitemap.show']
  }
  search: typeof routes['search'] & {
    suggestions: typeof routes['search.suggestions']
  }
  locale: {
    switch: typeof routes['locale.switch']
  }
  email: {
    verify: typeof routes['email.verify']
    pending: typeof routes['email.pending']
    resend: typeof routes['email.resend']
  }
  newAccount: {
    create: typeof routes['new_account.create']
    store: typeof routes['new_account.store']
  }
  session: {
    create: typeof routes['session.create']
    store: typeof routes['session.store']
    destroy: typeof routes['session.destroy']
  }
  password: {
    forgot: typeof routes['password.forgot']
    send: typeof routes['password.send']
    reset: typeof routes['password.reset']
    update: typeof routes['password.update']
  }
  account: {
    show: typeof routes['account.show']
    updateUsername: typeof routes['account.update_username']
    updateEmail: typeof routes['account.update_email']
    updatePassword: typeof routes['account.update_password']
    destroy: typeof routes['account.destroy']
    addOwnedMinifigs: typeof routes['account.add_owned_minifigs']
    minifigPrompt: typeof routes['account.minifig_prompt']
    refreshPartsPrice: typeof routes['account.refresh_parts_price']
    updatePreferences: typeof routes['account.update_preferences']
  }
  wishlistAlerts: {
    prompt: typeof routes['wishlist_alerts.prompt']
    unsubscribe: typeof routes['wishlist_alerts.unsubscribe']
  }
  dashboard: typeof routes['dashboard']
  year: {
    current: typeof routes['year.current']
    show: typeof routes['year.show']
  }
  collection: {
    index: typeof routes['collection.index']
    missingMinifigs: typeof routes['collection.missing_minifigs']
    addMissingMinifigs: typeof routes['collection.add_missing_minifigs']
    toFill: typeof routes['collection.to_fill']
    missingParts: typeof routes['collection.missing_parts']
    missingPartsExport: typeof routes['collection.missing_parts_export']
    missingPartFound: typeof routes['collection.missing_part_found']
    setMissingParts: typeof routes['collection.set_missing_parts']
    setMissingPartsExport: typeof routes['collection.set_missing_parts_export']
    quickAdd: typeof routes['collection.quick_add']
    undo: typeof routes['collection.undo']
    releaseAlert: typeof routes['collection.release_alert']
    addSetMinifigs: typeof routes['collection.add_set_minifigs']
    setEntry: typeof routes['collection.set_entry']
    setDetails: typeof routes['collection.set_details']
    setBuild: typeof routes['collection.set_build']
    minifigDetails: typeof routes['collection.minifig_details']
    toggle: typeof routes['collection.toggle']
  }
  wishlist: {
    index: typeof routes['wishlist.index']
    share: typeof routes['wishlist.share']
    unshare: typeof routes['wishlist.unshare']
    shared: typeof routes['wishlist.shared']
  }
  newSetsAlerts: {
    unsubscribe: typeof routes['new_sets_alerts.unsubscribe']
  }
  admin: {
    dashboard: typeof routes['admin.dashboard']
    stats: typeof routes['admin.stats']
    health: typeof routes['admin.health'] & {
      brickset: typeof routes['admin.health.brickset']
      email: typeof routes['admin.health.email']
      clearLog: typeof routes['admin.health.clearLog']
    }
    users: typeof routes['admin.users'] & {
      show: typeof routes['admin.users.show']
      confirmation: typeof routes['admin.users.confirmation']
      role: typeof routes['admin.users.role']
      destroy: typeof routes['admin.users.destroy']
    }
    manual: typeof routes['admin.manual'] & {
      create: typeof routes['admin.manual.create']
      store: typeof routes['admin.manual.store']
      merge: typeof routes['admin.manual.merge']
    }
    images: typeof routes['admin.images'] & {
      check: typeof routes['admin.images.check']
      edit: typeof routes['admin.images.edit']
      update: typeof routes['admin.images.update']
      broken: typeof routes['admin.images.broken']
    }
    catalogue: typeof routes['admin.catalogue'] & {
      edit: typeof routes['admin.catalogue.edit']
      update: typeof routes['admin.catalogue.update']
      release: typeof routes['admin.catalogue.release']
    }
    partsLists: typeof routes['admin.partsLists']
    translations: typeof routes['admin.translations'] & {
      progress: typeof routes['admin.translations.progress']
      update: typeof routes['admin.translations.update']
      accept: typeof routes['admin.translations.accept']
    }
    names: typeof routes['admin.names'] & {
      update: typeof routes['admin.names.update']
    }
    updates: typeof routes['admin.updates'] & {
      store: typeof routes['admin.updates.store']
    }
  }
}
