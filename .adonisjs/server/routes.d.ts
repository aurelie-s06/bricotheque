import '@adonisjs/core/types/http'

type ParamValue = string | number | bigint | boolean

export type ScannedRoutes = {
  ALL: {
    'home': { paramsTuple?: []; params?: {} }
    'sets.index': { paramsTuple?: []; params?: {} }
    'sets.show': { paramsTuple: [ParamValue]; params: {'ref': ParamValue} }
    'sets.parts': { paramsTuple: [ParamValue]; params: {'ref': ParamValue} }
    'sets.parts_load': { paramsTuple: [ParamValue]; params: {'ref': ParamValue} }
    'news.current': { paramsTuple?: []; params?: {} }
    'news.added': { paramsTuple?: []; params?: {} }
    'news.retiring': { paramsTuple?: []; params?: {} }
    'news.retiring_month': { paramsTuple: [ParamValue]; params: {'month': ParamValue} }
    'news.month': { paramsTuple: [ParamValue]; params: {'month': ParamValue} }
    'themes.index': { paramsTuple?: []; params?: {} }
    'themes.show': { paramsTuple: [ParamValue]; params: {'slug': ParamValue} }
    'minifigs.index': { paramsTuple?: []; params?: {} }
    'minifigs.show': { paramsTuple: [ParamValue]; params: {'ref': ParamValue} }
    'pages.about': { paramsTuple?: []; params?: {} }
    'pages.legal': { paramsTuple?: []; params?: {} }
    'pages.privacy': { paramsTuple?: []; params?: {} }
    'pages.terms': { paramsTuple?: []; params?: {} }
    'pages.site_map': { paramsTuple?: []; params?: {} }
    'robots': { paramsTuple?: []; params?: {} }
    'sitemap.index': { paramsTuple?: []; params?: {} }
    'sitemap.show': { paramsTuple: [ParamValue]; params: {'name': ParamValue} }
    'search': { paramsTuple?: []; params?: {} }
    'search.suggestions': { paramsTuple?: []; params?: {} }
    'locale.switch': { paramsTuple: [ParamValue]; params: {'locale': ParamValue} }
    'email.verify': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'new_account.create': { paramsTuple?: []; params?: {} }
    'new_account.store': { paramsTuple?: []; params?: {} }
    'email.pending': { paramsTuple?: []; params?: {} }
    'email.resend': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'session.store': { paramsTuple?: []; params?: {} }
    'password.forgot': { paramsTuple?: []; params?: {} }
    'password.send': { paramsTuple?: []; params?: {} }
    'password.reset': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'password.update': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'session.destroy': { paramsTuple?: []; params?: {} }
    'account.show': { paramsTuple?: []; params?: {} }
    'account.update_username': { paramsTuple?: []; params?: {} }
    'account.update_email': { paramsTuple?: []; params?: {} }
    'account.update_password': { paramsTuple?: []; params?: {} }
    'account.destroy': { paramsTuple?: []; params?: {} }
    'account.add_owned_minifigs': { paramsTuple?: []; params?: {} }
    'account.minifig_prompt': { paramsTuple?: []; params?: {} }
    'wishlist_alerts.prompt': { paramsTuple?: []; params?: {} }
    'account.refresh_parts_price': { paramsTuple?: []; params?: {} }
    'account.update_preferences': { paramsTuple?: []; params?: {} }
    'dashboard': { paramsTuple?: []; params?: {} }
    'year.current': { paramsTuple?: []; params?: {} }
    'year.show': { paramsTuple: [ParamValue]; params: {'year': ParamValue} }
    'collection.index': { paramsTuple?: []; params?: {} }
    'wishlist.index': { paramsTuple?: []; params?: {} }
    'collection.missing_minifigs': { paramsTuple?: []; params?: {} }
    'collection.add_missing_minifigs': { paramsTuple?: []; params?: {} }
    'collection.to_fill': { paramsTuple?: []; params?: {} }
    'collection.missing_parts': { paramsTuple?: []; params?: {} }
    'collection.missing_parts_export': { paramsTuple?: []; params?: {} }
    'collection.missing_part_found': { paramsTuple?: []; params?: {} }
    'collection.set_missing_parts': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'collection.set_missing_parts_export': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'wishlist.share': { paramsTuple?: []; params?: {} }
    'wishlist.unshare': { paramsTuple?: []; params?: {} }
    'collection.quick_add': { paramsTuple?: []; params?: {} }
    'collection.undo': { paramsTuple?: []; params?: {} }
    'collection.release_alert': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'collection.add_set_minifigs': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'collection.set_entry': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'collection.set_details': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'collection.set_build': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'collection.minifig_details': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'collection.toggle': { paramsTuple: [ParamValue,ParamValue,ParamValue]; params: {'kind': ParamValue,'id': ParamValue,'status': ParamValue} }
    'wishlist.shared': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'wishlist_alerts.unsubscribe': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'new_sets_alerts.unsubscribe': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.dashboard': { paramsTuple?: []; params?: {} }
    'admin.stats': { paramsTuple?: []; params?: {} }
    'admin.health': { paramsTuple?: []; params?: {} }
    'admin.health.brickset': { paramsTuple?: []; params?: {} }
    'admin.health.email': { paramsTuple?: []; params?: {} }
    'admin.health.clearLog': { paramsTuple: [ParamValue]; params: {'name': ParamValue} }
    'admin.users': { paramsTuple?: []; params?: {} }
    'admin.users.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.users.confirmation': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.users.role': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.users.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.manual': { paramsTuple?: []; params?: {} }
    'admin.manual.create': { paramsTuple?: []; params?: {} }
    'admin.manual.store': { paramsTuple: [ParamValue]; params: {'kind': ParamValue} }
    'admin.manual.merge': { paramsTuple: [ParamValue,ParamValue]; params: {'kind': ParamValue,'id': ParamValue} }
    'admin.images': { paramsTuple?: []; params?: {} }
    'admin.images.check': { paramsTuple?: []; params?: {} }
    'admin.images.edit': { paramsTuple: [ParamValue,ParamValue]; params: {'kind': ParamValue,'id': ParamValue} }
    'admin.images.update': { paramsTuple: [ParamValue,ParamValue]; params: {'kind': ParamValue,'id': ParamValue} }
    'admin.images.broken': { paramsTuple: [ParamValue,ParamValue]; params: {'kind': ParamValue,'id': ParamValue} }
    'admin.catalogue': { paramsTuple?: []; params?: {} }
    'admin.catalogue.edit': { paramsTuple: [ParamValue,ParamValue]; params: {'kind': ParamValue,'id': ParamValue} }
    'admin.catalogue.update': { paramsTuple: [ParamValue,ParamValue]; params: {'kind': ParamValue,'id': ParamValue} }
    'admin.catalogue.release': { paramsTuple: [ParamValue,ParamValue]; params: {'kind': ParamValue,'id': ParamValue} }
    'admin.partsLists': { paramsTuple?: []; params?: {} }
    'admin.translations': { paramsTuple?: []; params?: {} }
    'admin.translations.progress': { paramsTuple?: []; params?: {} }
    'admin.names': { paramsTuple?: []; params?: {} }
    'admin.names.update': { paramsTuple: [ParamValue,ParamValue]; params: {'kind': ParamValue,'id': ParamValue} }
    'admin.translations.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.translations.accept': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.updates': { paramsTuple?: []; params?: {} }
    'admin.updates.store': { paramsTuple?: []; params?: {} }
  }
  GET: {
    'home': { paramsTuple?: []; params?: {} }
    'sets.index': { paramsTuple?: []; params?: {} }
    'sets.show': { paramsTuple: [ParamValue]; params: {'ref': ParamValue} }
    'sets.parts': { paramsTuple: [ParamValue]; params: {'ref': ParamValue} }
    'news.current': { paramsTuple?: []; params?: {} }
    'news.added': { paramsTuple?: []; params?: {} }
    'news.retiring': { paramsTuple?: []; params?: {} }
    'news.retiring_month': { paramsTuple: [ParamValue]; params: {'month': ParamValue} }
    'news.month': { paramsTuple: [ParamValue]; params: {'month': ParamValue} }
    'themes.index': { paramsTuple?: []; params?: {} }
    'themes.show': { paramsTuple: [ParamValue]; params: {'slug': ParamValue} }
    'minifigs.index': { paramsTuple?: []; params?: {} }
    'minifigs.show': { paramsTuple: [ParamValue]; params: {'ref': ParamValue} }
    'pages.about': { paramsTuple?: []; params?: {} }
    'pages.legal': { paramsTuple?: []; params?: {} }
    'pages.privacy': { paramsTuple?: []; params?: {} }
    'pages.terms': { paramsTuple?: []; params?: {} }
    'pages.site_map': { paramsTuple?: []; params?: {} }
    'robots': { paramsTuple?: []; params?: {} }
    'sitemap.index': { paramsTuple?: []; params?: {} }
    'sitemap.show': { paramsTuple: [ParamValue]; params: {'name': ParamValue} }
    'search': { paramsTuple?: []; params?: {} }
    'search.suggestions': { paramsTuple?: []; params?: {} }
    'locale.switch': { paramsTuple: [ParamValue]; params: {'locale': ParamValue} }
    'email.verify': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'new_account.create': { paramsTuple?: []; params?: {} }
    'email.pending': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'password.forgot': { paramsTuple?: []; params?: {} }
    'password.reset': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'account.show': { paramsTuple?: []; params?: {} }
    'dashboard': { paramsTuple?: []; params?: {} }
    'year.current': { paramsTuple?: []; params?: {} }
    'year.show': { paramsTuple: [ParamValue]; params: {'year': ParamValue} }
    'collection.index': { paramsTuple?: []; params?: {} }
    'wishlist.index': { paramsTuple?: []; params?: {} }
    'collection.missing_minifigs': { paramsTuple?: []; params?: {} }
    'collection.to_fill': { paramsTuple?: []; params?: {} }
    'collection.missing_parts': { paramsTuple?: []; params?: {} }
    'collection.missing_parts_export': { paramsTuple?: []; params?: {} }
    'collection.set_missing_parts_export': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'wishlist.shared': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'wishlist_alerts.unsubscribe': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'new_sets_alerts.unsubscribe': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.dashboard': { paramsTuple?: []; params?: {} }
    'admin.stats': { paramsTuple?: []; params?: {} }
    'admin.health': { paramsTuple?: []; params?: {} }
    'admin.users': { paramsTuple?: []; params?: {} }
    'admin.users.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.manual': { paramsTuple?: []; params?: {} }
    'admin.manual.create': { paramsTuple?: []; params?: {} }
    'admin.images': { paramsTuple?: []; params?: {} }
    'admin.images.edit': { paramsTuple: [ParamValue,ParamValue]; params: {'kind': ParamValue,'id': ParamValue} }
    'admin.catalogue': { paramsTuple?: []; params?: {} }
    'admin.catalogue.edit': { paramsTuple: [ParamValue,ParamValue]; params: {'kind': ParamValue,'id': ParamValue} }
    'admin.partsLists': { paramsTuple?: []; params?: {} }
    'admin.translations': { paramsTuple?: []; params?: {} }
    'admin.translations.progress': { paramsTuple?: []; params?: {} }
    'admin.names': { paramsTuple?: []; params?: {} }
    'admin.updates': { paramsTuple?: []; params?: {} }
  }
  HEAD: {
    'home': { paramsTuple?: []; params?: {} }
    'sets.index': { paramsTuple?: []; params?: {} }
    'sets.show': { paramsTuple: [ParamValue]; params: {'ref': ParamValue} }
    'sets.parts': { paramsTuple: [ParamValue]; params: {'ref': ParamValue} }
    'news.current': { paramsTuple?: []; params?: {} }
    'news.added': { paramsTuple?: []; params?: {} }
    'news.retiring': { paramsTuple?: []; params?: {} }
    'news.retiring_month': { paramsTuple: [ParamValue]; params: {'month': ParamValue} }
    'news.month': { paramsTuple: [ParamValue]; params: {'month': ParamValue} }
    'themes.index': { paramsTuple?: []; params?: {} }
    'themes.show': { paramsTuple: [ParamValue]; params: {'slug': ParamValue} }
    'minifigs.index': { paramsTuple?: []; params?: {} }
    'minifigs.show': { paramsTuple: [ParamValue]; params: {'ref': ParamValue} }
    'pages.about': { paramsTuple?: []; params?: {} }
    'pages.legal': { paramsTuple?: []; params?: {} }
    'pages.privacy': { paramsTuple?: []; params?: {} }
    'pages.terms': { paramsTuple?: []; params?: {} }
    'pages.site_map': { paramsTuple?: []; params?: {} }
    'robots': { paramsTuple?: []; params?: {} }
    'sitemap.index': { paramsTuple?: []; params?: {} }
    'sitemap.show': { paramsTuple: [ParamValue]; params: {'name': ParamValue} }
    'search': { paramsTuple?: []; params?: {} }
    'search.suggestions': { paramsTuple?: []; params?: {} }
    'locale.switch': { paramsTuple: [ParamValue]; params: {'locale': ParamValue} }
    'email.verify': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'new_account.create': { paramsTuple?: []; params?: {} }
    'email.pending': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'password.forgot': { paramsTuple?: []; params?: {} }
    'password.reset': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'account.show': { paramsTuple?: []; params?: {} }
    'dashboard': { paramsTuple?: []; params?: {} }
    'year.current': { paramsTuple?: []; params?: {} }
    'year.show': { paramsTuple: [ParamValue]; params: {'year': ParamValue} }
    'collection.index': { paramsTuple?: []; params?: {} }
    'wishlist.index': { paramsTuple?: []; params?: {} }
    'collection.missing_minifigs': { paramsTuple?: []; params?: {} }
    'collection.to_fill': { paramsTuple?: []; params?: {} }
    'collection.missing_parts': { paramsTuple?: []; params?: {} }
    'collection.missing_parts_export': { paramsTuple?: []; params?: {} }
    'collection.set_missing_parts_export': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'wishlist.shared': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'wishlist_alerts.unsubscribe': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'new_sets_alerts.unsubscribe': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.dashboard': { paramsTuple?: []; params?: {} }
    'admin.stats': { paramsTuple?: []; params?: {} }
    'admin.health': { paramsTuple?: []; params?: {} }
    'admin.users': { paramsTuple?: []; params?: {} }
    'admin.users.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.manual': { paramsTuple?: []; params?: {} }
    'admin.manual.create': { paramsTuple?: []; params?: {} }
    'admin.images': { paramsTuple?: []; params?: {} }
    'admin.images.edit': { paramsTuple: [ParamValue,ParamValue]; params: {'kind': ParamValue,'id': ParamValue} }
    'admin.catalogue': { paramsTuple?: []; params?: {} }
    'admin.catalogue.edit': { paramsTuple: [ParamValue,ParamValue]; params: {'kind': ParamValue,'id': ParamValue} }
    'admin.partsLists': { paramsTuple?: []; params?: {} }
    'admin.translations': { paramsTuple?: []; params?: {} }
    'admin.translations.progress': { paramsTuple?: []; params?: {} }
    'admin.names': { paramsTuple?: []; params?: {} }
    'admin.updates': { paramsTuple?: []; params?: {} }
  }
  POST: {
    'sets.parts_load': { paramsTuple: [ParamValue]; params: {'ref': ParamValue} }
    'new_account.store': { paramsTuple?: []; params?: {} }
    'email.resend': { paramsTuple?: []; params?: {} }
    'session.store': { paramsTuple?: []; params?: {} }
    'password.send': { paramsTuple?: []; params?: {} }
    'password.update': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'session.destroy': { paramsTuple?: []; params?: {} }
    'account.add_owned_minifigs': { paramsTuple?: []; params?: {} }
    'account.minifig_prompt': { paramsTuple?: []; params?: {} }
    'wishlist_alerts.prompt': { paramsTuple?: []; params?: {} }
    'account.refresh_parts_price': { paramsTuple?: []; params?: {} }
    'collection.add_missing_minifigs': { paramsTuple?: []; params?: {} }
    'wishlist.share': { paramsTuple?: []; params?: {} }
    'wishlist.unshare': { paramsTuple?: []; params?: {} }
    'collection.quick_add': { paramsTuple?: []; params?: {} }
    'collection.undo': { paramsTuple?: []; params?: {} }
    'collection.release_alert': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'collection.add_set_minifigs': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'collection.toggle': { paramsTuple: [ParamValue,ParamValue,ParamValue]; params: {'kind': ParamValue,'id': ParamValue,'status': ParamValue} }
    'admin.health.brickset': { paramsTuple?: []; params?: {} }
    'admin.health.email': { paramsTuple?: []; params?: {} }
    'admin.health.clearLog': { paramsTuple: [ParamValue]; params: {'name': ParamValue} }
    'admin.users.confirmation': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.manual.store': { paramsTuple: [ParamValue]; params: {'kind': ParamValue} }
    'admin.manual.merge': { paramsTuple: [ParamValue,ParamValue]; params: {'kind': ParamValue,'id': ParamValue} }
    'admin.images.check': { paramsTuple?: []; params?: {} }
    'admin.images.broken': { paramsTuple: [ParamValue,ParamValue]; params: {'kind': ParamValue,'id': ParamValue} }
    'admin.catalogue.release': { paramsTuple: [ParamValue,ParamValue]; params: {'kind': ParamValue,'id': ParamValue} }
    'admin.translations.accept': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.updates.store': { paramsTuple?: []; params?: {} }
  }
  PUT: {
    'account.update_username': { paramsTuple?: []; params?: {} }
    'account.update_email': { paramsTuple?: []; params?: {} }
    'account.update_password': { paramsTuple?: []; params?: {} }
    'account.update_preferences': { paramsTuple?: []; params?: {} }
    'collection.set_missing_parts': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'collection.set_entry': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'collection.set_details': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'collection.set_build': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'collection.minifig_details': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.users.role': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.images.update': { paramsTuple: [ParamValue,ParamValue]; params: {'kind': ParamValue,'id': ParamValue} }
    'admin.catalogue.update': { paramsTuple: [ParamValue,ParamValue]; params: {'kind': ParamValue,'id': ParamValue} }
    'admin.names.update': { paramsTuple: [ParamValue,ParamValue]; params: {'kind': ParamValue,'id': ParamValue} }
    'admin.translations.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  DELETE: {
    'account.destroy': { paramsTuple?: []; params?: {} }
    'collection.missing_part_found': { paramsTuple?: []; params?: {} }
    'admin.users.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
}
declare module '@adonisjs/core/types/http' {
  export interface RoutesList extends ScannedRoutes {}
}