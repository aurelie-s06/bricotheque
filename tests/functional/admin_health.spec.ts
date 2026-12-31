import { test } from '@japa/runner'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import ace from '@adonisjs/core/services/ace'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import mail from '@adonisjs/mail/services/main'
import JobsWork from '#commands/jobs_work'
import SiteHealth from '#services/admin/site_health'
import DbBackup from '#services/admin/db_backup'
import { TestMail } from '#mails/account_mails'
import { FakeBricksetApi } from '#tests/helpers/brickset'
import { createUser, resetRateLimits } from '#tests/helpers/auth'
import { seedCatalogue } from '#tests/helpers/catalogue'
import { DateTime } from 'luxon'

const createAdmin = async () => {
  const admin = await createUser({ email: 'admin@example.com', username: 'admin' })
  admin.isAdmin = true
  await admin.save()
  return admin
}

test.group('Back office: site health', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => resetRateLimits())
  group.each.setup(async () => {
    SiteHealth.directory = await mkdtemp(join(tmpdir(), 'bricotheque-health-'))
  })
  group.each.teardown(() => {
    SiteHealth.directory = undefined
    SiteHealth.bricksetFactory = undefined
    DbBackup.directory = undefined
    mail.restore()
  })

  test('the cron check turns OK once jobs:work has run', async ({ client, assert }) => {
    const admin = await createAdmin()
    const before = await client.get('/admin/sante').loginAs(admin).withInertia()
    before.assertInertiaComponent('admin/health')
    assert.equal(before.inertiaProps.cron.status, 'error')

    const command = await ace.create(JobsWork, [])
    await command.exec()
    command.assertSucceeded()

    const after = await client.get('/admin/sante').loginAs(admin).withInertia()
    assert.equal(after.inertiaProps.cron.status, 'ok')
    assert.equal(after.inertiaProps.database.status, 'ok')
  })

  test('shows the end of the logs, hides idle lines, clears a log', async ({ client, assert }) => {
    const admin = await createAdmin()
    await writeFile(
      SiteHealth.logPath('jobs'),
      '[ info ] Aucun job en attente\n\u001B[32m[ success ] Job 3 terminé\u001B[39m\n[ info ] Aucun job en attente\n'
    )

    const page = await client.get('/admin/sante').loginAs(admin).withInertia()
    const jobs = page.inertiaProps.logs[0]
    assert.deepEqual(jobs.lines, ['[ success ] Job 3 terminé'])
    assert.equal(jobs.hiddenIdle, 2)
    assert.isFalse(page.inertiaProps.logs[1].exists)

    const all = await client.get('/admin/sante?tout=1').loginAs(admin).withInertia()
    assert.lengthOf(all.inertiaProps.logs[0].lines, 3)

    await client.post('/admin/sante/journaux/jobs/vider').loginAs(admin).withCsrfToken()
    assert.equal(await readFile(SiteHealth.logPath('jobs'), 'utf8'), '')

    const unknown = await client
      .post('/admin/sante/journaux/secret/vider')
      .loginAs(admin)
      .withCsrfToken()
    unknown.assertStatus(404)
  })

  test('sends a test email and checks the Brickset quota', async ({ client, assert }) => {
    const { mails } = mail.fake()
    const admin = await createAdmin()

    await client.post('/admin/sante/email').loginAs(admin).withCsrfToken()
    mails.assertSent(TestMail, ({ message }) => message.hasTo('admin@example.com'))

    SiteHealth.bricksetFactory = () => new FakeBricksetApi([], 42)
    const quota = await client
      .post('/admin/sante/brickset')
      .loginAs(admin)
      .withCsrfToken()
      .redirects(0)
    assert.include(quota.flashMessages().info, '42')
    assert.include(quota.flashMessages().info, '58')
  })

  test('shows the quotas of the keys, and the parts lists in the statistics', async ({
    client,
    assert,
  }) => {
    const admin = await createAdmin()
    SiteHealth.bricksetFactory = () => new FakeBricksetApi([], 37)
    const health = await client.get('/admin/sante').loginAs(admin).withInertia()
    assert.equal(health.inertiaProps.quotas.brickset.used, 37)
    assert.isTrue(health.inertiaProps.quotas.brickset.configured)
    const before = await client.get('/admin/statistiques').loginAs(admin).withInertia()

    const theme = 999_001
    await db.table('themes').insert({ id: theme, name: 'Health', slug: 'health' })
    const now = '2026-01-01 00:00:00'
    const set = (number: string, extra: Record<string, unknown>) => ({
      set_num: `${number}-1`,
      number,
      variant: 1,
      name: `Set ${number}`,
      slug: `set-${number}`,
      year: 2026,
      theme_id: theme,
      kind: 'set',
      num_parts: 100,
      created_at: now,
      ...extra,
    })
    await db
      .table('sets')
      .multiInsert([
        set('99101', { parts_fetched_at: now }),
        set('99102', { parts_requested_at: now }),
        set('99103', {}),
      ])

    const after = await client.get('/admin/statistiques').loginAs(admin).withInertia()
    const parts = after.inertiaProps.catalogue.parts
    const old = before.inertiaProps.catalogue.parts
    assert.equal(after.inertiaProps.catalogue.sets - before.inertiaProps.catalogue.sets, 3)
    assert.equal(parts.possible - old.possible, 3)
    assert.equal(parts.ready - old.ready, 1)
    assert.equal(parts.waiting - old.waiting, 1)
  })

  test('keeps the history of the quotas, the highest use of each day', async ({
    client,
    assert,
  }) => {
    const admin = await createAdmin()
    SiteHealth.bricksetFactory = () => new FakeBricksetApi([], 12)
    await client.get('/admin/sante').loginAs(admin).withInertia()
    SiteHealth.bricksetFactory = () => new FakeBricksetApi([], 5)
    const page = await client.get('/admin/sante').loginAs(admin).withInertia()

    const brickset = page.inertiaProps.quotas.history.brickset
    assert.lengthOf(brickset, 30)
    assert.deepInclude(brickset.at(-1), { used: 12, quota: 100 })
    assert.isNull(brickset[0].used)
    assert.equal(page.inertiaProps.quotas.history.pictures.at(-1).used, 0)
  })

  test('counts the translations of each of the last days', async ({ assert }) => {
    await seedCatalogue()
    const [first, second] = await db.from('sets').orderBy('id').limit(2).select('id')
    const [minifig] = await db.from('minifigs').orderBy('id').limit(1).select('id')
    await db
      .from('sets')
      .update({ description_fr_translated_at: null, name_fr_translated_at: null })
    await db.from('minifigs').update({ name_fr_translated_at: null })
    await db
      .from('sets')
      .whereIn('id', [first.id, second.id])
      .update({ description_fr_translated_at: '2026-12-29 22:10:00' })
    await db
      .from('sets')
      .where('id', first.id)
      .update({ name_fr_translated_at: '2026-12-30 08:00:00' })
    await db
      .from('minifigs')
      .where('id', minifig.id)
      .update({ name_fr_translated_at: '2026-12-30 09:00:00' })

    const days = await SiteHealth.translationsPerDay(3, DateTime.utc(2026, 12, 30, 12))
    assert.deepEqual(days, [
      { day: '2026-12-28', descriptions: 0, setNames: 0, minifigNames: 0 },
      { day: '2026-12-29', descriptions: 2, setNames: 0, minifigNames: 0 },
      { day: '2026-12-30', descriptions: 0, setNames: 1, minifigNames: 1 },
    ])
  })

  test('counts the broken and missing pictures', async ({ client, assert }) => {
    const admin = await createAdmin()
    const before = await client.get('/admin/sante').loginAs(admin).withInertia()
    const theme = 999_002
    await db.table('themes').insert({ id: theme, name: 'Pictures', slug: 'pictures' })
    const now = '2026-01-01 00:00:00'
    const set = (number: string, extra: Record<string, unknown>) => ({
      set_num: `${number}-1`,
      number,
      variant: 1,
      name: `Set ${number}`,
      slug: `set-${number}`,
      year: 2026,
      theme_id: theme,
      kind: 'set',
      num_parts: 10,
      created_at: now,
      ...extra,
    })
    await db.table('sets').multiInsert([
      set('99201', { img_url: 'https://example.com/a.jpg', img_broken_at: now }),
      set('99202', { img_url: null }),
      // Repaired by hand: not counted
      set('99203', {
        img_url: 'https://example.com/c.jpg',
        img_broken_at: now,
        img_url_manual: 'https://example.com/d.jpg',
      }),
    ])

    const after = await client.get('/admin/sante').loginAs(admin).withInertia()
    const images = after.inertiaProps.images
    assert.equal(images.broken.sets - before.inertiaProps.images.broken.sets, 1)
    assert.equal(images.missing.sets - before.inertiaProps.images.missing.sets, 1)
    assert.equal(images.status, 'warning')
    const list = await client.get('/admin/images').loginAs(admin).withInertia()
    assert.deepEqual(list.inertiaProps.counts, { broken: images.broken, missing: images.missing })
  })

  test('shows the backups of the database', async ({ client, assert }) => {
    const admin = await createAdmin()
    DbBackup.directory = await mkdtemp(join(tmpdir(), 'bricotheque-backups-'))
    const empty = await client.get('/admin/sante').loginAs(admin).withInertia()
    assert.equal(empty.inertiaProps.backups.status, 'warning')
    assert.isNull(empty.inertiaProps.backups.next)

    await writeFile(join(DbBackup.directory, 'bricotheque-2026-12-20-0330.sql.gz'), 'old')
    await writeFile(join(DbBackup.directory, 'bricotheque-2026-12-27-0330.sql.gz'), 'newest')
    await writeFile(join(DbBackup.directory, 'notes.txt'), 'ignored')
    const page = await client.get('/admin/sante').loginAs(admin).withInertia()
    const backups = page.inertiaProps.backups
    assert.equal(backups.status, 'ok')
    assert.deepEqual(
      backups.files.map((file: { name: string }) => file.name),
      ['bricotheque-2026-12-27-0330.sql.gz', 'bricotheque-2026-12-20-0330.sql.gz']
    )
    assert.equal(backups.files[0].size, 6)
  })

  test('shows the space used by the files of the site', async ({ client, assert }) => {
    const admin = await createAdmin()
    DbBackup.directory = await mkdtemp(join(tmpdir(), 'bricotheque-backups-'))
    await mkdir(join(SiteHealth.directory!, 'rebrickable', 'old'), { recursive: true })
    await writeFile(join(SiteHealth.directory!, 'rebrickable', 'sets.csv.gz'), '1234567890')
    await writeFile(join(SiteHealth.directory!, 'rebrickable', 'old', 'parts.csv.gz'), '12345')
    await writeFile(SiteHealth.logPath('sync'), 'abc')
    await writeFile(join(DbBackup.directory, 'bricotheque-2026-12-27-0330.sql.gz'), '12')

    const page = await client.get('/admin/sante').loginAs(admin).withInertia()
    const disk = page.inertiaProps.disk
    assert.equal(disk.status, 'ok')
    assert.equal(disk.total, 20)
    assert.deepEqual(disk.folders[0], { path: 'tmp/rebrickable', size: 15 })
    assert.deepInclude(disk.folders, { path: 'storage/backups', size: 2 })
  })
})
