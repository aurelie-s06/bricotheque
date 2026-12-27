import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import DeeplApi, { DeeplError, type DeeplTranslationApi } from '#services/translation/deepl_api'
import NightlyTranslator from '#services/translation/nightly_translator'
import { seedCatalogue } from '#tests/helpers/catalogue'
import { createUser } from '#tests/helpers/auth'

class FakeDeepl implements DeeplTranslationApi {
  texts: string[] = []
  constructor(
    private used = 0,
    private error?: DeeplError
  ) {}
  async usage() {
    return { used: this.used, limit: 500_000 }
  }
  async translate(text: string) {
    this.texts.push(text)
    if (this.error) throw this.error
    return `FR: ${text}`
  }
}

const use = (api: DeeplTranslationApi) => {
  NightlyTranslator.apiFactory = () => api
}
const french = async (setNum: string) => {
  const row = await db.from('sets').where('set_num', setNum).firstOrFail()
  return row.description_fr as string | null
}

test.group('Nightly translation with DeepL', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(async () => {
    await seedCatalogue()
    await db.from('sets').where('set_num', '8880-1').update({ description: 'A super car.' })
  })
  group.each.teardown(() => {
    NightlyTranslator.apiFactory = undefined
    DeeplApi.fetcher = (input, init) => fetch(input, init)
  })

  test('the collected sets come first, then the biggest', async ({ assert }) => {
    const car = await db.from('sets').where('set_num', '8880-1').firstOrFail()
    const recent = new FakeDeepl()
    use(recent)
    await NightlyTranslator.run(1)
    assert.deepEqual(recent.texts, ['Welcome to the largest Millennium Falcon.'])

    await db.from('sets').update({ description_fr: null })
    const user = await createUser()
    await db.table('user_sets').insert({
      user_id: user.id,
      set_id: car.id,
      status: 'owned',
      quantity: 1,
      created_at: '2026-01-01 00:00:00',
    })
    use(new FakeDeepl())
    const stats = await NightlyTranslator.run(1)
    assert.equal(stats.translated, 1)
    assert.equal(await french('8880-1'), 'FR: A super car.')
    assert.isNull(await french('75192-1'))
  })

  test('never replaces a translation, even when the English text changed', async ({ assert }) => {
    await db
      .from('sets')
      .where('set_num', '8880-1')
      .update({ description_fr: 'Écrit à la main.', description_fr_source_hash: 'old' })
    use(new FakeDeepl())
    await NightlyTranslator.run(10)
    assert.equal(await french('8880-1'), 'Écrit à la main.')
  })

  test('stops just before the end of the free quota', async ({ assert }) => {
    // 1,500 characters left: under the margin kept, no description fits
    const api = new FakeDeepl(498_500)
    use(api)
    const warnings: string[] = []
    const stats = await NightlyTranslator.run(10, (message) => warnings.push(message))
    assert.equal(stats.translated, 0)
    assert.lengthOf(api.texts, 0)
    assert.match(warnings[0], /Quota gratuit/)
  })

  test('a refused text does not stop the others, a refused key does', async ({ assert }) => {
    const badText = new FakeDeepl(0, new DeeplError(400, 'texte'))
    use(badText)
    await NightlyTranslator.run(10)
    assert.lengthOf(badText.texts, 2)

    const badKey = new FakeDeepl(0, new DeeplError(403, 'clé'))
    use(badKey)
    await NightlyTranslator.run(10)
    assert.lengthOf(badKey.texts, 1)
  })

  test('keeps the paragraphs, the set name and the special characters', async ({ assert }) => {
    let sent: { text: string[]; formality: string } | undefined
    let address = ''
    DeeplApi.fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
      address = String(input)
      sent = JSON.parse(String(init?.body))
      return Response.json({ translations: sent!.text.map((text) => ({ text: `FR ${text}` })) })
    }) as typeof fetch
    const result = await new DeeplApi('key:fx').translate(
      'Build the Super Car & play.\n\n• 5 < 6 pieces\n\n• Fun – Drive it',
      'Super Car'
    )
    assert.equal(address, 'https://api-free.deepl.com/v2/translate')
    assert.equal(sent!.formality, 'prefer_less')
    assert.deepEqual(sent!.text, [
      'Build the <keep>Super Car</keep> &amp; play.',
      '5 &lt; 6 pieces',
      'Fun',
      'Drive it',
    ])
    assert.equal(
      result,
      'FR Build the Super Car & play.\n\n• FR 5 < 6 pieces\n\n• FR Fun – FR Drive it'
    )
  })
})
