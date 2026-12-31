import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import { createUser, resetRateLimits } from '#tests/helpers/auth'

test.group('Back office: parts lists', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => resetRateLimits())

  test('sorts the sets by the state of their parts list', async ({ client, assert }) => {
    const admin = await createUser({ email: 'admin@example.com', username: 'admin' })
    admin.isAdmin = true
    await admin.save()
    const now = '2026-01-01 00:00:00'
    await db.table('themes').insert({ id: 999_003, name: 'Lists', slug: 'lists' })
    const set = (number: string, extra: Record<string, unknown> = {}) => ({
      set_num: `${number}-1`,
      number,
      variant: 1,
      name: `Set ${number}`,
      slug: `set-${number}`,
      year: 2026,
      theme_id: 999_003,
      kind: 'set',
      num_parts: 10,
      parts_fetched_at: null,
      parts_requested_at: null,
      created_at: now,
      ...extra,
    })
    await db
      .table('sets')
      .multiInsert([
        set('99301'),
        set('99302', { parts_requested_at: now }),
        set('99303', { parts_fetched_at: now }),
        set('99304', { parts_fetched_at: now }),
        set('99305', { num_parts: 0 }),
        set('99306', { kind: 'gear' }),
      ])
    const ready = await db.from('sets').where('set_num', '99304-1').firstOrFail()
    await db.table('set_parts').insert({
      set_id: ready.id,
      part_num: '3001',
      part_name: 'Brick 2 x 4',
      color_id: 4,
      color_name: 'Red',
      quantity: 2,
      is_trans: false,
    })

    const numbers = async (statut?: string) => {
      const page = await client
        .get('/admin/listes-de-pieces')
        .qs({ theme: 'lists', ...(statut && { statut }) })
        .loginAs(admin)
        .withInertia()
      page.assertInertiaComponent('admin/parts_lists')
      return page.inertiaProps.items.map((item: { setNum: string }) => item.setNum) as string[]
    }
    assert.deepEqual(await numbers(), ['99301-1', '99302-1'])
    assert.deepEqual(await numbers('waiting'), ['99302-1'])
    assert.deepEqual(await numbers('empty'), ['99303-1'])
    assert.deepEqual(await numbers('ready'), ['99304-1'])
  })

  test('is hidden from the members', async ({ client }) => {
    const page = await client.get('/admin/listes-de-pieces').loginAs(await createUser())
    page.assertStatus(404)
  })
})
