// WHAT A DESIGN MUST HAVE — or it does not load. The check is @xeplr/ui-utils'
// useDesignCheck (pages.jsx): after each render, one missing element replaces
// the page with an error naming it, so a custom design that dropped the reply
// box or the Close button fails at once, where its author sees it.
//
// A rule with `when(controller)` is checked only while that holds: the Close
// button is required while the person may close, not before.

// Raise a ticket: the kinds to pick from, then the kind's form.
export const RAISE_RULES = [
  { selector: '#xeplr-tickets-kinds [data-xeplr-kind]', label: 'A button per kind (data-xeplr-kind="<key>") inside id="xeplr-tickets-kinds"', when: (c) => c.choosing && Boolean(c.kinds && c.kinds.length) },
  { selector: '#xeplr-tickets-form', label: 'The kind\'s form (id="xeplr-tickets-form")', when: (c) => Boolean(c.kind && c.form) }
]

// The inbox: its views, its search, its list.
export const INBOX_RULES = [
  { selector: '#xeplr-tickets-views [data-xeplr-view]', label: 'A tab per view (data-xeplr-view="<key>") inside id="xeplr-tickets-views"' },
  { selector: '#xeplr-tickets-search', label: 'The search box (id="xeplr-tickets-search")' },
  { selector: '#xeplr-tickets-list', label: 'The list of tickets (id="xeplr-tickets-list")', when: (c) => !c.loading && !c.error }
]

// One ticket: the conversation, the reply box, and a button for each thing the person may do.
const button = (action, label, may) => ({
  selector: '[data-xeplr-action="' + action + '"]',
  label: 'A "' + label + '" button (data-xeplr-action="' + action + '")',
  when: (t) => Boolean(t.ticket && t.may && t.may[may])
})

export const TICKET_RULES = [
  { selector: '#xeplr-tickets-messages', label: 'The conversation (id="xeplr-tickets-messages")', when: (t) => Boolean(t.ticket) },
  { selector: '#xeplr-tickets-reply', label: 'The reply box (id="xeplr-tickets-reply", a textarea)', when: (t) => Boolean(t.ticket && t.may && (t.may.reply || t.may.note)) },
  button('send', 'Send', 'reply'),
  Object.assign(button('wait', 'Send and wait', 'wait'), { when: (t) => Boolean(t.ticket && t.may && t.may.wait && t.mode !== 'note') }),
  button('approve', 'Approve', 'approve'),
  button('reject', 'Reject', 'approve'),
  button('take', 'Take it', 'take'),
  button('give', 'Give to…', 'give'),
  button('close', 'Close', 'close'),
  button('withdraw', 'Withdraw', 'withdraw'),
  { selector: '#xeplr-tickets-ask textarea', label: 'The reason box (a textarea inside id="xeplr-tickets-ask") while a reason is asked', when: (t) => Boolean(t.asking) },
  { selector: '#xeplr-tickets-give [data-xeplr-give]', label: 'A choice per person or team (data-xeplr-give) inside id="xeplr-tickets-give" while giving', when: (t) => Boolean(t.giving && ((t.giving.people || []).length || (t.giving.teams || []).length)) }
]
