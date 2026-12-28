// @flags: --enable-source-maps --import=./test/jsx.mjs
// The shipped designs against their own rules: each is rendered for real
// (react-dom into a happy-dom document) in the states that turn rules on,
// and @xeplr/ui-utils' own missingFrom — the check the pages run — finds
// nothing missing. Then the pages: a design that leaves a control out is
// refused, the page showing what is missing instead of the design.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { openBrowser } from './dom.js'

let React, missingFrom, src, browser, render

before(async () => {
  browser = await openBrowser()
  ;({ React, src, missingFrom, render } = browser)
})

after(async () => { await browser.close() })

const noop = () => {}
const KINDS = [
  { key: 'db_request', label: 'New database', blurb: 'A database on our servers', team: 'DBA', approval: { role: 'IT Head' } },
  { key: 'support', label: 'Customer support', team: 'Support', approval: null }
]

const TICKET = {
  id: 't1', number: 'DB-7', kind: 'db_request', kindLabel: 'New database', title: 'Reporting DB', status: 'taken', statusWords: 'Taken',
  team: 'DBA', requester: { userId: 'u_asha', name: 'Asha' }, assignee: { userId: 'u_meera', name: 'Meera' },
  dueAt: new Date(Date.now() + 86400000).toISOString(), raisedAt: new Date().toISOString(),
  details: [{ name: 'databaseName', label: 'Database name', value: 'pune' }],
  messages: [
    { id: 'm1', kind: 'event', event: 'raised', by: { name: 'Asha' }, at: new Date().toISOString() },
    { id: 'm2', kind: 'reply', body: 'Which server?', by: { name: 'Meera' }, at: new Date().toISOString() },
    { id: 'm3', kind: 'note', body: 'Check the disk', by: { name: 'Meera' }, at: new Date().toISOString() }
  ],
  waitingFor: [{ kind: 'screen', role: 'DBA', takenBy: 'u_meera' }],
  may: { reply: true, note: true, take: true, give: true, wait: true, close: true, approve: true, withdraw: true }
}

function ticketState(over) {
  return Object.assign({
    ticket: TICKET, error: '', busy: '', may: TICKET.may, steps: src.stepsOf(TICKET, KINDS[0]), waiting: 'With Meera',
    reply: '', setReply: noop, mode: 'reply', setMode: noop, send: noop, take: noop,
    giving: null, startGive: noop, searchPeople: noop, setGiveTo: noop, setGiveReason: noop, give: noop, cancelGive: noop,
    asking: null, ask: noop, setAskText: noop, confirm: noop, cancelAsk: noop
  }, over)
}

test('Raise: the kinds, then the kind\'s form', async () => {
  const choosing = { kinds: KINDS, kind: null, form: null, error: '', raised: null, loading: false, choosing: true, canGoBack: false, pick: noop, back: noop, save: noop }
  let r = await render(React.createElement(src.RaiseScreen, { r: choosing, renderForm: () => null }))
  assert.deepEqual(missingFrom(r.el, src.RAISE_RULES, choosing), [])
  assert.equal(r.el.querySelectorAll('[data-xeplr-kind]').length, 2)
  assert.match(r.el.textContent, /Approved by IT Head, then DBA/)
  await r.done()

  const filling = Object.assign({}, choosing, { kind: KINDS[0], form: { id: 'ticket_db_request_edit', nodes: [] }, choosing: false, canGoBack: true })
  r = await render(React.createElement(src.RaiseScreen, { r: filling, renderForm: () => React.createElement('p', null, 'the form') }))
  assert.deepEqual(missingFrom(r.el, src.RAISE_RULES, filling), [])
  assert.match(r.el.querySelector('#xeplr-tickets-form').textContent, /the form/)
  await r.done()
})

test('Inbox: views, search, list', async () => {
  const b = {
    view: 'teams', status: 'open', kind: '', q: '', openId: 't1', tickets: [TICKET], total: 1,
    views: src.viewsFor({ mine: 1, teams: 1 }, 'teams', true), staff: true, loading: false, error: '',
    setView: noop, setStatus: noop, setKind: noop, setQ: noop, open: noop, close: noop, reload: noop
  }
  const r = await render(React.createElement(src.InboxScreen, { b, onRaise: noop, renderTicket: (id) => React.createElement('p', null, 'ticket ' + id) }))
  assert.deepEqual(missingFrom(r.el, src.INBOX_RULES, b), [])
  assert.match(r.el.querySelector('#xeplr-tickets-list').textContent, /DB-7/)
  assert.match(r.el.textContent, /ticket t1/)
  await r.done()
})

test('One ticket: every button the server allows, the reason box, Give to…', async () => {
  for (const state of [
    ticketState(),
    ticketState({ asking: { action: 'reject', text: '' } }),
    ticketState({ giving: { q: '', people: [{ id: 'u_mira', name: 'Mira' }], teams: ['DBA'], to: null, reason: '' } }),
    ticketState({ mode: 'note' })
  ]) {
    const r = await render(React.createElement(src.TicketView, { t: state, onClose: noop }))
    assert.deepEqual(missingFrom(r.el, src.TICKET_RULES, state), [])
    await r.done()
  }
  // Nothing allowed (a closed ticket): no buttons are drawn, and none are required.
  const closed = ticketState({ ticket: Object.assign({}, TICKET, { status: 'closed', may: {} }), may: {} })
  const r = await render(React.createElement(src.TicketView, { t: closed }))
  assert.equal(r.el.querySelectorAll('[data-xeplr-action]').length, 0)
  assert.deepEqual(missingFrom(r.el, src.TICKET_RULES, closed), [])
  await r.done()
})

test('a design without the Close button breaks the rules', async () => {
  const state = ticketState()
  const r = await render(React.createElement(src.TicketView, { t: Object.assign({}, state, { may: Object.assign({}, state.may, { close: false }) }) }))
  const missing = missingFrom(r.el, src.TICKET_RULES, state)
  assert.equal(missing.length, 1)
  assert.match(missing[0], /"Close" button/)
  await r.done()
})

test('a page refuses a design that leaves out a control', async () => {
  // The server cannot be reached: the inbox still needs its views and its search.
  const api = src.createTicketsApi({ fetch: () => Promise.reject(Object.assign(new Error('Could not reach the server'), { status: 0 })) })
  const NoSearch = ({ b }) => React.createElement('nav', { id: 'xeplr-tickets-views' },
    b.views.map((v) => React.createElement('button', { key: v.key, 'data-xeplr-view': v.key }, v.label)))
  const quiet = console.error; console.error = () => {}
  let r
  try { r = await render(React.createElement(src.InboxPage, { api, design: NoSearch })) } finally { console.error = quiet }
  const alert = r.el.querySelector('.xeplr-tickets-broken')
  assert.ok(alert, 'the page shows the error, not the design')
  assert.match(alert.textContent, /InboxPage: this design cannot be used/)
  assert.match(alert.textContent, /search box/)
  await r.done()

  // The shipped design passes, and says the server could not be reached.
  r = await render(React.createElement(src.InboxPage, { api }))
  assert.equal(r.el.querySelector('.xeplr-tickets-broken'), null)
  assert.match(r.el.textContent, /Could not reach the server/)
  await r.done()
})
