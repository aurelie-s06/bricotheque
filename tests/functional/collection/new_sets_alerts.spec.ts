import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import mail from '@adonisjs/mail/services/main'
import NewSetsAlerts from '#services/new_sets_alerts'
import { NewSetsMail } from '#mails/account_mails'
import { seedCatalogue } from '#tests/helpers/catalogue'
import { createUser, resetRateLimits } from '#tests/helpers/auth'

const sql = (date: DateTime) => date.toSQL({ includeOffset: false })!

/** The catalogue was imported long ago; 8880-1 is added "today" */
async function addedToday(now: DateTime) {
  await db.from('sets').update({ created_at: sql(now.minus({ days: 200 })) })
  await db
    .from('sets')
    .where('set_num', '8880-1')
    .update({ created_at: sql(now.minus({ hours: 2 })) })
}

test.group('New sets alerts by email', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => resetRateLimits())
  group.each.setup(() => seedCatalogue())
  group.each.teardown(() => mail.restore())

  test('only the members who asked get the sets added since their last email', async ({
    assert,
  }) => {
    const { mails } = mail.fake()
    const now = DateTime.utc()
    await addedToday(now)
    const fan = await createUser()
    fan.newSetsAlerts = true
    fan.newSetsAlertedAt = now.minus({ days: 1 })
    fan.locale = 'en'
    await fan.save()
    await createUser({ email: 'other@example.com', username: 'other' })

    assert.equal(await NewSetsAlerts.run(now), 1)
    mails.assertSentCount(NewSetsMail, 1)
    mails.assertSent(NewSetsMail, ({ message }) => {
      const text = message.toJSON().message.text as string
      return (
        message.hasTo('fan@example.com') &&
        text.includes('A new set has just arrived') &&
        text.includes('8880 Super Car') &&
        text.includes('/nouveautes/ajouts') &&
        text.includes('/alertes-nouveautes/desinscription/')
      )
    })

    // Nothing new since: no second email
    assert.equal(await NewSetsAlerts.run(now.plus({ minutes: 5 })), 0)
  })

  test('an email that fails does not stop the others and is tried again', async ({ assert }) => {
    const now = DateTime.utc()
    await addedToday(now)
    for (const name of ['first', 'second']) {
      const user = await createUser({ email: `${name}@example.com`, username: name })
      user.newSetsAlerts = true
      user.newSetsAlertedAt = now.minus({ days: 1 })
      await user.save()
    }
    mail.fake()
    const unsubscribeUrl = NewSetsAlerts.unsubscribeUrl
    let calls = 0
    NewSetsAlerts.unsubscribeUrl = (user) => {
      if (++calls === 1) throw new Error('SMTP down')
      return unsubscribeUrl.call(NewSetsAlerts, user)
    }
    try {
      assert.equal(await NewSetsAlerts.run(now), 1)
    } finally {
      NewSetsAlerts.unsubscribeUrl = unsubscribeUrl
    }
    assert.equal(await NewSetsAlerts.run(now), 1)
  })

  test('the preference starts from the moment it is turned on', async ({ client, assert }) => {
    const { mails } = mail.fake()
    await addedToday(DateTime.utc())
    const fan = await createUser()
    const response = await client
      .put('/mon-compte/preferences')
      .form({ newSetsAlerts: 'true' })
      .withCsrfToken()
      .loginAs(fan)
    response.assertRedirectsTo('/mon-compte')
    await fan.refresh()
    assert.isTrue(fan.newSetsAlerts)
    assert.isNotNull(fan.newSetsAlertedAt)

    // 8880-1 was added before: not sent
    assert.equal(await NewSetsAlerts.run(), 0)
    mails.assertNoneSent()
  })

  test('the link of the email turns them off without logging in', async ({ client, assert }) => {
    const fan = await createUser()
    fan.newSetsAlerts = true
    await fan.save()
    const url = new URL(NewSetsAlerts.unsubscribeUrl(fan))
    const response = await client.get(url.pathname + url.search).redirects(0)
    response.assertStatus(302)
    await fan.refresh()
    assert.isFalse(fan.newSetsAlerts)
  })

  test('the latest additions page lists the sets added lately', async ({ client, assert }) => {
    await addedToday(DateTime.utc())
    const response = await client.get('/nouveautes/ajouts').withInertia()
    response.assertInertiaComponent('news/added')
    const sets = response.inertiaProps.sets as { setNum: string }[]
    assert.deepEqual(
      sets.map((set) => set.setNum),
      ['8880-1']
    )
  })
})
