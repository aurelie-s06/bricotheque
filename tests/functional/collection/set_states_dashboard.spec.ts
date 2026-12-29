import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import BrickSet from '#models/brick_set'
import UserSet from '#models/user_set'
import { seedCatalogue } from '#tests/helpers/catalogue'
import { createUser, resetRateLimits } from '#tests/helpers/auth'

test.group('Dashboard: state of the sets', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => resetRateLimits())
  group.each.setup(() => seedCatalogue())

  test('counts the sets by state and by complete or not', async ({ client, assert }) => {
    const user = await createUser()
    const [sealed, built, todo, unknown] = await BrickSet.query().orderBy('id').limit(4)
    await UserSet.createMany([
      { userId: user.id, setId: sealed.id, status: 'owned', condition: 'sealed' },
      { userId: user.id, setId: built.id, status: 'owned', buildStatus: 'done', complete: true },
      { userId: user.id, setId: todo.id, status: 'owned', buildStatus: 'todo', complete: false },
      { userId: user.id, setId: unknown.id, status: 'owned' },
    ])

    const page = await client.get('/tableau-de-bord').loginAs(user).withInertia()
    assert.deepEqual(page.inertiaProps.setStates, {
      state: { sealed: 1, todo: 1, building: 0, done: 1, stored: 0, none: 1 },
      // The sealed set is left out: complete by nature
      completeness: { complete: 1, incomplete: 1, none: 1 },
    })
  })
})
