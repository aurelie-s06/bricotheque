import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import DescriptionFiles, { type DescriptionEntry } from '#services/translation/description_files'
import { sha1 } from '#services/translation/description_translator'
import { seedCatalogue } from '#tests/helpers/catalogue'

const FALCON = 'Welcome to the largest Millennium Falcon.'
const CAR = 'A super car.'

const french = async (setNum: string) => {
  const row = await db.from('sets').where('set_num', setNum).firstOrFail()
  return row.description_fr as string | null
}

/** A folder with one descriptions file */
async function descriptionsFolder(entries: DescriptionEntry[]) {
  const directory = await mkdtemp(join(tmpdir(), 'descriptions-'))
  await writeFile(join(directory, '0001.json'), JSON.stringify(entries))
  return directory
}

test.group('French descriptions from the files', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(async () => {
    await seedCatalogue()
    await db.from('sets').where('set_num', '8880-1').update({ description: CAR })
  })

  test('imports the descriptions, then leaves them alone', async ({ assert }) => {
    const directory = await descriptionsFolder([
      { number: '75192-1', source_hash: sha1(FALCON), description_fr: 'Bienvenue à bord.' },
      { number: '8880-1', source_hash: sha1(CAR), description_fr: 'Une super voiture.' },
      { number: '0000-1', source_hash: sha1('x'), description_fr: 'Inconnu' },
    ])
    const stats = await DescriptionFiles.importAll(directory)
    assert.deepEqual(stats, { saved: 2, unchanged: 0, skipped: 1 })
    assert.equal(await french('75192-1'), 'Bienvenue à bord.')
    const row = await db.from('sets').where('set_num', '8880-1').firstOrFail()
    assert.equal(row.description_fr_source_hash, sha1(CAR))

    const again = await DescriptionFiles.importAll(directory)
    assert.deepEqual(again, { saved: 0, unchanged: 2, skipped: 1 })
  })

  test('a changed English text or an existing translation is not replaced', async ({ assert }) => {
    await db.from('sets').where('set_num', '8880-1').update({ description: 'A new super car.' })
    await db.from('sets').where('set_num', '75192-1').update({ description_fr: 'Déjà traduit.' })
    const directory = await descriptionsFolder([
      { number: '75192-1', source_hash: sha1(FALCON), description_fr: 'Bienvenue à bord.' },
      { number: '8880-1', source_hash: sha1(CAR), description_fr: 'Une super voiture.' },
    ])
    const stats = await DescriptionFiles.importAll(directory)
    assert.deepEqual(stats, { saved: 0, unchanged: 0, skipped: 2 })
    assert.equal(await french('75192-1'), 'Déjà traduit.')
    assert.isNull(await french('8880-1'))
    // Still to translate, with its new text
    const pending = await DescriptionFiles.pending(10)
    assert.deepInclude(pending, {
      number: '8880-1',
      name: 'Super Car',
      description: 'A new super car.',
    })
    assert.isFalse(pending.some((item) => item.number === '75192-1'))
  })

  test('a missing folder imports nothing', async ({ assert }) => {
    const stats = await DescriptionFiles.importAll('/nowhere/descriptions_fr')
    assert.deepEqual(stats, { saved: 0, unchanged: 0, skipped: 0 })
  })
})
