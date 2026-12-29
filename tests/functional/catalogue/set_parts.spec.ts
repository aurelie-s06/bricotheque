import { test } from '@japa/runner'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import app from '@adonisjs/core/services/app'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import BrickSet from '#models/brick_set'
import SetPart from '#models/set_part'
import UserSet from '#models/user_set'
import UserMissingPart from '#models/user_missing_part'
import SetInventory, {
  brickLinkPartUrl,
  brickLinkXml,
  mergeLines,
  type PartLine,
} from '#services/parts/set_inventory'
import SetPartsImporter, { partsDumps } from '#services/rebrickable/set_parts_importer'
import { seedCatalogue } from '#tests/helpers/catalogue'
import { createUser, resetRateLimits } from '#tests/helpers/auth'

const line = (overrides: Partial<PartLine>): PartLine => ({
  partNum: '3001',
  partName: 'Brick 2 x 4',
  imgUrl: 'https://cdn.rebrickable.com/media/parts/elements/300121.jpg',
  colorId: 4,
  colorName: 'Red',
  colorRgb: 'C91A09',
  isTrans: false,
  elementId: null,
  bricklinkPart: null,
  bricklinkColor: 5,
  quantity: 2,
  isSpare: false,
  ...overrides,
})

/** A stored line of a set inventory */
const savePart = (setId: number, overrides: Partial<PartLine>) => {
  const fields: Partial<PartLine> = line(overrides)
  delete fields.isSpare
  return SetPart.create({ ...fields, setId })
}

const FALCON = '/sets/75192-1-millennium-falcon/pieces'
const IMG = 'https://cdn.rebrickable.com/media/parts/elements/1.jpg'

/** Small Rebrickable files: the Falcon (2 versions, 1 minifig), 8880-1 without inventory */
async function writeDumps() {
  const directory = app.makePath('tmp/test-set-parts')
  await rm(directory, { recursive: true, force: true })
  await mkdir(directory, { recursive: true })
  const files = {
    inventories: 'id,version,set_num\n1,1,75192-1\n2,2,75192-1\n3,1,fig-000001\n4,1,9999-1\n',
    inventoryMinifigs: 'inventory_id,fig_num,quantity\n2,fig-000001,2\n1,fig-000001,9\n',
    inventoryParts: [
      'inventory_id,part_num,color_id,quantity,is_spare,img_url',
      `1,old,4,50,False,${IMG}`, // first version: ignored
      `2,3001,4,3,False,${IMG}`,
      '2,3001,4,1,True,', // spare part
      `2,3023,0,4,False,${IMG}`,
      `3,3001,4,1,False,${IMG}`, // in the minifig, ×2
      '3,973pr1,9998,1,False,not-a-url',
      `4,9999,4,1,False,${IMG}`, // another set
    ].join('\n'),
    colors: 'id,name,rgb,is_trans\n0,Black,05131D,False\n4,Red,C91A09,False\n9998,Odd,zzz,True\n',
    parts: 'part_num,name\n3001,Brick 2 x 4\n3023,Plate 1 x 2\n973pr1,Torso\n',
  }
  const paths = partsDumps(directory)
  for (const [name, content] of Object.entries(files)) {
    await writeFile(paths[name as keyof typeof files], gzipSync(content))
  }
  return { directory, paths }
}

test.group('Set parts', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => resetRateLimits())
  group.each.setup(() => seedCatalogue())
  const original = { directory: SetPartsImporter.directory, download: SetPartsImporter.download }
  group.each.teardown(() => {
    SetPartsImporter.directory = original.directory
    SetPartsImporter.download = original.download
  })

  test('loads the list right away from the Rebrickable files', async ({ client, assert }) => {
    const { directory } = await writeDumps()
    SetPartsImporter.directory = () => directory
    SetPartsImporter.download = async () => {
      throw new Error('Fichiers déjà là : pas de téléchargement')
    }

    const before = await client.get(FALCON).withInertia()
    before.assertStatus(200)
    assert.isNull(before.inertiaProps.parts)
    assert.isFalse(before.inertiaProps.requested)

    const response = await client.post(FALCON).withCsrfToken().redirects(0)
    response.assertStatus(302)
    response.assertHeader('location', FALCON)
    const page = await client.get(FALCON).withInertia()
    assert.lengthOf(page.inertiaProps.parts, 3)
    assert.lengthOf(await SetPartsImporter.pending(undefined, 0), 0)

    // The set page links to the list
    const setPage = await client.get('/sets/75192-1-millennium-falcon')
    assert.include(setPage.text(), `href="${FALCON}"`)
  })

  test('waits for the night when the files cannot be read', async ({ client, assert }) => {
    SetPartsImporter.directory = () => app.makePath('tmp/test-set-parts-missing')
    SetPartsImporter.download = async () => {
      throw new Error('CDN injoignable')
    }
    await client.post(FALCON).withCsrfToken().redirects(0)
    const page = await client.get(FALCON).withInertia()
    assert.isNull(page.inertiaProps.parts)
    assert.isTrue(page.inertiaProps.requested)
    const pending = await SetPartsImporter.pending(undefined, 0)
    assert.deepEqual(
      pending.map((set) => set.setNum),
      ['75192-1']
    )
  })

  test('fills a few lists ahead each night, the wishlists first', async ({ assert }) => {
    const car = await BrickSet.findByOrFail('set_num', '8880-1')
    const user = await createUser()
    await UserSet.create({ userId: user.id, setId: car.id, status: 'wanted' })
    const ahead = await SetPartsImporter.pending(undefined, 2)
    assert.lengthOf(ahead, 2)
    assert.equal(ahead[0].setNum, '8880-1')
    assert.lengthOf(await SetPartsImporter.pending(undefined, 0), 0)

    // A set with its list is not taken again
    await db.from('sets').where('id', car.id).update({ parts_fetched_at: '2026-01-01 00:00:00' })
    const next = await SetPartsImporter.pending(undefined, 10)
    assert.isFalse(next.some((set) => set.setNum === '8880-1'))
  })

  test('fills the lists from the Rebrickable files', async ({ assert }) => {
    const falcon = await BrickSet.findByOrFail('set_num', '75192-1')
    const other = await BrickSet.findByOrFail('set_num', '8880-1')
    await SetInventory.request(falcon)
    // A set of a collection waits without being asked for
    const user = await createUser()
    await UserSet.create({ userId: user.id, setId: other.id, status: 'owned' })
    assert.lengthOf(await SetPartsImporter.pending(undefined, 0), 2)

    const { paths } = await writeDumps()
    const stats = await SetPartsImporter.run(paths, await SetPartsImporter.pending(undefined, 0))
    assert.equal(stats.created, 1)
    assert.equal(stats.skipped, 1) // 8880-1 has no inventory in the files

    const lines = await SetInventory.lines(falcon.id)
    assert.deepEqual(
      lines.map((row) => [row.partNum, row.colorName, row.quantity, row.bricklinkColor]),
      [
        ['3023', 'Black', 4, 11],
        ['973pr1', 'Odd', 2, null],
        ['3001', 'Red', 5, 5],
      ]
    )
    const odd = lines.find((row) => row.partNum === '973pr1')!
    assert.equal(odd.partName, 'Torso')
    assert.isNull(odd.imgUrl)
    assert.isNull(odd.colorRgb)
    assert.isTrue(Boolean(odd.isTrans))

    await falcon.refresh()
    assert.isNotNull(falcon.partsFetchedAt)
    assert.isNull(falcon.partsRequestedAt)
    assert.lengthOf(await SetPartsImporter.pending(undefined, 0), 0)
  })

  test('saves the missing parts and exports them for BrickLink', async ({ client, assert }) => {
    const set = await BrickSet.findByOrFail('set_num', '75192-1')
    const red = await savePart(set.id, {})
    const black = await savePart(set.id, { partNum: '3023', colorId: 0, bricklinkColor: 11 })
    const odd = await savePart(set.id, { partNum: 'x99', colorId: 9999, bricklinkColor: null })
    set.partsFetchedAt = set.createdAt
    await set.save()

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

    // Every set at once, and each part with a link to buy it
    const all = await client.get('/ma-collection/pieces-manquantes').loginAs(user).withInertia()
    assert.equal(all.inertiaProps.total, 3)
    const brick = all.inertiaProps.parts.find(
      (part: { partNum: string }) => part.partNum === '3001'
    )
    assert.equal(
      brick.buyUrl,
      'https://www.bricklink.com/v2/catalog/catalogitem.page?P=3001&idColor=5#T=S&C=5'
    )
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

  test('removes a part found or received, in every set', async ({ client, assert }) => {
    const set = await BrickSet.findByOrFail('set_num', '75192-1')
    const red = await savePart(set.id, {})
    const black = await savePart(set.id, { partNum: '3023', colorId: 0, bricklinkColor: 11 })
    const user = await createUser()
    const other = await createUser({ email: 'autre@example.com', username: 'autre' })
    const entry = await UserSet.create({ userId: user.id, setId: set.id, status: 'owned' })
    const otherEntry = await UserSet.create({ userId: other.id, setId: set.id, status: 'owned' })
    await UserMissingPart.createMany([
      { userSetId: entry.id, setPartId: red.id, quantity: 2 },
      { userSetId: entry.id, setPartId: black.id, quantity: 1 },
      { userSetId: otherEntry.id, setPartId: red.id, quantity: 1 },
    ])

    const response = await client
      .delete('/ma-collection/pieces-manquantes/piece')
      .loginAs(user)
      .withCsrfToken()
      .form({ partNum: '3001', colorId: '4' })
      .redirects(0)
    response.assertStatus(302)
    response.assertHeader('location', '/ma-collection/pieces-manquantes')

    const left = await UserMissingPart.query().orderBy('id')
    assert.deepEqual(
      left.map((row) => [row.userSetId, row.setPartId]),
      [
        [entry.id, black.id],
        [otherEntry.id, red.id],
      ]
    )
  })

  test('shows how many parts are missing on the set and in the collection', async ({
    client,
    assert,
  }) => {
    const set = await BrickSet.findByOrFail('set_num', '75192-1')
    const red = await savePart(set.id, {})
    const black = await savePart(set.id, { partNum: '3023', colorId: 0, bricklinkColor: 11 })
    const user = await createUser()
    const entry = await UserSet.create({ userId: user.id, setId: set.id, status: 'owned' })
    await UserMissingPart.createMany([
      { userSetId: entry.id, setPartId: red.id, quantity: 2 },
      { userSetId: entry.id, setPartId: black.id, quantity: 1 },
    ])

    const page = await client.get('/sets/75192-1-millennium-falcon').loginAs(user).withInertia()
    assert.equal(page.inertiaProps.ownedEntry.missingParts, 3)

    const list = await client.get('/ma-collection').loginAs(user).withInertia()
    assert.equal(list.inertiaProps.entries[set.id].missingParts, 3)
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
    const part = await savePart(set.id, {})
    const entry = await UserSet.create({ userId: user.id, setId: set.id, status: 'owned' })
    await UserMissingPart.create({ userSetId: entry.id, setPartId: part.id, quantity: 1 })
    await entry.delete()
    assert.lengthOf(await UserMissingPart.all(), 0)
  })
})

test.group('Set parts helpers', () => {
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
    assert.equal(
      brickLinkPartUrl({ bricklinkPart: null, partNum: '973 pr1', bricklinkColor: null }),
      'https://www.bricklink.com/v2/catalog/catalogitem.page?P=973%20pr1#T=S'
    )
  })
})
