// MODEL — the words and numbers the ticket screens show. Pure: no React, no
// requests, so every rule here is tested on its own.

/** The inbox's views, in the order the tabs show them. `staff`: only for people who work tickets. */
export const VIEWS = [
  { key: 'mine', label: 'Raised by me' },
  { key: 'approve', label: 'To approve' },
  { key: 'me', label: 'Given to me', staff: true },
  { key: 'teams', label: 'My teams', staff: true },
  { key: 'all', label: 'All', staff: true }
]

export const STATUSES = [
  { key: 'open', label: 'Open' },
  { key: 'closed', label: 'Closed' },
  { key: 'any', label: 'Any' }
]

/**
 * The views worth a tab: the requester's own always, To approve when
 * something waits (or it is open), the staff views when the person may see
 * them — a view the server counted at zero for a non-staff person is left out.
 */
export function viewsFor(counts, current, staff) {
  const c = counts || {}
  return VIEWS.filter((v) => {
    if (v.key === current || v.key === 'mine') return true
    if (v.key === 'approve') return Boolean(c.approve)
    if (v.key === 'all') return Boolean(staff) && Boolean(c.all)
    return Boolean(staff)
  }).map((v) => ({ key: v.key, label: v.label, count: c[v.key] || 0 }))
}

/** The tone a status is drawn in: one of open, waiting, done, stopped. */
export function toneOf(status) {
  if (status === 'closed') return 'done'
  if (status === 'rejected' || status === 'withdrawn') return 'stopped'
  if (status === 'waiting' || status === 'to_approve') return 'waiting'
  return 'open'
}

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

function span(ms) {
  if (ms < HOUR) return Math.max(1, Math.round(ms / MINUTE)) + ' min'
  if (ms < DAY) return Math.round(ms / HOUR) + ' h'
  const d = Math.round(ms / DAY)
  return d + (d === 1 ? ' day' : ' days')
}

/** "5 min ago", "3 h ago", "2 days ago"; '' with no time. */
export function ago(at, now) {
  if (!at) return ''
  const ms = (now || Date.now()) - new Date(at).getTime()
  if (ms < MINUTE) return 'just now'
  return span(ms) + ' ago'
}

/**
 * When it is due, said plainly: { text, late }. Null when it has no due time
 * or is over (a closed ticket is not late).
 */
export function dueOf(ticket, now) {
  if (!ticket || !ticket.dueAt || ticket.closedAt) return null
  const ms = new Date(ticket.dueAt).getTime() - (now || Date.now())
  if (ms < 0) return { text: 'Late by ' + span(-ms), late: true }
  return { text: 'Due in ' + span(ms), late: false }
}

const EVENT_WORDS = {
  raised: 'raised it',
  approved: 'approved it',
  rejected: 'did not approve it',
  taken: 'took it',
  given: 'gave it to',
  closed: 'closed it',
  withdrawn: 'withdrew it'
}

/** One line for an event message: "Asha raised it", "Ravi gave it to DBA — on leave". */
export function eventText(message) {
  const who = (message.by && message.by.name) || 'Someone'
  const words = EVENT_WORDS[message.event] || message.event || 'changed it'
  if (message.event === 'given') return who + ' ' + words + ' ' + (message.body || 'someone else')
  return who + ' ' + words + (message.body ? ': ' + message.body : '')
}

/** Who the ticket waits for now, said in a line; '' when nobody (it is over). */
export function waitingText(ticket) {
  if (!ticket) return ''
  if (ticket.status === 'waiting') return 'Waiting for ' + ((ticket.requester && ticket.requester.name) || 'the requester') + ' to answer'
  const w = (ticket.waitingFor || [])[0]
  if (!w) return ''
  const who = w.name || w.takenBy && ticket.assignee && ticket.assignee.name || w.role || 'someone'
  return (w.kind === 'approval' ? 'Waiting for approval from ' : 'With ') + who
}

/**
 * The steps every ticket walks: Raised → Approve (when the kind asks) →
 * Team → Closed. Each { key, label, state: done|now|next|stopped }.
 */
export function stepsOf(ticket, kind) {
  const approves = Boolean((kind && kind.approval) || (ticket && ticket.status === 'to_approve') || (ticket && ticket.status === 'rejected'))
  const team = (ticket && ticket.team) || (kind && kind.team) || 'Team'
  const steps = [{ key: 'raised', label: 'Raised' }]
  if (approves) steps.push({ key: 'approve', label: 'Approve' })
  steps.push({ key: 'handle', label: team })
  steps.push({ key: 'closed', label: 'Closed' })
  const status = ticket ? ticket.status : 'raised'
  const at = { raised: 0, to_approve: 1, rejected: 1, withdrawn: -1 }
  let now
  if (status === 'closed') now = steps.length
  else if (status in at) now = at[status]
  else now = steps.findIndex((s) => s.key === 'handle')
  return steps.map((s, i) => {
    let state = i < now ? 'done' : i === now ? 'now' : 'next'
    if (status === 'rejected' && i === now) state = 'stopped'
    if (status === 'withdrawn') state = i === 0 ? 'done' : 'stopped'
    if (status === 'closed') state = 'done'
    return Object.assign({}, s, { state })
  })
}

/** What the inbox keeps in the URL, read from its search params. */
export function inboxStateOf(params) {
  const get = (k) => (params && typeof params.get === 'function' ? params.get(k) : null) || ''
  const view = VIEWS.some((v) => v.key === get('view')) ? get('view') : 'mine'
  const status = STATUSES.some((s) => s.key === get('status')) ? get('status') : 'open'
  return { view, status, q: get('q'), kind: get('kind'), ticket: get('ticket') }
}

/** The search params for an inbox state: defaults left out, so a plain URL is the plain inbox. */
export function inboxParamsOf(state) {
  const out = {}
  if (state.view && state.view !== 'mine') out.view = state.view
  if (state.status && state.status !== 'open') out.status = state.status
  if (state.q) out.q = state.q
  if (state.kind) out.kind = state.kind
  if (state.ticket) out.ticket = state.ticket
  return out
}

/** A refusal said as one line, with the form's own field messages when it has them. */
export function errorText(err) {
  if (!err) return ''
  const body = err.body || {}
  const fields = Array.isArray(body.fields) ? body.fields : []
  const said = fields.map((f) => f && (f.message || f.field)).filter(Boolean)
  return (err.message || 'Something went wrong') + (said.length ? ' — ' + said.join('; ') : '')
}
