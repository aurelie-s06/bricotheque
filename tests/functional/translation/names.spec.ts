import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import NameFiles, { csvField } from '#services/translation/name_files'
import { seedCatalogue } from '#tests/helpers/catalogue'
import { createUser } from '#tests/helpers/auth'

const setName = async (setNum: string) => {
  const row = await db.from('sets').where('set_num', setNum).firstOrFail()
  return row.name_fr as string | null
}

/** A folder with one names file */
async function namesFolder(rows: string[][]) {
  const directory = await mkdtemp(join(tmpdir(), 'names-'))
  const lines = ['type,number,name,name_fr', ...rows.map((row) => row.map(csvField).join(','))]
  await writeFile(join(directory, '001.csv'), lines.join('\n'))
  return directory
}

test.group('French names from the files', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => seedCatalogue())

  test('imports the names, then leaves them alone', async ({ assert }) => {
    const directory = await namesFolder([
      ['set', '75192-1', 'Millennium Falcon™', 'Le Faucon Millenium™'],
      ['set', '8880-1', 'Super Car', 'La super voiture'],
      ['set', '0000-1', 'Unknown', 'Inconnu'],
    ])
    const stats = await NameFiles.importAll(directory)
    assert.deepEqual(stats, { saved: 2, unchanged: 0, skipped: 1 })
    assert.equal(await setName('75192-1'), 'Le Faucon Millenium™')

    const again = await NameFiles.importAll(directory)
    assert.deepEqual(again, { saved: 0, unchanged: 2, skipped: 1 })
  })

  test('a renamed set or a name typed in the back office is not replaced', async ({ assert }) => {
    await db.from('sets').where('set_num', '8880-1').update({ name: 'Super Car V2' })
    await db
      .from('sets')
      .where('set_num', '75192-1')
      .update({ name_fr: 'Faucon Millenium', locked_fields: 'name_fr' })
    const directory = await namesFolder([
      ['set', '75192-1', 'Millennium Falcon™', 'Le Faucon Millenium™'],
      ['set', '8880-1', 'Super Car', 'La super voiture'],
    ])
    const stats = await NameFiles.importAll(directory)
    assert.equal(stats.saved, 0)
    assert.equal(await setName('75192-1'), 'Faucon Millenium')
    assert.isNull(await setName('8880-1'))
    // The renamed set is still to translate
    const pending = await NameFiles.pending(10)
    assert.isTrue(pending.some((item) => item.name === 'Super Car V2'))
    assert.isFalse(pending.some((item) => item.number === '75192-1'))
  })

  test('the sets of the collections come first, the minifigs after the sets', async ({
    assert,
  }) => {
    const car = await db.from('sets').where('set_num', '8880-1').firstOrFail()
    const user = await createUser()
    await db.table('user_sets').insert({
      user_id: user.id,
      set_id: car.id,
      status: 'wanted',
      quantity: 1,
      created_at: '2026-01-01 00:00:00',
    })
    const pending = await NameFiles.pending(100)
    assert.equal(pending[0].number, '8880-1')
    const firstMinifig = pending.findIndex((item) => item.type === 'minifig')
    assert.isAbove(firstMinifig, 0)
    assert.isTrue(pending.slice(firstMinifig).every((item) => item.type === 'minifig'))
  })

  test('a doubtful name is flagged, a later file wins', async ({ assert }) => {
    const directory = await namesFolder([['set', '8880-1', 'Super Car', 'La super voiture']])
    const header = 'type,number,name,name_fr,check'
    await writeFile(
      join(directory, '002.csv'),
      [header, 'set,8880-1,Super Car,La supervoiture,nom officiel inconnu'].join('\n')
    )
    const stats = await NameFiles.importAll(directory)
    assert.deepEqual(stats, { saved: 1, unchanged: 0, skipped: 0 })
    const row = await db.from('sets').where('set_num', '8880-1').firstOrFail()
    assert.equal(row.name_fr, 'La supervoiture')
    assert.equal(row.name_fr_check, 'nom officiel inconnu')

    // Corrected in a newer file: no longer to check
    await writeFile(
      join(directory, '003.csv'),
      [header, 'set,8880-1,Super Car,La supervoiture,'].join('\n')
    )
    assert.deepEqual(await NameFiles.importAll(directory), { saved: 1, unchanged: 0, skipped: 0 })
    const after = await db.from('sets').where('set_num', '8880-1').firstOrFail()
    assert.isNull(after.name_fr_check)
  })

  test('a missing folder imports nothing', async ({ assert }) => {
    const stats = await NameFiles.importAll('/nowhere/names_fr')
    assert.deepEqual(stats, { saved: 0, unchanged: 0, skipped: 0 })
  })
})

test.group('French names on the site', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(async () => {
    await seedCatalogue()
    await db
      .from('sets')
      .where('set_num', '75192-1')
      .update({ name_fr: 'Le Faucon Millenium', name_fr_source: 'Millennium Falcon™' })
  })

  test('a set is found by its French name, accents and case ignored', async ({
    client,
    assert,
  }) => {
    const response = await client.get('/sets').qs({ q: 'faucon MILLÉNIUM' }).withInertia()
    const sets = response.inertiaProps.sets as { setNum: string; nameFr: string | null }[]
    assert.deepEqual(
      sets.map((set) => set.setNum),
      ['75192-1']
    )
    assert.equal(sets[0].nameFr, 'Le Faucon Millenium')

    const suggestions = await client.get('/recherche/suggestions').qs({ q: 'faucon' })
    assert.equal(suggestions.body().sets[0].nameFr, 'Le Faucon Millenium')
  })

  test('the set page shows the French name, and the English one under it', async ({ client }) => {
    const set = await db.from('sets').where('set_num', '75192-1').firstOrFail()
    const response = await client.get(`/sets/75192-1-${set.slug}`)
    response.assertTextIncludes('<h1>Le Faucon Millenium</h1>')
    response.assertTextIncludes('lang="en">Millennium Falcon™</p>')
  })
})
