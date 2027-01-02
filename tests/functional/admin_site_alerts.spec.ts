import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import testUtils from '@adonisjs/core/services/test_utils'
import mail from '@adonisjs/mail/services/main'
import SiteAlerts from '#services/admin/site_alerts'
import QuotaHistory from '#services/admin/quota_history'
import { SiteAlertMail } from '#mails/account_mails'
import { createUser } from '#tests/helpers/auth'

const createAdmin = async () => {
  const admin = await createUser({ email: 'admin@example.com', username: 'admin' })
  admin.isAdmin = true
  await admin.save()
  return admin
}

test.group('Back office: alerts after the nightly update', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.teardown(() => mail.restore())

  test('nothing to say, no email', async ({ assert }) => {
    const { mails } = mail.fake()
    await createAdmin()
    assert.equal(await SiteAlerts.notify([]), 0)
    mails.assertNoneSent()
  })

  test('a failure is sent to the administrators only', async ({ assert }) => {
    const { mails } = mail.fake()
    await createAdmin()
    await createUser({ email: 'member@example.com', username: 'member' })
    const sent = await SiteAlerts.notify(['Mise à jour des données en échec : Unknown column'])
    assert.equal(sent, 1)
    mails.assertSent(SiteAlertMail, ({ message }) => {
      return (
        message.hasTo('admin@example.com') &&
        message.hasSubject('Bricothèque : un problème cette nuit') &&
        (message.toJSON().message.html as string).includes('Unknown column')
      )
    })
  })

  test('a quota past 90 % is announced once', async ({ assert }) => {
    mail.fake()
    await createAdmin()
    const yesterday = DateTime.utc(2026, 12, 14, 23)
    const today = yesterday.plus({ hours: 2 })
    await QuotaHistory.record('brickset', 50, 100, yesterday)
    await QuotaHistory.record('brickset', 95, 100, today)
    assert.deepEqual(await SiteAlerts.quotas(today), [
      { source: 'Brickset', used: 95, quota: 100, percent: 95 },
    ])

    // Still above the next day: not again
    const tomorrow = today.plus({ days: 1 })
    await QuotaHistory.record('brickset', 99, 100, tomorrow)
    assert.deepEqual(await SiteAlerts.quotas(tomorrow), [])
  })

  test('the DeepL quota is a total: not announced again on the 1st', async ({ assert }) => {
    const first = DateTime.utc(2027, 1, 1, 3)
    await QuotaHistory.record('deepl', 950_000, 1_000_000, first.minus({ days: 1 }))
    await QuotaHistory.record('deepl', 990_000, 1_000_000, first)
    assert.deepEqual(await SiteAlerts.quotas(first), [])
  })
})
