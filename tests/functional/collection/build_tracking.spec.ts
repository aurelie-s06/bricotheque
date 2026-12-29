import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import testUtils from '@adonisjs/core/services/test_utils'
import BrickSet from '#models/brick_set'
import UserSet from '#models/user_set'
import { applyBuild } from '#services/build_tracking'
import { seedCatalogue } from '#tests/helpers/catalogue'
import { createUser, resetRateLimits } from '#tests/helpers/auth'

const setId = async (setNum: string) => {
  const set = await BrickSet.findByOrFail('set_num', setNum)
  return set.id
}

test.group('Build tracking', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => resetRateLimits())
  group.each.setup(() => seedCatalogue())

  test('saves the quantity and the one state with one button', async ({ client, assert }) => {
    const user = await createUser()
    const id = await setId('75192-1')
    await UserSet.create({ userId: user.id, setId: id, status: 'owned', buildNote: 'Gardée' })

    const response = await client
      .put(`/collection/sets/${id}`)
      .loginAs(user)
      .withCsrfToken()
      .form({ quantity: '2', state: 'done', complete: 'incomplete' })
      .redirects(0)
    response.assertStatus(302)

    const entry = await UserSet.findByOrFail({ userId: user.id, setId: id })
    assert.equal(entry.quantity, 2)
    assert.isNull(entry.condition)
    assert.equal(entry.buildStatus, 'done')
    assert.isFalse(entry.complete)
    // No note in this form: the one saved before stays
    assert.equal(entry.buildNote, 'Gardée')

    // Sealed, or taken apart: a condition and no build
    for (const [state, condition] of [
      ['sealed', 'sealed'],
      ['stored', 'in_box'],
    ]) {
      await client
        .put(`/collection/sets/${id}`)
        .loginAs(user)
        .withCsrfToken()
        .form({ quantity: '1', state, complete: 'complete' })
      await entry.refresh()
      assert.equal(entry.condition, condition)
      assert.isNull(entry.buildStatus)
      // Not asked for a sealed set
      if (state === 'sealed') assert.isNull(entry.complete)
      else assert.isTrue(entry.complete)
    }

    // Empty state: not filled in any more
    await client
      .put(`/collection/sets/${id}`)
      .loginAs(user)
      .withCsrfToken()
      .form({ quantity: '1', state: '', complete: '' })
    await entry.refresh()
    assert.isNull(entry.condition)
    assert.isNull(entry.buildStatus)
    assert.isNull(entry.complete)

    // Not in the collection: 404
    const other = await createUser({ email: 'autre@example.com', username: 'autre' })
    const denied = await client
      .put(`/collection/sets/${id}`)
      .loginAs(other)
      .withCsrfToken()
      .form({ quantity: '1' })
    denied.assertStatus(404)
  })

  test('saves the status, the step and the note of an owned set', async ({ client, assert }) => {
    const user = await createUser()
    const id = await setId('75192-1')
    await UserSet.create({ userId: user.id, setId: id, status: 'owned' })

    const response = await client
      .put(`/collection/sets/${id}/montage`)
      .loginAs(user)
      .withCsrfToken()
      .form({ buildStatus: 'building', buildStep: '4', buildNote: 'Il manque une pièce grise' })
      .redirects(0)
    response.assertStatus(302)

    const entry = await UserSet.findByOrFail({ userId: user.id, setId: id })
    assert.equal(entry.buildStatus, 'building')
    assert.equal(entry.buildStep, 4)
    assert.equal(entry.buildNote, 'Il manque une pièce grise')
    assert.isNotNull(entry.buildStartedAt)
    assert.isNull(entry.buildFinishedAt)

    // Shown on the set page and in the collection list
    const page = await client.get('/sets/75192-1-millennium-falcon').loginAs(user).withInertia()
    assert.equal(page.inertiaProps.ownedEntry.buildStatus, 'building')
    const list = await client.get('/ma-collection?montage=building').loginAs(user).withInertia()
    assert.lengthOf(list.inertiaProps.sets, 1)
    assert.equal(list.inertiaProps.entries[id].buildStep, 4)
    const none = await client.get('/ma-collection?montage=todo').loginAs(user).withInertia()
    assert.lengthOf(none.inertiaProps.sets, 0)
  })

  test('refuses a set that is not owned', async ({ client }) => {
    const user = await createUser()
    const id = await setId('75192-1')
    await UserSet.create({ userId: user.id, setId: id, status: 'wanted' })
    const response = await client
      .put(`/collection/sets/${id}/montage`)
      .loginAs(user)
      .withCsrfToken()
      .form({ buildStatus: 'done' })
    response.assertStatus(404)
  })

  test('today is only filled in when it is true', async ({ assert }) => {
    const monday = DateTime.utc(2026, 3, 2, 15)
    const friday = DateTime.utc(2026, 3, 6, 9)

    // Starts building now: started today
    const live = new UserSet()
    applyBuild(live, { buildStatus: 'building', buildStep: 3 }, monday)
    assert.equal(live.buildStartedAt?.toISODate(), '2026-03-02')

    // Still building later: the date of the form stays
    applyBuild(
      live,
      { buildStatus: 'building', buildStep: 9, buildStartedAt: DateTime.utc(2026, 3, 2) },
      friday
    )
    assert.equal(live.buildStartedAt?.toISODate(), '2026-03-02')

    // A build in progress ends: finished today
    applyBuild(live, { buildStatus: 'done', buildStartedAt: DateTime.utc(2026, 3, 2) }, friday)
    assert.equal(live.buildFinishedAt?.toISODate(), '2026-03-06')
    assert.isNull(live.buildStep)

    // Back to "to build": the dates go
    applyBuild(live, { buildStatus: 'todo' }, friday)
    assert.isNull(live.buildStartedAt)
    assert.isNull(live.buildFinishedAt)

    // Built long ago: no date made up
    const old = new UserSet()
    applyBuild(old, { buildStatus: 'done' }, friday)
    assert.isNull(old.buildStartedAt)
    assert.isNull(old.buildFinishedAt)

    // ...unless given
    applyBuild(old, { buildStatus: 'done', buildFinishedAt: DateTime.utc(2019, 12, 25) }, friday)
    assert.equal(old.buildFinishedAt?.toISODate(), '2019-12-25')
  })

  test('saves the dates of a set built long ago', async ({ client, assert }) => {
    const user = await createUser()
    const id = await setId('75192-1')
    await UserSet.create({ userId: user.id, setId: id, status: 'owned' })
    await client
      .put(`/collection/sets/${id}/montage`)
      .loginAs(user)
      .withCsrfToken()
      .form({ buildStatus: 'done', buildStartedAt: '2019-12-24', buildFinishedAt: '2019-12-26' })
      .redirects(0)
    const entry = await UserSet.findByOrFail({ userId: user.id, setId: id })
    assert.equal(entry.buildStartedAt?.toISODate(), '2019-12-24')
    assert.equal(entry.buildFinishedAt?.toISODate(), '2019-12-26')

    // Built long ago, dates unknown: none
    await client
      .put(`/collection/sets/${id}/montage`)
      .loginAs(user)
      .withCsrfToken()
      .form({ buildStatus: 'done', buildStartedAt: '', buildFinishedAt: '' })
      .redirects(0)
    await entry.refresh()
    assert.equal(entry.buildStatus, 'done')
    assert.isNull(entry.buildFinishedAt)
  })

  test('refuses a build that ends before it started', async ({ client, assert }) => {
    const user = await createUser()
    const id = await setId('75192-1')
    await UserSet.create({ userId: user.id, setId: id, status: 'owned' })

    await client
      .put(`/collection/sets/${id}/montage`)
      .loginAs(user)
      .withCsrfToken()
      .header('referer', '/sets/75192-1-millennium-falcon')
      .form({ buildStatus: 'done', buildStartedAt: '2024-05-10', buildFinishedAt: '2024-05-01' })
      .redirects(0)

    const entry = await UserSet.findByOrFail({ userId: user.id, setId: id })
    assert.isNull(entry.buildStatus)
  })
})
