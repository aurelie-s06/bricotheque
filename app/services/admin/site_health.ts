import { open, readdir, readFile, stat, truncate, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { DateTime } from 'luxon'
import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import env from '#start/env'
import TranslationCheck from '#services/translation/translation_check'
import NightlyTranslator from '#services/translation/nightly_translator'
import UntranslatedNames from '#services/translation/untranslated_names'
import NameFiles from '#services/translation/name_files'
import { setPath } from '#helpers/urls'
import BricksetClient from '#services/brickset/brickset_client'
import type { BricksetApi } from '#services/brickset/types'
import SetGallery from '#services/brickset/set_gallery'
import ImageHealth from '#services/admin/image_health'
import DbBackup, { BACKUP_EVERY, KEEP_BACKUPS } from '#services/admin/db_backup'
import QuotaHistory from '#services/admin/quota_history'
import { PARTS_AHEAD_PER_NIGHT } from '#services/rebrickable/set_parts_importer'

/** Days of the "translations per day" chart of the translations */
export const TRANSLATION_DAYS = 30

export type CheckStatus = 'ok' | 'warning' | 'error'

/** Logs written by the cron tasks (see docs/deploiement-o2switch.md) */
export const LOGS = { jobs: 'jobs.log', sync: 'sync.log' } as const
export type LogName = keyof typeof LOGS

/** Lines of the cron task when nothing is to do: hidden by default */
const IDLE_LINE = /Aucun job en attente/
/** Colors of the terminal, if any */
// eslint-disable-next-line no-control-regex
const ANSI = /\u001B\[[0-9;]*m/g
/** Only the end of a log is read */
const TAIL_BYTES = 64 * 1024

const CRON_LATE_MINUTES = 15
const SYNC_LATE_HOURS = 36
/** A weekly backup older than this is late */
const BACKUP_LATE_DAYS = 8
/** Above this, the files of the site deserve a look (o2switch counts them in the space) */
const DISK_WARNING_BYTES = 2 * 1024 ** 3
/** Latest translations shown */
const TRANSLATIONS_SHOWN = 10

/**
 * Health of the site for the back office: cron task, nightly update,
 * database, Brickset quota, emails and logs.
 */
export default class SiteHealth {
  /** Lets the tests replace the Brickset API */
  static bricksetFactory: (() => BricksetApi) | undefined

  /** Folder of the logs and of the heartbeat (the tests use their own) */
  static directory: string | undefined

  static #path(file: string) {
    return join(this.directory ?? app.makePath('tmp'), file)
  }

  static heartbeatPath() {
    return this.#path('jobs-heartbeat.txt')
  }

  static logPath(name: LogName) {
    return this.#path(LOGS[name])
  }

  static async recordHeartbeat() {
    await writeFile(this.heartbeatPath(), DateTime.utc().toISO()!)
  }

  /** Last run of `node ace jobs:work` (cron, every minute) */
  static async cron(now = DateTime.utc()) {
    let lastRun: DateTime | null = null
    try {
      const value = await readFile(this.heartbeatPath(), 'utf8')
      const parsed = DateTime.fromISO(value.trim())
      lastRun = parsed.isValid ? parsed : null
    } catch {
      lastRun = null
    }
    const minutes = lastRun ? now.diff(lastRun).as('minutes') : null
    const status: CheckStatus =
      minutes === null ? 'error' : minutes > CRON_LATE_MINUTES ? 'warning' : 'ok'
    return { status, lastRun: lastRun?.toISO() ?? null }
  }

  /** Last successful imports (nightly `sync:all`, or the button) */
  static async imports(now = DateTime.utc()) {
    const last = async (source: 'rebrickable' | 'brickset') => {
      const [row] = await db
        .from('import_runs')
        .where('source', source)
        .whereIn('status', ['completed', 'interrupted'])
        .max('finished_at as finishedAt')
      return row?.finishedAt ? DateTime.fromJSDate(new Date(row.finishedAt)) : null
    }
    const rebrickable = await last('rebrickable')
    const brickset = await last('brickset')
    const [failure] = await db
      .from('import_runs')
      .where('status', 'failed')
      .orderBy('id', 'desc')
      .limit(1)
      .select('source', 'started_at', 'error')
    // An old failure followed by a successful import of the same source is not news
    const failedAt = failure ? DateTime.fromJSDate(new Date(failure.started_at)) : null
    const succeededAt = failure?.source === 'brickset' ? brickset : rebrickable
    const lastFailure =
      failure && failedAt && (!succeededAt || failedAt > succeededAt) ? failure : null
    const late = (date: DateTime | null) => !date || now.diff(date).as('hours') > SYNC_LATE_HOURS
    const status: CheckStatus = !rebrickable
      ? 'error'
      : late(rebrickable) || late(brickset) || lastFailure
        ? 'warning'
        : 'ok'
    return {
      status,
      rebrickable: rebrickable?.toISO() ?? null,
      brickset: brickset?.toISO() ?? null,
      lastFailure: lastFailure
        ? {
            source: String(lastFailure.source),
            startedAt: new Date(lastFailure.started_at).toISOString(),
            error: String(lastFailure.error ?? '')
              .split('\n')[0]
              .slice(0, 160),
          }
        : null,
    }
  }

  /** Connection and size of the database (o2switch counts it in the quota) */
  static async database() {
    try {
      const [rows] = await db.rawQuery(
        'SELECT COALESCE(SUM(data_length + index_length), 0) AS size FROM information_schema.tables WHERE table_schema = DATABASE()'
      )
      return { status: 'ok' as CheckStatus, sizeBytes: Number(rows[0]?.size ?? 0) }
    } catch {
      return { status: 'error' as CheckStatus, sizeBytes: null }
    }
  }

  /** French descriptions: is the nightly translation on, what is left or to check */
  static async translations() {
    const toCheck = await TranslationCheck.setsToCheck()
    const configured = NightlyTranslator.isConfigured()
    const status: CheckStatus = toCheck.length > 0 || !configured ? 'warning' : 'ok'
    const [{ left }] = await db
      .from('sets')
      .where('description', '<>', '')
      .where((query) => query.whereNull('description_fr').orWhere('description_fr', ''))
      .count('* as left')
    return { status, configured, left: Number(left), toCheck: toCheck.length }
  }

  /** Progress of the translations: descriptions, names, days and latest sets */
  static async translationsProgress() {
    const toCheck = new Set(await TranslationCheck.setsToCheck())
    const translated = () =>
      db.from('sets').where('description', '<>', '').where('description_fr', '<>', '')
    const [{ total }] = await translated().count('* as total')
    const latest = await translated()
      .whereNotNull('description_fr_translated_at')
      .orderBy('description_fr_translated_at', 'desc')
      .orderBy('id', 'desc')
      .limit(TRANSLATIONS_SHOWN)
      .select('id', 'set_num', 'slug', 'name', 'description_fr_translated_at')
    const [{ left }] = await db
      .from('sets')
      .where('description', '<>', '')
      .where((query) => query.whereNull('description_fr').orWhere('description_fr', ''))
      .count('* as left')
    const namesLeft = await NameFiles.count()
    const namesDone = async (table: 'sets' | 'minifigs') => {
      const [row] = await db.from(table).whereNotNull('name_fr').count('* as done')
      return Number(row.done)
    }
    return {
      configured: NightlyTranslator.isConfigured(),
      descriptions: { done: Number(total), left: Number(left) },
      /** French names, translated in Claude Code sessions */
      names: {
        sets: { done: await namesDone('sets'), left: namesLeft.sets },
        minifigs: { done: await namesDone('minifigs'), left: namesLeft.minifigs },
      },
      /** Still in English on the French site */
      namesTodo:
        (await UntranslatedNames.count('sets')) + (await UntranslatedNames.count('minifigs')),
      toCheck: toCheck.size,
      latest: latest.map((row) => ({
        id: Number(row.id),
        setNum: String(row.set_num),
        name: String(row.name),
        url: setPath({ setNum: row.set_num, slug: row.slug }),
        translatedAt: new Date(row.description_fr_translated_at).toISOString(),
        ok: !toCheck.has(Number(row.id)),
      })),
      perDay: await this.translationsPerDay(),
    }
  }

  /**
   * Translations of each of the last days (UTC), every day present, oldest
   * first: descriptions of sets, names of sets, names of minifigs. A text
   * translated again counts on its last day.
   */
  static async translationsPerDay(days = TRANSLATION_DAYS, now: DateTime = DateTime.utc()) {
    const calendar = Array.from({ length: days }, (_, index) =>
      now.minus({ days: days - 1 - index }).toISODate()!
    )
    const since = `${calendar[0]} 00:00:00`
    // The day as text, so that no time zone moves it (the dates are stored in UTC)
    const count = async (table: 'sets' | 'minifigs', column: string) => {
      const rows: { day: string; total: number | string }[] = await db
        .from(table)
        .where(column, '>=', since)
        .groupByRaw(`DATE_FORMAT(${column}, '%Y-%m-%d')`)
        .select(db.raw(`DATE_FORMAT(${column}, '%Y-%m-%d') as day`))
        .count('* as total')
      return new Map(rows.map((row) => [String(row.day), Number(row.total)]))
    }
    const descriptions = await count('sets', 'description_fr_translated_at')
    const setNames = await count('sets', 'name_fr_translated_at')
    const minifigNames = await count('minifigs', 'name_fr_translated_at')
    return calendar.map((day) => ({
      day,
      descriptions: descriptions.get(day) ?? 0,
      setNames: setNames.get(day) ?? 0,
      minifigNames: minifigNames.get(day) ?? 0,
    }))
  }

  /**
   * Daily or monthly quotas of the API keys, saved in their history. Brickset
   * is asked how many calls were used today (that call is not counted).
   */
  static async quotas() {
    const bricksetKey = Boolean(this.bricksetFactory ?? env.get('BRICKSET_API_KEY')?.release())
    let bricksetUsed: number | null = null
    // In the tests, no real call to Brickset
    if (bricksetKey && (this.bricksetFactory || !app.inTest)) {
      try {
        const { used } = await this.bricksetCallsToday()
        bricksetUsed = used
      } catch {
        bricksetUsed = null
      }
    }
    const bricksetLimit = env.get('BRICKSET_DAILY_LIMIT') ?? 100
    const pictures = { used: await SetGallery.fetchedToday(), limit: SetGallery.dailyLimit() }
    const deepl = await NightlyTranslator.usage()

    if (deepl) await QuotaHistory.record('deepl', deepl.used, deepl.limit)
    if (bricksetUsed !== null) await QuotaHistory.record('brickset', bricksetUsed, bricksetLimit)
    await QuotaHistory.record('pictures', pictures.used, pictures.limit)

    return {
      /** Free DeepL quota of the month (descriptions) */
      deepl,
      brickset: { configured: bricksetKey, used: bricksetUsed, limit: bricksetLimit },
      /** Additional pictures: part of the Brickset quota kept for them */
      pictures,
      /** No quota: the public files of the CDN each night (the API is blocked on the server) */
      rebrickable: { configured: Boolean(env.get('REBRICKABLE_API_KEY')?.release()) },
      deeplPerNight: NightlyTranslator.perNight(),
      /** The last 30 days of each key */
      history: await QuotaHistory.history(),
    }
  }

  /**
   * Pictures of the catalogue: broken (found by the nightly check or
   * reported) and missing, without a manual picture to replace them.
   */
  static async images() {
    const count = async (kind: 'sets' | 'minifigs', state: 'broken' | 'missing') => {
      const query = db.from(kind).whereNull('img_url_manual')
      if (state === 'broken') query.whereNotNull('img_broken_at')
      else query.whereNull('img_url')
      const [row] = await query.count('* as total')
      return Number(row.total)
    }
    const broken = {
      sets: await count('sets', 'broken'),
      minifigs: await count('minifigs', 'broken'),
    }
    const missing = {
      sets: await count('sets', 'missing'),
      minifigs: await count('minifigs', 'missing'),
    }
    const status: CheckStatus = broken.sets + broken.minifigs > 0 ? 'warning' : 'ok'
    return { status, broken, missing, check: await ImageHealth.summary() }
  }

  /** Size of a file or of a folder and all it contains (0 when missing) */
  static async #sizeOf(path: string): Promise<number> {
    let info
    try {
      info = await stat(path)
    } catch {
      return 0
    }
    if (!info.isDirectory()) return info.size
    let total = 0
    for (const entry of await readdir(path)) total += await this.#sizeOf(join(path, entry))
    return total
  }

  /**
   * Space used by the files the site writes itself: each folder of tmp
   * (Rebrickable files, Brickset cache…), the logs, the backups.
   */
  static async disk() {
    const tmp = this.directory ?? app.makePath('tmp')
    const folders: { path: string; size: number }[] = []
    let logs = 0
    let entries: import('node:fs').Dirent[] = []
    try {
      entries = await readdir(tmp, { withFileTypes: true })
    } catch {
      entries = []
    }
    for (const entry of entries) {
      const size = await this.#sizeOf(join(tmp, entry.name))
      if (entry.isDirectory()) folders.push({ path: `tmp/${entry.name}`, size })
      else logs += size
    }
    folders.push({ path: 'tmp/*.log', size: logs })
    folders.push({ path: 'storage/backups', size: await this.#sizeOf(DbBackup.folder()) })
    folders.sort((a, b) => b.size - a.size)
    const total = folders.reduce((sum, folder) => sum + folder.size, 0)
    const status: CheckStatus = total > DISK_WARNING_BYTES ? 'warning' : 'ok'
    return { status, total, warningBytes: DISK_WARNING_BYTES, folders }
  }

  /** Weekly backups of the database (storage/backups), newest first */
  static async backups(now: DateTime = DateTime.utc()) {
    const files = await DbBackup.list()
    const last = files[0] ?? null
    const age = last ? now.diff(DateTime.fromISO(last.createdAt)).as('days') : null
    const status: CheckStatus = age === null || age > BACKUP_LATE_DAYS ? 'warning' : 'ok'
    return {
      status,
      files,
      keep: KEEP_BACKUPS,
      /** The nightly update makes the next one once this date is past */
      next: last ? DateTime.fromISO(last.createdAt).plus(BACKUP_EVERY).toISO() : null,
    }
  }

  /** Figures of the catalogue: sets, minifigs, parts lists, pictures */
  static async catalogue() {
    const count = async (query: ReturnType<typeof db.from>) => {
      const [row] = await query.count('* as total')
      return Number(row.total)
    }
    const owned = db.from('user_sets').where('status', 'owned').select('set_id')
    return {
      sets: await count(db.from('sets').where('kind', 'set')),
      minifigs: await count(db.from('minifigs')),
      parts: {
        /** Sets that can have a list (a set with parts) */
        possible: await count(db.from('sets').where('kind', 'set').where('num_parts', '>', 0)),
        ready: await count(db.from('sets').whereNotNull('parts_fetched_at')),
        /** Asked for on the site or in a collection, filled next night */
        waiting: await count(
          db
            .from('sets')
            .whereNull('parts_fetched_at')
            .where((query) => query.whereNotNull('parts_requested_at').orWhereIn('id', owned))
        ),
        aheadPerNight: PARTS_AHEAD_PER_NIGHT,
      },
      pictures: await count(db.from('sets').whereNotNull('additional_images_fetched_at')),
      descriptions: await count(db.from('sets').where('description', '<>', '')),
    }
  }

  static environment() {
    return {
      node: process.version,
      mode: app.inProduction ? 'production' : app.nodeEnvironment,
      uptimeSeconds: Math.round(process.uptime()),
      bricksetKey: Boolean(env.get('BRICKSET_API_KEY')?.release()),
      mailer: String(env.get('MAIL_MAILER') ?? 'smtp'),
    }
  }

  /** Calls used today on the Brickset key (one API call, not counted in the quota) */
  static async bricksetCallsToday() {
    const api =
      this.bricksetFactory?.() ?? new BricksetClient(env.get('BRICKSET_API_KEY')?.release() ?? '')
    return {
      used: await api.getSetsCallsToday(),
      limit: env.get('BRICKSET_DAILY_LIMIT') ?? 100,
    }
  }

  /** End of a log, newest line last */
  static async readLog(name: LogName, { showIdle = false, maxLines = 200 } = {}) {
    const path = this.logPath(name)
    let size = 0
    let modifiedAt: string | null = null
    try {
      const info = await stat(path)
      size = info.size
      modifiedAt = info.mtime.toISOString()
    } catch {
      return { name, exists: false, size: 0, modifiedAt: null, lines: [], hiddenIdle: 0 }
    }

    const start = Math.max(0, size - TAIL_BYTES)
    const file = await open(path, 'r')
    let text = ''
    try {
      const buffer = Buffer.alloc(size - start)
      await file.read(buffer, 0, buffer.length, start)
      text = buffer.toString('utf8')
    } finally {
      await file.close()
    }
    let lines = text.replace(ANSI, '').split('\n')
    // The first line may be cut in the middle
    if (start > 0) lines = lines.slice(1)
    lines = lines.filter((line) => line.trim() !== '')
    const visible = showIdle ? lines : lines.filter((line) => !IDLE_LINE.test(line))
    return {
      name,
      exists: true,
      size,
      modifiedAt,
      lines: visible.slice(-maxLines),
      hiddenIdle: lines.length - visible.length,
    }
  }

  static async clearLog(name: LogName) {
    try {
      await truncate(this.logPath(name), 0)
    } catch {
      // nothing to clear
    }
  }
}
