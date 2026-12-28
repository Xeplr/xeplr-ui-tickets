// The client against the server's own route list: every call this package
// makes is a route @xeplr/tickets serves (its catalog, which its own test
// proves equal to its router), with the method it serves it on. Every route
// it serves is called by something here, so neither side drifts alone.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createTicketsApi, query } from '../src/ticketsApi.js'

const catalog = createRequire(import.meta.url)('@xeplr/tickets/lib/catalog.js')

function matches(route, method, path) {
  if (route.method !== method) return false
  const re = new RegExp('^' + route.path.replace(/:[^/]+/g, '[^/]+') + '$')
  return re.test(path)
}

test('every call is a route the server serves; every route is called', async () => {
  const sent = []
  const api = createTicketsApi({
    base: '/api/tickets/',
    fetch: async (url, opts) => { sent.push({ url, method: (opts && opts.method) || 'GET', body: opts && opts.body ? JSON.parse(opts.body) : null, signal: opts && opts.signal }); return {} }
  })
  await api.kinds()
  await api.form('db_request')
  await api.raise('db_request', { title: 'A DB' })
  const stop = new AbortController()
  await api.list({ view: 'teams', status: 'open', q: '' }, { signal: stop.signal })
  await api.get('t 1', { signal: stop.signal })
  await api.reply('t1', 'hi', true)
  await api.note('t1', 'n')
  await api.approve('t1', 'approved', 'ok')
  await api.take('t1')
  await api.give('t1', { role: 'DBA' }, 'leave')
  await api.close('t1', 'done')
  await api.withdraw('t1', 'no longer')
  await api.people('mi')

  const used = new Set()
  for (const s of sent) {
    assert.ok(s.url.startsWith('/api/tickets'), s.url + ' is under the base, its trailing slash dropped')
    const path = s.url.slice('/api/tickets'.length).split('?')[0] || '/'
    const route = catalog.routes.find((r) => matches(r, s.method, path))
    assert.ok(route, s.method + ' ' + path + ' is a route @xeplr/tickets serves')
    used.add(route.method + ' ' + route.path)
  }
  for (const r of catalog.routes) assert.ok(used.has(r.method + ' ' + r.path), r.method + ' ' + r.path + ' is called by the client')

  // What each body carries is what the server reads.
  const at = (u) => sent.find((s) => s.url === u)
  assert.deepEqual(at('/api/tickets/raise').body, { kind: 'db_request', values: { title: 'A DB' } })
  assert.equal(sent[3].url, '/api/tickets/?view=teams&status=open', 'empty values are left out of the query')
  assert.equal(sent[4].url, '/api/tickets/t%201', 'ids are escaped')
  assert.equal(sent[3].signal, stop.signal, 'a list can be stopped')
  assert.equal(sent[4].signal, stop.signal, 'a ticket\'s read can be stopped')
  assert.equal(sent[0].signal, undefined)
  assert.deepEqual(at('/api/tickets/t1/reply').body, { body: 'hi', wait: true })
  assert.deepEqual(at('/api/tickets/t1/approve').body, { decision: 'approved', comment: 'ok' })
  assert.deepEqual(at('/api/tickets/t1/give').body, { role: 'DBA', reason: 'leave' })
  assert.deepEqual(at('/api/tickets/t1/withdraw').body, { reason: 'no longer' })
})

test('the base defaults to /api/tickets; no fetch is refused', () => {
  assert.equal(createTicketsApi({ fetch: () => {} }).base, '/api/tickets')
  assert.throws(() => createTicketsApi({}), /pass \{ fetch \}/)
  assert.throws(() => createTicketsApi(), /pass \{ fetch \}/)
  assert.equal(query({}), '')
  assert.equal(query({ a: 'x y', b: null, c: undefined, d: '' }), '?a=x%20y')
})
