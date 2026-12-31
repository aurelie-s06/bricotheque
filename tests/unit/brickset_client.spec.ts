import { test } from '@japa/runner'
import BricksetClient from '#services/brickset/brickset_client'

const timeout = () => new DOMException('The operation was aborted due to timeout', 'TimeoutError')
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

/** Client whose calls give these answers one after the other */
function clientWith(answers: (Error | Response)[], retriesMs?: number[]) {
  const calls = { count: 0 }
  const client = new BricksetClient('key', {
    retriesMs,
    fetch: async () => {
      const answer = answers[calls.count++]
      if (answer instanceof Error) throw answer
      return answer
    },
  })
  return { client, calls }
}

test.group('Brickset client', () => {
  test('tries again after a timeout, a network failure or a server error', async ({ assert }) => {
    const usage = [{ dateStamp: new Date().toISOString(), count: 7 }]
    const { client, calls } = clientWith(
      [
        timeout(),
        new TypeError('fetch failed'),
        json({}, 503),
        json({ status: 'success', apiKeyUsage: usage }),
      ],
      [0, 0, 0]
    )
    assert.equal(await client.getSetsCallsToday(), 7)
    assert.equal(calls.count, 4)
  })

  test('gives up after the last try, and at once without retries', async ({ assert }) => {
    const patient = clientWith([timeout(), timeout()], [0])
    await assert.rejects(() => patient.client.getSetsCallsToday(), /timeout/)
    assert.equal(patient.calls.count, 2)

    const quick = clientWith([timeout()])
    await assert.rejects(() => quick.client.getSetsCallsToday(), /timeout/)
    assert.equal(quick.calls.count, 1)
  })

  test('does not insist when Brickset refuses', async ({ assert }) => {
    const { client, calls } = clientWith(
      [json({ status: 'error', message: 'API limit exceeded' })],
      [0, 0]
    )
    await assert.rejects(() => client.getSets({ year: '2026' }), /API limit exceeded/)
    assert.equal(calls.count, 1)
  })
})
