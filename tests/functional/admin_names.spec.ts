import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import { seedCatalogue } from '#tests/helpers/catalogue'
import { createUser, resetRateLimits } from '#tests/helpers/auth'

const createAdmin = async () => {
  const admin = await createUser({ email: 'admin@example.com', username: 'admin' })
  admin.isAdmin = true
  await admin.save()
  return admin
}

test.group('Back office: French names', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => resetRateLimits())
  group.each.setup(() => seedCatalogue())
  // Every name translated, except in the tests below
  group.each.setup(async () => {
    for (const table of ['sets', 'minifigs']) {
      await db.from(table).update({ name_fr: db.raw("CONCAT(name, ' (fr)')"), name_fr_check: null })
    }
  })

  test('lists the names without translation or still in English', async ({ client, assert }) => {
    const admin = await createAdmin()
    const [missing, same, confirmed] = await db.from('sets').orderBy('id').limit(3)
    await db.from('sets').where('id', missing.id).update({ name_fr: null })
    await db.from('sets').where('id', same.id).update({ name_fr: same.name })
    await db
      .from('sets')
      .where('id', confirmed.id)
      .update({ name_fr: confirmed.name, locked_fields: 'name_fr' })
    const ids = async (qs: Record<string, string>) => {
      const page = await client.get('/admin/traductions/noms').qs(qs).loginAs(admin).withInertia()
      page.assertInertiaComponent('admin/names')
      return page.inertiaProps.items.map((item: { id: number }) => item.id) as number[]
    }

    // The empty one first
    assert.deepEqual(await ids({}), [missing.id, same.id])
    const done = await ids({ statut: 'done' })
    assert.include(done, confirmed.id)
    assert.notIncludeMembers(done, [missing.id])
    assert.notIncludeMembers(done, [same.id])
    assert.lengthOf(await ids({ type: 'minifigs' }), 0)

    const page = await client.get('/admin/traductions/noms').loginAs(admin).withInertia()
    assert.deepEqual(page.inertiaProps.counts.todo, { sets: 2, minifigs: 0 })
    const progress = await client.get('/admin/traductions/suivi').loginAs(admin).withInertia()
    assert.equal(progress.inertiaProps.namesTodo, 2)
  })

  for (const kind of ['sets', 'minifigs'] as const) {
    test(`saves, confirms and releases a French name (${kind})`, async ({ client, assert }) => {
      const admin = await createAdmin()
      const { id, name } = await db.from(kind).orderBy('id').firstOrFail()
      await db.from(kind).where('id', id).update({
        name_fr: name,
        name_fr_check: 'nom resté en anglais',
        name_fr_translated_at: '2026-12-01 08:00:00',
      })
      const save = (nameFr: string) =>
        client
          .put(`/admin/traductions/noms/${kind}/${id}`)
          .loginAs(admin)
          .form({ nameFr })
          .withCsrfToken()
          .redirects(0)
      const row = () => db.from(kind).where('id', id).firstOrFail()
      const listed = async (statut: string) => {
        const page = await client
          .get('/admin/traductions/noms')
          .qs({ type: kind, statut })
          .loginAs(admin)
          .withInertia()
        return page.inertiaProps.pagination.total as number
      }
      assert.equal(await listed('todo'), 1)
      assert.equal(await listed('check'), 1)

      // Confirmed as it is: out of both lists, and not a translation of today
      const before = await row()
      const confirmed = await save(name)
      confirmed.assertFlashMessage('success', `Le nom français de « ${name} » est enregistré.`)
      assert.equal(await listed('todo'), 0)
      assert.equal(await listed('check'), 0)
      const after = await row()
      assert.deepEqual(after.name_fr_translated_at, before.name_fr_translated_at)

      await save('  Le nom français  ')
      let current = await row()
      assert.equal(current.name_fr, 'Le nom français')
      assert.equal(current.name_fr_source, name)
      assert.include(current.locked_fields, 'name_fr')

      await save('')
      current = await row()
      assert.isNull(current.name_fr)
      assert.isNull(current.name_fr_source)
      assert.notInclude(current.locked_fields ?? '', 'name_fr')
    })
  }

  test('without the role, a name cannot be saved', async ({ client, assert }) => {
    const set = await db.from('sets').firstOrFail()
    const member = await client
      .put(`/admin/traductions/noms/sets/${set.id}`)
      .loginAs(await createUser())
      .form({ nameFr: 'x' })
      .withCsrfToken()
    member.assertStatus(404)
    const unchanged = await db.from('sets').where('id', set.id).firstOrFail()
    assert.equal(unchanged.name_fr, set.name_fr)
  })
})
