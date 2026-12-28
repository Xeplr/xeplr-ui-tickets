// @flags: --enable-source-maps --import=./test/jsx.mjs
// The ready-made pages against a REAL tickets server (@xeplr/tickets'
// testing/server.js: real Postgres, factory, workflow engine, SMTP). People
// click through the screens as they would: Asha raises a database request in
// its real factory form, Ravi approves it from To approve, Meera takes it and
// asks a question, Asha answers, Meera gives it to Mira, Mira closes it.
// Skipped, out loud, when there is no Postgres.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { openBrowser } from './dom.js'

const { startTestServer, as } = createRequire(import.meta.url)('@xeplr/tickets/testing/server.js')

let srv, b, skip = null
const ASHA = as('u_asha', ['Creator'])
const RAVI = as('u_ravi', ['IT Head'])
const MEERA = as('u_meera', ['DBA'])
const MIRA = as('u_mira', ['DBA'])

// What the app's authFetch is to the screens: the parsed body, or an Error
// with status and body. Here the sign-in is the test server's headers.
function apiAs(who) {
  return b.src.createTicketsApi({
    base: '/tickets',
    fetch: async (url, opts) => {
      const res = await fetch(srv.base + url, Object.assign({}, opts, { headers: Object.assign({ 'content-type': 'application/json' }, who) }))
      const body = await res.json().catch(() => null)
      if (!res.ok) throw Object.assign(new Error((body && body.message) || 'Something went wrong'), { status: res.status, body, code: body && body.code })
      return body
    }
  })
}

before(async () => {
  const quiet = console.log; console.log = () => {}
  try { srv = await startTestServer() } finally { console.log = quiet }
  if (srv.skip) { skip = srv.skip; return }
  b = await openBrowser()
})

after(async () => {
  if (b) await b.close()
  if (srv) await srv.stop()
})

const q = (r, sel) => r.el.querySelector(sel)
const button = (r, text) => Array.from(r.el.querySelectorAll('button')).find((x) => x.textContent.trim() === text)
// The reason box's own go button (Approve, Close…), not the ticket's button of the same name.
const inAsk = (r) => q(r, '#xeplr-tickets-ask .xeplr-tickets-btn--main')
let ticketId

test('Asha raises a database request in its own form', async (t) => {
  if (skip) return t.skip(skip)
  let raised = null
  const r = await b.render(b.React.createElement(b.src.RaisePage, { api: apiAs(ASHA), onRaised: (x) => { raised = x } }), '/tickets/new')
  // Two kinds: she picks one.
  const kindBtn = await b.until(() => q(r, '[data-xeplr-kind="db_request"]'), 'the kinds')
  assert.equal(r.el.querySelectorAll('[data-xeplr-kind]').length, 2)
  await b.click(kindBtn)
  await b.until(() => q(r, '#xeplr-tickets-form input[name="title"]'), 'the form')

  // Save with a required field empty: the form's own rule, nothing raised.
  await b.type(q(r, 'input[name="title"]'), 'Reporting DB for Pune')
  await b.click(button(r, 'Save'))
  assert.equal(raised, null)

  await b.type(q(r, 'input[name="databaseName"]'), 'pune_reporting')
  await b.choose(q(r, 'select[name="expectedSize"]'), 'under_10_gb')
  await b.type(q(r, 'textarea[name="whatIsItFor"]'), 'Plant dashboards')
  await b.click(button(r, 'Save'))
  await b.until(() => raised, 'the ticket')
  assert.match(raised.number, /^DB-\d+$/)
  assert.equal(raised.status, 'to_approve')
  assert.equal(raised.title, 'Reporting DB for Pune')
  ticketId = raised.id
  await b.until(() => /is raised/.test(r.el.textContent), 'the raised line')
  assert.ok(Math.abs(Date.parse(raised.raisedAt) - Date.now()) < 60000, 'raised now, in any time zone')
  await r.done()
})

test('Ravi approves it from To approve', async (t) => {
  if (skip) return t.skip(skip)
  const r = await b.render(b.React.createElement(b.src.InboxPage, { api: apiAs(RAVI) }), '/tickets?view=approve')
  const row = await b.until(() => q(r, '[data-xeplr-ticket="' + ticketId + '"]'), 'the ticket in To approve')
  await b.click(row)
  await b.until(() => q(r, '[data-xeplr-action="approve"]'), 'the Approve button')
  // The details are the form's, by label; the title is the heading, not a detail.
  assert.match(q(r, '.xeplr-tickets-details').textContent, /Database name.*pune_reporting/)
  assert.match(q(r, '.xeplr-tickets-details').textContent, /Under 10 GB/)
  assert.doesNotMatch(q(r, '.xeplr-tickets-details').textContent, /Title/)
  // He can approve, not work it.
  assert.equal(q(r, '[data-xeplr-action="take"]'), null)
  await b.click(q(r, '[data-xeplr-action="approve"]'))
  await b.type(q(r, '#xeplr-tickets-ask textarea'), 'Fine, keep it small')
  await b.click(inAsk(r))
  await b.until(() => !q(r, '#xeplr-tickets-ask') && /Open/.test(q(r, '.xeplr-tickets-ticket-head').textContent), 'it to be open')
  assert.match(q(r, '#xeplr-tickets-messages').textContent, /approved it: Fine, keep it small/)
  await r.done()
})

test('Meera takes it and asks a question; Asha answers', async (t) => {
  if (skip) return t.skip(skip)
  let r = await b.render(b.React.createElement(b.src.InboxPage, { api: apiAs(MEERA) }), '/tickets?view=teams&ticket=' + ticketId)
  await b.until(() => q(r, '[data-xeplr-action="take"]'), 'Take it')
  assert.ok(q(r, '[data-xeplr-view="teams"]'), 'the team views show for staff')
  await b.click(q(r, '[data-xeplr-action="take"]'))
  await b.until(() => /Taken/.test(q(r, '.xeplr-tickets-ticket-head').textContent), 'it to be taken')
  assert.equal(q(r, '[data-xeplr-action="take"]'), null, 'taken by her: no Take it')

  // A note: the team's only.
  await b.click(button(r, 'Note for the team'))
  await b.type(q(r, '#xeplr-tickets-reply'), 'Check the disk on db2')
  await b.click(q(r, '[data-xeplr-action="send"]'))
  await b.until(() => /Check the disk/.test(q(r, '#xeplr-tickets-messages').textContent), 'the note')

  await b.click(button(r, 'Reply'))
  await b.type(q(r, '#xeplr-tickets-reply'), 'Which server should it go on?')
  await b.click(q(r, '[data-xeplr-action="wait"]'))
  await b.until(() => /Waiting on them/.test(q(r, '.xeplr-tickets-ticket-head').textContent), 'it to wait')
  assert.equal(q(r, '#xeplr-tickets-reply').value, '', 'the box is empty again')
  await r.done()

  r = await b.render(b.React.createElement(b.src.InboxPage, { api: apiAs(ASHA) }), '/tickets?ticket=' + ticketId)
  await b.until(() => q(r, '#xeplr-tickets-messages'), 'her ticket')
  assert.doesNotMatch(q(r, '#xeplr-tickets-messages').textContent, /Check the disk/, 'notes never reach her')
  assert.match(r.el.textContent, /Waiting for asha to answer/)
  assert.equal(q(r, '[data-xeplr-action="close"]'), null, 'she cannot close it')
  await b.type(q(r, '#xeplr-tickets-reply'), 'db2, please')
  await b.click(q(r, '[data-xeplr-action="send"]'))
  await b.until(() => /Taken/.test(q(r, '.xeplr-tickets-ticket-head').textContent), 'her answer to end the wait')
  await r.done()
})

test('Meera gives it to Mira, who closes it', async (t) => {
  if (skip) return t.skip(skip)
  let r = await b.render(b.React.createElement(b.src.InboxPage, { api: apiAs(MEERA) }), '/tickets?view=teams&ticket=' + ticketId)
  await b.until(() => q(r, '[data-xeplr-action="give"]'), 'Give to…')
  await b.click(q(r, '[data-xeplr-action="give"]'))
  await b.until(() => q(r, '[data-xeplr-give="user:u_mira"]'), 'the people')
  assert.ok(q(r, '[data-xeplr-give="role:DBA"]'), 'teams are offered too')
  // The people box asks the app who matches.
  await b.type(q(r, '#xeplr-tickets-give input[type="search"]'), 'zz')
  await b.until(() => !q(r, '[data-xeplr-give="user:u_mira"]'), 'nobody for zz')
  await b.type(q(r, '#xeplr-tickets-give input[type="search"]'), 'mi')
  await b.click(await b.until(() => q(r, '[data-xeplr-give="user:u_mira"]'), 'Mira for mi'))
  await b.click(button(r, 'Give'))
  assert.ok(q(r, '#xeplr-tickets-give'), 'no reason, not given')
  await b.type(q(r, '#xeplr-tickets-give textarea'), 'I am on leave')
  await b.click(button(r, 'Give'))
  await b.until(() => !q(r, '#xeplr-tickets-give'), 'it to be given')
  assert.match(q(r, '#xeplr-tickets-messages').textContent, /gave it to Mira — I am on leave/)
  await r.done()

  r = await b.render(b.React.createElement(b.src.InboxPage, { api: apiAs(MIRA) }), '/tickets?view=me')
  await b.click(await b.until(() => q(r, '[data-xeplr-ticket="' + ticketId + '"]'), 'it in Given to me'))
  await b.until(() => q(r, '[data-xeplr-action="close"]'), 'Close')
  await b.click(q(r, '[data-xeplr-action="close"]'))
  await b.type(q(r, '#xeplr-tickets-ask textarea'), 'Made on db2')
  await b.click(inAsk(r))
  await b.until(() => /Closed/.test(q(r, '.xeplr-tickets-ticket-head').textContent), 'it to close')
  assert.equal(r.el.querySelectorAll('.xeplr-tickets-actions [data-xeplr-action]').length, 0, 'nothing left to do')
  // The list reloaded behind it: closed tickets leave the open list.
  await b.until(() => !q(r, '[data-xeplr-ticket="' + ticketId + '"]'), 'the list to drop it')
  await b.click(button(r, 'Closed'))
  await b.until(() => q(r, '[data-xeplr-ticket="' + ticketId + '"]'), 'it under Closed')
  await r.done()
})

test('a refusal is said on the screen, and the screens route as one', async (t) => {
  if (skip) return t.skip(skip)
  // Someone else's ticket: not found, said.
  let r = await b.render(b.React.createElement(b.src.InboxPage, { api: apiAs(as('u_zed', ['Viewer'])) }), '/tickets?ticket=' + ticketId)
  await b.until(() => q(r, '.xeplr-tickets-main .xeplr-tickets-error'), 'the refusal')
  assert.match(q(r, '.xeplr-tickets-main .xeplr-tickets-error').textContent, /No ticket/)
  await r.done()

  // Raising one with nobody to approve it but yourself: refused, and said.
  r = await b.render(b.React.createElement(b.src.RaisePage, { api: apiAs(as('u_sam', ['Support'])) }), '/tickets/new?kind=support')
  await b.until(() => q(r, 'input[name="title"]'), 'the support form')
  assert.ok(button(r, 'Change'), 'two kinds: she can change it')
  await b.type(q(r, 'input[name="title"]'), 'Refund for order 42')
  await b.type(q(r, 'input[name="customerEmail"]'), 'buyer@example.com')
  await b.type(q(r, 'textarea[name="whatHappened"]'), 'Charged twice')
  await b.click(button(r, 'Save'))
  await b.until(() => q(r, '.xeplr-tickets-raise > .xeplr-tickets-error'), 'the refusal')
  await b.click(button(r, 'Change'))
  await b.until(() => q(r, '[data-xeplr-kind]'), 'the kinds again')
  await r.done()

  // The search box: by title, after a pause.
  r = await b.render(b.React.createElement(b.src.InboxPage, { api: apiAs(ASHA) }), '/tickets?status=any')
  await b.until(() => q(r, '[data-xeplr-ticket="' + ticketId + '"]'), 'her tickets')
  await b.type(q(r, '#xeplr-tickets-search'), 'no such thing')
  // (While it reloads the list is not drawn: wait for it to come back empty.)
  await b.until(() => q(r, '#xeplr-tickets-list') && /Nothing here/.test(q(r, '#xeplr-tickets-list').textContent), 'the search to narrow it')
  await b.type(q(r, '#xeplr-tickets-search'), 'Pune')
  await b.until(() => q(r, '[data-xeplr-ticket="' + ticketId + '"]'), 'the search to find it')
  await r.done()

  // TicketsPages: the inbox at the route, Raise a ticket at /new.
  const { Routes, Route } = await import('react-router-dom')
  r = await b.render(b.React.createElement(Routes, null,
    b.React.createElement(Route, { path: '/tickets/*', element: b.React.createElement(b.src.TicketsPages, { api: apiAs(ASHA) }) })), '/tickets')
  await b.click(await b.until(() => q(r, '#xeplr-tickets-raise'), 'the Raise button'))
  await b.until(() => q(r, '[data-xeplr-kind]'), 'the raise page')
  await b.click(button(r, 'Back to tickets'))
  await b.until(() => q(r, '#xeplr-tickets-views'), 'the inbox again')
  await r.done()
})

test('leaving the inbox stops its list in Postgres', async (t) => {
  if (skip) return t.skip(skip)
  // Hold the table, so the list waits in Postgres where we can see it.
  const trx = await srv.knex.transaction()
  await trx.raw('LOCK TABLE "tickets" IN ACCESS EXCLUSIVE MODE')
  const listing = () => srv.knex.raw("SELECT pid FROM pg_stat_activity WHERE datname = current_database() AND query ILIKE '%from \"tickets\"%' AND query NOT ILIKE '%pg_stat_activity%' AND state = 'active'").then((r) => r.rows.length)
  try {
    const r = await b.render(b.React.createElement(b.src.InboxPage, { api: apiAs(ASHA) }), '/tickets?q=pune')
    const waitFor = async (want, what) => {
      const end = Date.now() + 5000
      while ((await listing() > 0) !== want) {
        if (Date.now() > end) throw new Error(what)
        await new Promise((res) => setTimeout(res, 25))
      }
    }
    await waitFor(true, 'the list never reached Postgres')
    await r.done()   // the person leaves
    await waitFor(false, 'the list kept running in Postgres after they left').catch(async (e) => {
      const rows = (await srv.knex.raw("SELECT pid, state, wait_event_type, now() - query_start AS age, left(query, 160) AS q FROM pg_stat_activity WHERE datname = current_database() AND pid <> pg_backend_pid()")).rows
      throw new Error(e.message + ' ' + JSON.stringify(rows))
    })
  } finally {
    await trx.rollback()
  }
})
