// The words and numbers the screens show: views, due times, events, steps,
// what the URL keeps. Pure functions, no DOM.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  viewsFor, toneOf, ago, dueOf, eventText, waitingText, stepsOf, inboxStateOf, inboxParamsOf, errorText
} from '../src/ticketsFormat.js'

const NOW = Date.parse('2026-12-28T12:00:00Z')
const H = 3600 * 1000

test('views: the requester sees their own and To approve when something waits; staff see the team views', () => {
  assert.deepEqual(viewsFor({ mine: 2 }, 'mine', false).map((v) => v.key), ['mine'])
  assert.deepEqual(viewsFor({ mine: 2, approve: 1 }, 'mine', false).map((v) => v.key), ['mine', 'approve'])
  assert.deepEqual(viewsFor({ mine: 0, me: 1, teams: 3 }, 'mine', true).map((v) => v.key), ['mine', 'me', 'teams'])
  assert.deepEqual(viewsFor({ all: 9 }, 'mine', true).map((v) => v.key), ['mine', 'me', 'teams', 'all'])
  // The open view always keeps its tab, even at zero.
  assert.ok(viewsFor({}, 'approve', false).some((v) => v.key === 'approve'))
  assert.equal(viewsFor({ teams: 3 }, 'mine', true).find((v) => v.key === 'teams').count, 3)
})

test('tones', () => {
  assert.equal(toneOf('closed'), 'done')
  assert.equal(toneOf('rejected'), 'stopped')
  assert.equal(toneOf('withdrawn'), 'stopped')
  assert.equal(toneOf('waiting'), 'waiting')
  assert.equal(toneOf('to_approve'), 'waiting')
  assert.equal(toneOf('taken'), 'open')
})

test('ago and due', () => {
  assert.equal(ago(null, NOW), '')
  assert.equal(ago(NOW - 10 * 1000, NOW), 'just now')
  assert.equal(ago(NOW - 5 * 60 * 1000, NOW), '5 min ago')
  assert.equal(ago(NOW - 3 * H, NOW), '3 h ago')
  assert.equal(ago(NOW - 24 * H, NOW), '1 day ago')
  assert.equal(ago(NOW - 72 * H, NOW), '3 days ago')
  assert.equal(dueOf({}, NOW), null)
  assert.equal(dueOf({ dueAt: NOW - H, closedAt: NOW }, NOW), null, 'a closed ticket is not late')
  assert.deepEqual(dueOf({ dueAt: new Date(NOW + 48 * H).toISOString() }, NOW), { text: 'Due in 2 days', late: false })
  assert.deepEqual(dueOf({ dueAt: new Date(NOW - 2 * H).toISOString() }, NOW), { text: 'Late by 2 h', late: true })
})

test('event lines', () => {
  assert.equal(eventText({ event: 'raised', by: { name: 'Asha' } }), 'Asha raised it')
  assert.equal(eventText({ event: 'rejected', by: { name: 'Ravi' }, body: 'Use the shared one' }), 'Ravi did not approve it: Use the shared one')
  assert.equal(eventText({ event: 'given', by: { name: 'Meera' }, body: 'Mira — on leave' }), 'Meera gave it to Mira — on leave')
  assert.equal(eventText({ event: 'given', by: {} }), 'Someone gave it to someone else')
  assert.equal(eventText({ event: 'odd', by: { name: 'X' } }), 'X odd')
})

test('who it waits for', () => {
  assert.equal(waitingText(null), '')
  assert.equal(waitingText({ status: 'waiting', requester: { name: 'Asha' } }), 'Waiting for Asha to answer')
  assert.equal(waitingText({ status: 'to_approve', waitingFor: [{ kind: 'approval', role: 'IT Head' }] }), 'Waiting for approval from IT Head')
  assert.equal(waitingText({ status: 'open', waitingFor: [{ kind: 'screen', role: 'DBA' }] }), 'With DBA')
  assert.equal(waitingText({ status: 'taken', waitingFor: [{ kind: 'screen', role: 'DBA', takenBy: 'u_m' }], assignee: { name: 'Meera' } }), 'With Meera')
  assert.equal(waitingText({ status: 'closed', waitingFor: [] }), '')
})

test('steps follow the status', () => {
  const kind = { approval: { role: 'IT Head' }, team: 'DBA' }
  const states = (status) => stepsOf({ status, team: 'DBA' }, kind).map((s) => s.label + ':' + s.state).join(' ')
  assert.equal(states('to_approve'), 'Raised:done Approve:now DBA:next Closed:next')
  assert.equal(states('open'), 'Raised:done Approve:done DBA:now Closed:next')
  assert.equal(states('waiting'), 'Raised:done Approve:done DBA:now Closed:next')
  assert.equal(states('closed'), 'Raised:done Approve:done DBA:done Closed:done')
  assert.equal(states('rejected'), 'Raised:done Approve:stopped DBA:next Closed:next')
  assert.equal(states('withdrawn'), 'Raised:done Approve:stopped DBA:stopped Closed:stopped')
  // No approval: three steps.
  assert.equal(stepsOf({ status: 'open', team: 'Support' }, { team: 'Support' }).map((s) => s.label).join(' '), 'Raised Support Closed')
})

test('the URL keeps the inbox, defaults left out', () => {
  const p = new URLSearchParams('view=teams&status=closed&q=pune&ticket=t1&kind=db_request')
  const s = inboxStateOf(p)
  assert.deepEqual(s, { view: 'teams', status: 'closed', q: 'pune', kind: 'db_request', ticket: 't1' })
  assert.deepEqual(inboxParamsOf(s), { view: 'teams', status: 'closed', q: 'pune', kind: 'db_request', ticket: 't1' })
  assert.deepEqual(inboxStateOf(new URLSearchParams('view=nonsense&status=odd')), { view: 'mine', status: 'open', q: '', kind: '', ticket: '' })
  assert.deepEqual(inboxParamsOf({ view: 'mine', status: 'open', q: '' }), {})
})

test('a refusal in one line, with the form\'s field messages', () => {
  assert.equal(errorText(null), '')
  assert.equal(errorText(new Error('Nope')), 'Nope')
  const e = Object.assign(new Error('Check the form'), { body: { fields: [{ field: 'title', message: 'A title is needed.' }, { field: 'databaseName' }] } })
  assert.equal(errorText(e), 'Check the form — A title is needed.; databaseName')
  assert.equal(errorText({}), 'Something went wrong')
})
