import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import BrickSet from '#models/brick_set'
import SetPart from '#models/set_part'
import UserSet from '#models/user_set'
import UserMissingPart from '#models/user_missing_part'
import SetInventory, { brickLinkXml, mergeLines } from '#services/parts/set_inventory'
import {
  parsePartLine,
  RebrickableStop,
  type RebrickablePartLine,
  type RebrickableParts,
} from '#services/rebrickable/rebrickable_api'
import { seedCatalogue } from '#tests/helpers/catalogue'
import { createUser, resetRateLimits } from '#tests/helpers/auth'

const line = (overrides: Partial<RebrickablePartLine>): RebrickablePartLine => ({
  partNum: '3001',
  partName: 'Brick 2 x 4',
  imgUrl: 'https://cdn.rebrickable.com/media/parts/elements/300121.jpg',
  colorId: 4,
  colorName: 'Red',
  colorRgb: 'C91A09',
  isTrans: false,
  elementId: '300121',
  bricklinkPart: '3001',
  bricklinkColor: 5,
  quantity: 2,
  isSpare: false,
  ...overrides,
})

class FakeParts implements RebrickableParts {
  calls: string[] = []
  constructor(
    private lines: RebrickablePartLine[],
    private fail = false
  ) {}
  async setParts(setNum: string) {
    this.calls.push(setNum)
    if (this.fail) throw new RebrickableStop('429')
    return this.lines
  }
}

const FALCON = '/sets/75192-1-millennium-falcon/pieces'

test.group('Set parts', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => resetRateLimits())
  group.each.setup(() => seedCatalogue())
  group.each.teardown(() => {
    SetInventory.factory = undefined
  })

  test('loads the list from Rebrickable once, on a button', async ({ client, assert }) => {
    const fake = new FakeParts([
      line({}),
      line({ quantity: 3 }), // same part and colour (a minifig part): added up
      line({ isSpare: true, quantity: 1 }), // spare part: left out
      line({ partNum: '3023', partName: 'Plate 1 x 2', colorId: 0, colorName: 'Black' }),
    ])
    SetInventory.factory = () => fake

    // A page view never calls the API (robots)
    const before = await client.get(FALCON).withInertia()
    before.assertStatus(200)
    assert.isNull(before.inertiaProps.parts)
    assert.isTrue(before.inertiaProps.canLoad)
    assert.lengthOf(fake.calls, 0)

    const response = await client.post(FALCON).withCsrfToken().redirects(0)
    response.assertStatus(302)
    response.assertHeader('location', FALCON)
    assert.deepEqual(fake.calls, ['75192-1'])

    const page = await client.get(FALCON).withInertia()
    const parts = page.inertiaProps.parts as { name: string; quantity: number }[]
    assert.deepEqual(
      parts.map((part) => [part.name, part.quantity]),
      [
        ['Plate 1 x 2', 2],
        ['Brick 2 x 4', 5],
      ]
    )
    assert.isNull(page.inertiaProps.owned)

    // Already there: no second call
    await client.post(FALCON).withCsrfToken().redirects(0)
    assert.lengthOf(fake.calls, 1)

    // The set page links to the list
    const setPage = await client.get('/sets/75192-1-millennium-falcon')
    assert.include(setPage.text(), `href="${FALCON}"`)
  })

  test('keeps nothing when Rebrickable does not answer', async ({ client, assert }) => {
    SetInventory.factory = () => new FakeParts([], true)
    await client.post(FALCON).withCsrfToken().redirects(0)
    const set = await BrickSet.findByOrFail('set_num', '75192-1')
    assert.isNull(set.partsFetchedAt)
    const page = await client.get(FALCON).withInertia()
    assert.isNull(page.inertiaProps.parts)
  })

  test('saves the missing parts and exports them for BrickLink', async ({ client, assert }) => {
    SetInventory.factory = () =>
      new FakeParts([
        line({}),
        line({ partNum: '3023', partName: 'Plate 1 x 2', colorId: 0, colorName: 'Black' }),
        line({ partNum: 'x99', partName: 'Odd part', colorId: 9999, bricklinkColor: null }),
      ])
    await client.post(FALCON).withCsrfToken()
    const set = await BrickSet.findByOrFail('set_num', '75192-1')
    const rows = await SetInventory.lines(set.id)
    const byNum = (partNum: string) => rows.find((row) => row.partNum === partNum)!
    const [red, black, odd] = [byNum('3001'), byNum('3023'), byNum('x99')]

    const user = await createUser()
    const entry = await UserSet.create({ userId: user.id, setId: set.id, status: 'owned' })

    // Capped at the quantity of the set; zero and unknown lines ignored
    const response = await client
      .put(`/collection/sets/${set.id}/pieces-manquantes`)
      .loginAs(user)
      .withCsrfToken()
      .json({ missing: { [red.id]: 9, [black.id]: 0, [odd.id]: 1, 999999: 4 } })
      .redirects(0)
    response.assertStatus(302)
    const saved = await UserMissingPart.query().where('user_set_id', entry.id).orderBy('id')
    assert.deepEqual(
      saved.map((row) => [row.setPartId, row.quantity]),
      [
        [red.id, 2],
        [odd.id, 1],
      ]
    )

    const page = await client.get(FALCON).loginAs(user).withInertia()
    assert.deepEqual(page.inertiaProps.owned.missing, { [red.id]: 2, [odd.id]: 1 })

    const xml = await client
      .get(`/collection/sets/${set.id}/pieces-manquantes/bricklink`)
      .loginAs(user)
    xml.assertStatus(200)
    assert.include(xml.header('content-type'), 'application/xml')
    assert.include(
      xml.text(),
      '<ITEM><ITEMTYPE>P</ITEMTYPE><ITEMID>3001</ITEMID><COLOR>5</COLOR><MINQTY>2</MINQTY></ITEM>'
    )
    assert.notInclude(xml.text(), 'x99')

    // Every set at once
    const all = await client.get('/ma-collection/pieces-manquantes').loginAs(user).withInertia()
    assert.equal(all.inertiaProps.total, 3)
    assert.equal(all.inertiaProps.lines, 1)
    assert.equal(all.inertiaProps.skipped, 1)
    assert.lengthOf(all.inertiaProps.sets, 1)

    // Saving an empty list clears it
    await client
      .put(`/collection/sets/${set.id}/pieces-manquantes`)
      .loginAs(user)
      .withCsrfToken()
      .json({ missing: {} })
    assert.lengthOf(await UserMissingPart.query().where('user_set_id', entry.id), 0)
  })

  test('only for a set of the collection', async ({ client }) => {
    const user = await createUser()
    const set = await BrickSet.findByOrFail('set_num', '75192-1')
    await UserSet.create({ userId: user.id, setId: set.id, status: 'wanted' })
    const save = await client
      .put(`/collection/sets/${set.id}/pieces-manquantes`)
      .loginAs(user)
      .withCsrfToken()
      .json({ missing: {} })
    save.assertStatus(404)
    const xml = await client
      .get(`/collection/sets/${set.id}/pieces-manquantes/bricklink`)
      .loginAs(user)
    xml.assertStatus(404)
  })

  test('removes the counts with the set of the collection', async ({ assert }) => {
    const user = await createUser()
    const set = await BrickSet.findByOrFail('set_num', '75192-1')
    const { isSpare, ...fields } = line({})
    assert.isFalse(isSpare)
    const part = await SetPart.create({ ...fields, setId: set.id })
    const entry = await UserSet.create({ userId: user.id, setId: set.id, status: 'owned' })
    await UserMissingPart.create({ userSetId: entry.id, setPartId: part.id, quantity: 1 })
    await entry.delete()
    assert.lengthOf(await UserMissingPart.all(), 0)
  })
})

test.group('Set parts helpers', () => {
  test('reads a Rebrickable line', ({ assert }) => {
    const parsed = parsePartLine({
      part: {
        part_num: '3022',
        name: 'Plate 2 x 2',
        part_img_url: 'https://cdn.rebrickable.com/media/parts/elements/302223.jpg',
        external_ids: { BrickLink: ['3022'] },
      },
      color: {
        id: 1,
        name: 'Blue',
        rgb: '0055bf',
        is_trans: false,
        external_ids: { BrickLink: { ext_ids: [7] } },
      },
      quantity: 2,
      is_spare: false,
      element_id: '4613973',
    })
    assert.deepInclude(parsed, {
      partNum: '3022',
      colorRgb: '0055BF',
      bricklinkPart: '3022',
      bricklinkColor: 7,
      quantity: 2,
    })
    assert.isNull(parsePartLine({ part: {}, color: { id: 1 }, quantity: 1 }))
    assert.isNull(parsePartLine('nope'))
  })

  test('merges the lines and writes the wanted list', ({ assert }) => {
    assert.lengthOf(mergeLines([line({}), line({ isSpare: true })]), 1)
    const { xml, items, skipped } = brickLinkXml([
      { bricklinkPart: null, partNum: 'a&b', bricklinkColor: 1, quantity: 1 },
      { bricklinkPart: null, partNum: 'a&b', bricklinkColor: 1, quantity: 2 },
      { bricklinkPart: '1', partNum: '1', bricklinkColor: null, quantity: 4 },
    ])
    assert.equal(items, 1)
    assert.equal(skipped, 4)
    assert.include(xml, '<ITEMID>a&#38;b</ITEMID><COLOR>1</COLOR><MINQTY>3</MINQTY>')
  })
})
