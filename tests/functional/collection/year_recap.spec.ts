import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import testUtils from '@adonisjs/core/services/test_utils'
import BrickSet from '#models/brick_set'
import Minifig from '#models/minifig'
import UserSet from '#models/user_set'
import UserMinifig from '#models/user_minifig'
import { seedCatalogue } from '#tests/helpers/catalogue'
import { createUser, resetRateLimits } from '#tests/helpers/auth'

const setId = async (setNum: string) => {
  const set = await BrickSet.findByOrFail('set_num', setNum)
  return set.id
}
const on = (date: string) => DateTime.fromISO(date, { zone: 'utc' })

/**
 * Fixture: 75192-1 (Star Wars, 2017, 7541 pieces), 8880-1 (Technic, 1994,
 * 1343 pieces), 0003977811-1 (Books, 2022, 1 piece)
 */
test.group('Year in bricks', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => resetRateLimits())
  group.each.setup(() => seedCatalogue())

  test('is private', async ({ client }) => {
    const response = await client.get('/mon-annee').redirects(0)
    response.assertHeader('location', '/connexion')
  })

  test('sums up what was added during the year', async ({ client, assert }) => {
    const user = await createUser()
    await UserSet.create({
      userId: user.id,
      setId: await setId('8880-1'),
      status: 'owned',
      quantity: 2,
      createdAt: on('2025-03-02'),
    })
    await UserSet.create({
      userId: user.id,
      setId: await setId('75192-1'),
      status: 'owned',
      createdAt: on('2025-07-14'),
    })
    // Another year, and the wishlist: not in the figures
    await UserSet.create({
      userId: user.id,
      setId: await setId('0003977811-1'),
      status: 'owned',
      createdAt: on('2024-12-31'),
    })
    await UserSet.create({
      userId: user.id,
      setId: await setId('75192-2'),
      status: 'wanted',
      createdAt: on('2025-05-01'),
    })
    const minifig = await Minifig.findByOrFail('fig_num', 'fig-000001')
    await UserMinifig.create({
      userId: user.id,
      minifigId: minifig.id,
      status: 'owned',
      createdAt: on('2025-07-14'),
    })

    const response = await client.get('/mon-annee/2025').loginAs(user).withInertia()
    response.assertStatus(200)
    const props = response.inertiaProps
    assert.equal(props.year, 2025)
    assert.deepEqual(props.years, [2025, 2024])
    assert.deepInclude(props.figures, {
      sets: 2,
      copies: 3,
      pieces: 1343 * 2 + 7541,
      minifigs: 1,
      wished: 1,
    })
    assert.equal(props.byMonth[2], 1)
    assert.equal(props.byMonth[6], 1)
    assert.equal(
      props.byMonth.reduce((a: number, b: number) => a + b, 0),
      2
    )
    assert.equal(props.first[0].setNum, '8880-1')
    assert.equal(props.biggest[0].setNum, '75192-1')
    assert.equal(props.oldest[0].setNum, '8880-1')
    assert.equal(props.firstDate, '2025-03-02')
    assert.equal(props.rarest[0].figNum, 'fig-000001')
    assert.lengthOf(props.themes, 2)
  })

  test('opens on the last year with additions', async ({ client, assert }) => {
    const user = await createUser()
    await UserSet.create({
      userId: user.id,
      setId: await setId('8880-1'),
      status: 'owned',
      createdAt: on('2023-06-01'),
    })
    const response = await client.get('/mon-annee').loginAs(user).withInertia()
    assert.equal(response.inertiaProps.year, 2023)
    assert.equal(response.inertiaProps.figures.sets, 1)
  })

  test('shows an empty year', async ({ client, assert }) => {
    const user = await createUser()
    const response = await client.get('/mon-annee/2019').loginAs(user).withInertia()
    response.assertStatus(200)
    assert.deepInclude(response.inertiaProps.figures, { sets: 0, minifigs: 0, pieces: 0 })
    assert.deepEqual(response.inertiaProps.years, [])
  })

  test('refuses a year that is not one', async ({ client }) => {
    const user = await createUser()
    const response = await client.get('/mon-annee/abcd').loginAs(user)
    response.assertStatus(404)
  })
})
