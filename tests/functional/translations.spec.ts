import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import { sha1 } from '#services/translation/description_translator'
import { translationIssues } from '#services/translation/translation_check'
import { seedCatalogue } from '#tests/helpers/catalogue'
import { createUser, resetRateLimits } from '#tests/helpers/auth'

const createAdmin = async () => {
  const admin = await createUser({ email: 'admin@example.com', username: 'admin' })
  admin.isAdmin = true
  await admin.save()
  return admin
}

const setWithDescription = () => db.from('sets').whereNotNull('description').firstOrFail()

test.group('Translations typed in the site', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => resetRateLimits())
  group.each.setup(() => seedCatalogue())

  test('the list shows the sets to translate with their English text', async ({
    client,
    assert,
  }) => {
    const set = await setWithDescription()
    const page = await client
      .get('/admin/traductions')
      .loginAs(await createAdmin())
      .withInertia()
    page.assertInertiaComponent('admin/translations')
    assert.equal(page.inertiaProps.filter, 'todo')
    const item = page.inertiaProps.items.find((row: { id: number }) => row.id === set.id)
    assert.equal(item.description, set.description)
    assert.equal(item.descriptionFr, '')
    assert.isAbove(page.inertiaProps.counts.toTranslate, 0)
    // Each main theme tells how many sets are left to translate
    const options: { count: number }[] = page.inertiaProps.filters.themeOptions
    assert.equal(
      options.reduce((sum, option) => sum + option.count, 0),
      page.inertiaProps.counts.toTranslate
    )
  })

  test('the list is filtered by theme', async ({ client, assert }) => {
    const admin = await createAdmin()
    const total = async (theme: string) => {
      const page = await client.get('/admin/traductions').qs({ theme }).loginAs(admin).withInertia()
      return page.inertiaProps.pagination.total as number
    }
    assert.equal(await total('star-wars'), 1)
    assert.equal(await total('technic'), 0)
  })

  test('the French name is saved and locked; an empty field releases it', async ({
    client,
    assert,
  }) => {
    const admin = await createAdmin()
    const set = await setWithDescription()
    const save = (nameFr: string) =>
      client
        .put(`/admin/traductions/${set.id}`)
        .loginAs(admin)
        .form({ nameFr, descriptionFr: '' })
        .withCsrfToken()
        .redirects(0)

    await save('  Le nom français  ')
    let row = await db.from('sets').where('id', set.id).first()
    assert.equal(row.name_fr, 'Le nom français')
    assert.equal(row.name_fr_source, set.name)
    assert.include(row.locked_fields, 'name_fr')

    const page = await client
      .get('/admin/traductions')
      .qs({ statut: 'all', q: 'nom français' })
      .loginAs(admin)
      .withInertia()
    assert.equal(page.inertiaProps.items[0].nameFr, 'Le nom français')
    assert.equal(page.inertiaProps.counts.names, 1)

    await save('')
    row = await db.from('sets').where('id', set.id).first()
    assert.isNull(row.name_fr)
    assert.notInclude(row.locked_fields ?? '', 'name_fr')
  })

  test('saves a translation, shown on the set page; an empty field removes it', async ({
    client,
    assert,
  }) => {
    const admin = await createAdmin()
    const set = await setWithDescription()

    const saved = await client
      .put(`/admin/traductions/${set.id}`)
      .loginAs(admin)
      .form({ descriptionFr: '  Une belle description.  ' })
      .withCsrfToken()
      .redirects(0)
    saved.assertFlashMessage('success', `La traduction de « ${set.name} » est enregistrée.`)
    const row = await db.from('sets').where('id', set.id).first()
    assert.equal(row.description_fr, 'Une belle description.')
    assert.isNotNull(row.description_fr_source_hash)

    const detail = await client.get(`/sets/${set.set_num}`).withInertia()
    assert.equal(detail.inertiaProps.set.descriptionFr, 'Une belle description.')

    const done = await client
      .get('/admin/traductions')
      .qs({ statut: 'done' })
      .loginAs(admin)
      .withInertia()
    assert.deepEqual(
      done.inertiaProps.items.map((item: { id: number }) => item.id),
      [set.id]
    )

    await client
      .put(`/admin/traductions/${set.id}`)
      .loginAs(admin)
      .form({ descriptionFr: '' })
      .withCsrfToken()
    const cleared = await db.from('sets').where('id', set.id).first()
    assert.isNull(cleared.description_fr)
  })

  test('the translations with another layout are listed to check', async ({ client, assert }) => {
    const admin = await createAdmin()
    const set = await setWithDescription()
    const english = 'An intro text.\n\n• Title – First point\n\n• Other – Second point'
    const save = (french: string) =>
      db.from('sets').where('id', set.id).update({
        description: english,
        description_fr: french,
        description_fr_translated_at: '2026-12-14 03:40:00',
      })
    const toCheck = async () => {
      const page = await client
        .get('/admin/traductions')
        .qs({ statut: 'check' })
        .loginAs(admin)
        .withInertia()
      return page.inertiaProps.items as { id: number; issues: string[] }[]
    }

    await save('Une introduction.\n\n• Titre – Premier point\n\n• Autre – Second point')
    assert.lengthOf(await toCheck(), 0)
    const healthy = await client.get('/admin/sante').loginAs(admin).withInertia()
    assert.equal(healthy.inertiaProps.translations.toCheck, 0)
    const progress = await client.get('/admin/traductions/suivi').loginAs(admin).withInertia()
    progress.assertInertiaComponent('admin/translations_progress')
    assert.equal(progress.inertiaProps.descriptions.done, 1)
    assert.equal(progress.inertiaProps.latest[0].setNum, set.set_num)
    assert.isTrue(progress.inertiaProps.latest[0].ok)

    await save('Une introduction. • Titre – Premier point • Autre – Second point &amp; fin')
    const [item] = await toCheck()
    assert.equal(item.id, set.id)
    assert.sameMembers(item.issues, ['code', 'features'])
    const warned = await client.get('/admin/sante').loginAs(admin).withInertia()
    assert.equal(warned.inertiaProps.translations.status, 'warning')
    const warnedProgress = await client.get('/admin/traductions/suivi').loginAs(admin).withInertia()
    assert.isFalse(warnedProgress.inertiaProps.latest[0].ok)
  })

  test('a reported layout can be accepted, until a text changes', async ({ client, assert }) => {
    const admin = await createAdmin()
    const set = await setWithDescription()
    await db
      .from('sets')
      .where('id', set.id)
      .update({ description: 'One.\n\nTwo.', description_fr: 'Un. Deux, regroupés exprès.' })
    const toCheck = async () => {
      const page = await client
        .get('/admin/traductions')
        .qs({ statut: 'check' })
        .loginAs(admin)
        .withInertia()
      return page.inertiaProps.items.length as number
    }
    assert.equal(await toCheck(), 1)

    const member = await client
      .post(`/admin/traductions/${set.id}/valider`)
      .loginAs(await createUser({ email: 'm@example.com', username: 'member' }))
      .withCsrfToken()
    member.assertStatus(404)

    await client.post(`/admin/traductions/${set.id}/valider`).loginAs(admin).withCsrfToken()
    assert.equal(await toCheck(), 0)
    const done = await client
      .get('/admin/traductions')
      .qs({ statut: 'done' })
      .loginAs(admin)
      .withInertia()
    assert.isTrue(done.inertiaProps.items[0].accepted)

    await db.from('sets').where('id', set.id).update({ description: 'One.\n\nTwo!' })
    assert.equal(await toCheck(), 1)
  })

  test('the English text can be corrected and is then kept by the imports', async ({
    client,
    assert,
  }) => {
    const admin = await createAdmin()
    const set = await setWithDescription()
    await client
      .put(`/admin/traductions/${set.id}`)
      .loginAs(admin)
      .form({ description: 'Corrected English.', descriptionFr: 'Anglais corrigé.' })
      .withCsrfToken()
    const row = await db.from('sets').where('id', set.id).first()
    assert.equal(row.description, 'Corrected English.')
    assert.equal(row.description_fr, 'Anglais corrigé.')
    assert.include(row.locked_fields, 'description')
    assert.equal(row.description_fr_source_hash, sha1('Corrected English.'))

    const page = await client
      .get('/admin/traductions')
      .qs({ statut: 'done' })
      .loginAs(admin)
      .withInertia()
    assert.isTrue(page.inertiaProps.items[0].englishLocked)

    // Saving the French text alone does not lock the English one
    const other = await db.from('sets').whereNot('id', set.id).firstOrFail()
    await db.from('sets').where('id', other.id).update({ description: 'Other.' })
    await client
      .put(`/admin/traductions/${other.id}`)
      .loginAs(admin)
      .form({ description: 'Other.\r\n', descriptionFr: 'Autre.' })
      .withCsrfToken()
    const kept = await db.from('sets').where('id', other.id).first()
    assert.isNull(kept.locked_fields)

    const empty = await client
      .put(`/admin/traductions/${set.id}`)
      .loginAs(admin)
      .form({ description: '', descriptionFr: 'x' })
      .withCsrfToken()
      .redirects(0)
    empty.assertStatus(302)
    const unchanged = await db.from('sets').where('id', set.id).first()
    assert.equal(unchanged.description, 'Corrected English.')
  })

  test('finds each layout problem of a translation', ({ assert }) => {
    const english = 'First paragraph here.\n\nSecond one.\n\n• Title – Text'
    assert.deepEqual(translationIssues(english, english), ['same'])
    assert.deepEqual(
      translationIssues(english, 'Premier paragraphe. Le second.\n\n• Titre – Texte'),
      ['paragraphs']
    )
    assert.deepEqual(
      translationIssues(english, 'Premier paragraphe.\n\nLe second.\n\n• Titre : le texte'),
      ['titles']
    )
    assert.include(translationIssues(english, 'Court.'), 'short')
  })

  test('without the role, a translation cannot be saved', async ({ client }) => {
    const set = await setWithDescription()
    const member = await client
      .put(`/admin/traductions/${set.id}`)
      .loginAs(await createUser())
      .form({ descriptionFr: 'x' })
      .withCsrfToken()
    member.assertStatus(404)
  })
})
