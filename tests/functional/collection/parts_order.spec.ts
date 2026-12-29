import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import BrickSet from '#models/brick_set'
import SetPart from '#models/set_part'
import UserSet from '#models/user_set'
import UserMissingPart from '#models/user_missing_part'
import PartsPrice from '#services/parts/parts_price'
import BrickLinkApi, {
  BrickLinkError,
  oauthHeader,
  type BrickLinkPriceApi,
} from '#services/parts/bricklink_api'
import { seedCatalogue } from '#tests/helpers/catalogue'
import { createUser, resetRateLimits } from '#tests/helpers/auth'

const ACCOUNT = '/mon-compte?reglage=pieces'

/** A member with 3 red bricks, 1 black plate and 2 parts without a BrickLink colour missing */
async function memberWithMissingParts() {
  const user = await createUser()
  const set = await BrickSet.findByOrFail('set_num', '75192-1')
  const entry = await UserSet.create({ userId: user.id, setId: set.id, status: 'owned' })
  const part = (partNum: string, bricklinkColor: number | null) =>
    SetPart.create({
      setId: set.id,
      partNum,
      partName: partNum,
      imgUrl: null,
      colorId: 1,
      colorName: 'Red',
      colorRgb: null,
      isTrans: false,
      elementId: null,
      bricklinkPart: null,
      bricklinkColor,
      quantity: 10,
    })
  const brick = await part('3001', 5)
  const plate = await part('3023', 11)
  const odd = await part('x99', null)
  await UserMissingPart.createMany([
    { userSetId: entry.id, setPartId: brick.id, quantity: 3 },
    { userSetId: entry.id, setPartId: plate.id, quantity: 1 },
    { userSetId: entry.id, setPartId: odd.id, quantity: 2 },
  ])
  return user
}

/** Fake BrickLink: a price per part, or an error */
function fakeApi(prices: Record<string, number | null | Error>) {
  const asked: string[] = []
  const api: BrickLinkPriceApi = {
    async partPrice(itemNo, colorId) {
      asked.push(`${itemNo}|${colorId}`)
      const price = prices[itemNo]
      if (price instanceof Error) throw price
      return { price: price ?? null, currency: 'EUR' }
    },
  }
  return { api, asked }
}

test.group('Parts order', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => resetRateLimits())
  group.each.setup(() => seedCatalogue())
  group.each.teardown(() => {
    PartsPrice.apiFactory = undefined
  })

  test('shows the missing parts without a price when BrickLink is not linked', async ({
    client,
    assert,
  }) => {
    const user = await memberWithMissingParts()
    const page = await client.get(ACCOUNT).loginAs(user).withInertia()
    page.assertStatus(200)
    const order = page.inertiaProps.partsOrder
    assert.equal(order.parts, 6)
    assert.equal(order.lines, 2)
    assert.equal(order.skipped, 2)
    assert.equal(order.pending, 4)
    assert.isFalse(order.priceAvailable)

    const refresh = await client
      .post('/mon-compte/pieces/prix')
      .loginAs(user)
      .withCsrfToken()
      .redirects(0)
    refresh.assertStatus(302)
    assert.lengthOf(await db.from('bricklink_prices'), 0)
  })

  test('works out the price, then reads it from the saved prices', async ({ client, assert }) => {
    const user = await memberWithMissingParts()
    const { api, asked } = fakeApi({ '3001': 0.12, '3023': null })
    PartsPrice.apiFactory = () => api

    const refresh = await client
      .post('/mon-compte/pieces/prix')
      .loginAs(user)
      .withCsrfToken()
      .redirects(0)
    refresh.assertStatus(302)
    refresh.assertHeader('location', ACCOUNT)
    assert.sameMembers(asked, ['3001|5', '3023|11'])

    const page = await client.get(ACCOUNT).loginAs(user).withInertia()
    const order = page.inertiaProps.partsOrder
    assert.isTrue(order.priceAvailable)
    assert.equal(order.total, 0.36)
    assert.equal(order.priced, 3)
    assert.equal(order.unavailable, 1)
    assert.equal(order.pending, 0)

    // Known and recent: BrickLink is not asked again
    asked.length = 0
    await client.post('/mon-compte/pieces/prix').loginAs(user).withCsrfToken()
    assert.lengthOf(asked, 0)
  })

  test('asks again the prices older than a month', async ({ assert }) => {
    const user = await memberWithMissingParts()
    const { api, asked } = fakeApi({ '3001': 0.1, '3023': 0.2 })
    PartsPrice.apiFactory = () => api
    const { items } = await PartsPrice.items(user.id)
    await PartsPrice.refresh(items, 10, DateTime.utc().minus({ days: 40 }))
    asked.length = 0
    const { fetched } = await PartsPrice.refresh(items, 10)
    assert.equal(fetched, 2)
    assert.lengthOf(asked, 2)
  })

  test('stops at an error of the key and says so', async ({ client, assert }) => {
    const user = await memberWithMissingParts()
    const { api, asked } = fakeApi({
      '3001': new BrickLinkError('BrickLink 401 : Bad OAuth request', 401),
      '3023': new BrickLinkError('BrickLink 401 : Bad OAuth request', 401),
    })
    PartsPrice.apiFactory = () => api
    const { items } = await PartsPrice.items(user.id)
    const result = await PartsPrice.refresh(items, 10)
    assert.equal(result.fetched, 0)
    assert.include(result.error, '401')
    assert.isAtMost(asked.length, 2)

    const refresh = await client
      .post('/mon-compte/pieces/prix')
      .loginAs(user)
      .withCsrfToken()
      .redirects(0)
    refresh.assertStatus(302)
  })

  test('says when nothing is missing', async ({ client, assert }) => {
    const user = await createUser()
    const page = await client.get(ACCOUNT).loginAs(user).withInertia()
    assert.equal(page.inertiaProps.partsOrder.parts, 0)
  })
})

test.group('BrickLink API', () => {
  test('signs the request (OAuth 1.0 example of the specification)', ({ assert }) => {
    // Example of oauth.net/core/1.0 appendix A.5 (photos.example.net), adapted to the header order
    const header = oauthHeader(
      'http://photos.example.net/photos',
      { file: 'vacation.jpg', size: 'original' },
      {
        consumerKey: 'dpf43f3p2l4k3l03',
        consumerSecret: 'kd94hf93k423kf44',
        token: 'nnch734d00sl2jdk',
        tokenSecret: 'pfkkdhi9sl3r4s00',
      },
      'kllo9940pd9333jh',
      '1191242096'
    )
    assert.include(header, 'oauth_signature="tR3%2BTy81lMeYAr%2FFid0kMTYa%2FWM%3D"')
  })

  test('reads the price, and no price for an unknown part', async ({ assert }) => {
    const answers = [
      { meta: { code: 200 }, data: { qty_avg_price: '0.0850', currency_code: 'EUR' } },
      { meta: { code: 404, message: 'RESOURCE_NOT_FOUND' } },
      { meta: { code: 401, message: 'BAD_OAUTH_REQUEST', description: 'Bad OAuth request' } },
    ]
    const urls: string[] = []
    const api = new BrickLinkApi(
      { consumerKey: 'k', consumerSecret: 's', token: 't', tokenSecret: 'ts' },
      {
        fetch: (async (url: string) => {
          urls.push(url)
          return new Response(JSON.stringify(answers.shift()))
        }) as typeof fetch,
      }
    )
    assert.deepEqual(await api.partPrice('3001', 5), { price: 0.085, currency: 'EUR' })
    assert.include(urls[0], '/items/PART/3001/price?color_id=5&guide_type=stock&new_or_used=N')
    assert.deepEqual(await api.partPrice('nope', 5), { price: null, currency: 'EUR' })
    await assert.rejects(() => api.partPrice('3001', 5), /401/)
  })
})
