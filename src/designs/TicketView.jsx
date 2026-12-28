// DESIGN — one ticket: its steps, its details, the conversation, the reply
// box and the buttons the server says this person may press. Presentation
// only: everything comes from useTicket as `t`.
import { toneOf, dueOf, ago, eventText } from '../ticketsFormat.js'

const ASK = {
  approve: { title: 'Approve', hint: 'A comment, if you want (optional)', go: 'Approve' },
  reject: { title: 'Not approve', hint: 'Why not? They will read this.', go: 'Reject' },
  withdraw: { title: 'Withdraw this ticket', hint: 'Why? The team will read this.', go: 'Withdraw' },
  close: { title: 'Close this ticket', hint: 'What was done (optional): they are emailed this.', go: 'Close' }
}

function Message({ m, now }) {
  if (m.kind === 'event') {
    return <li className="xeplr-tickets-msg xeplr-tickets-msg--event">{eventText(m)} <time>{ago(m.at, now)}</time></li>
  }
  return (
    <li className={'xeplr-tickets-msg xeplr-tickets-msg--' + m.kind}>
      <div className="xeplr-tickets-msg-head">
        <strong>{(m.by && m.by.name) || 'Someone'}</strong>
        {m.kind === 'note' && <span className="xeplr-tickets-tag">Note · team only</span>}
        <time>{ago(m.at, now)}</time>
      </div>
      <div className="xeplr-tickets-msg-body">{m.body}</div>
    </li>
  )
}

/** @param {{ t: object, onClose?: () => void, now?: number }} props */
export function TicketView({ t, onClose, now }) {
  if (t.error && !t.ticket) return <div className="xeplr-tickets-error" role="alert">{t.error}</div>
  if (!t.ticket) return <div className="xeplr-tickets-quiet">Loading…</div>
  const k = t.ticket
  const may = t.may
  const due = dueOf(k, now)
  const busy = Boolean(t.busy)
  const ask = t.asking && ASK[t.asking.action]

  return (
    <article className="xeplr-tickets-ticket">
      <header className="xeplr-tickets-ticket-head">
        <div>
          <span className="xeplr-tickets-number">{k.number}</span>
          <span className={'xeplr-tickets-state xeplr-tickets-state--' + toneOf(k.status)}>{k.statusWords}</span>
          {due && <span className={'xeplr-tickets-due' + (due.late ? ' xeplr-tickets-late' : '')}>{due.text}</span>}
        </div>
        <h2>{k.title}</h2>
        <div className="xeplr-tickets-quiet">
          {k.kindLabel} · raised by {k.requester.name || k.requester.email} {ago(k.raisedAt, now)}
          {t.waiting && <> · <strong>{t.waiting}</strong></>}
        </div>
        {onClose && <button type="button" className="xeplr-tickets-x" aria-label="Close the ticket panel" onClick={onClose}>×</button>}
      </header>

      <ol className="xeplr-tickets-steps">
        {t.steps.map((s) => <li key={s.key} className={'xeplr-tickets-step xeplr-tickets-step--' + s.state}>{s.label}</li>)}
      </ol>

      <div className="xeplr-tickets-actions">
        {may.approve && <>
          <button type="button" data-xeplr-action="approve" className="xeplr-tickets-btn xeplr-tickets-btn--main" disabled={busy} onClick={() => t.ask('approve')}>Approve</button>
          <button type="button" data-xeplr-action="reject" className="xeplr-tickets-btn" disabled={busy} onClick={() => t.ask('reject')}>Reject</button>
        </>}
        {may.take && <button type="button" data-xeplr-action="take" className="xeplr-tickets-btn xeplr-tickets-btn--main" disabled={busy} onClick={t.take}>Take it</button>}
        {may.give && <button type="button" data-xeplr-action="give" className="xeplr-tickets-btn" disabled={busy} onClick={t.startGive}>Give to…</button>}
        {may.close && <button type="button" data-xeplr-action="close" className="xeplr-tickets-btn" disabled={busy} onClick={() => t.ask('close')}>Close</button>}
        {may.withdraw && <button type="button" data-xeplr-action="withdraw" className="xeplr-tickets-btn xeplr-tickets-btn--quiet" disabled={busy} onClick={() => t.ask('withdraw')}>Withdraw</button>}
      </div>

      {ask && (
        <div id="xeplr-tickets-ask" className="xeplr-tickets-panel" role="dialog" aria-label={ask.title}>
          <strong>{ask.title}</strong>
          <textarea rows={3} placeholder={ask.hint} value={t.asking.text} onChange={(e) => t.setAskText(e.target.value)} autoFocus />
          <div className="xeplr-tickets-actions">
            <button type="button" className="xeplr-tickets-btn xeplr-tickets-btn--main" disabled={busy} onClick={t.confirm}>{t.busy ? 'Working…' : ask.go}</button>
            <button type="button" className="xeplr-tickets-btn" onClick={t.cancelAsk}>Cancel</button>
          </div>
        </div>
      )}

      {t.giving && (
        <div id="xeplr-tickets-give" className="xeplr-tickets-panel" role="dialog" aria-label="Give to">
          <strong>Give to…</strong>
          <input type="search" placeholder="Find a person" value={t.giving.q} onChange={(e) => t.searchPeople(e.target.value)} />
          <div className="xeplr-tickets-give-list">
            {t.giving.teams.map((r) => (
              <button key={'r:' + r} type="button" data-xeplr-give={'role:' + r} aria-pressed={Boolean(t.giving.to && t.giving.to.role === r)}
                className={'xeplr-tickets-chip' + (t.giving.to && t.giving.to.role === r ? ' xeplr-tickets-chip--on' : '')}
                onClick={() => t.setGiveTo({ role: r })}>Team: {r}</button>
            ))}
            {t.giving.people.map((p) => (
              <button key={'u:' + p.id} type="button" data-xeplr-give={'user:' + p.id} aria-pressed={Boolean(t.giving.to && t.giving.to.id === p.id)}
                className={'xeplr-tickets-chip' + (t.giving.to && t.giving.to.id === p.id ? ' xeplr-tickets-chip--on' : '')}
                onClick={() => t.setGiveTo(p)}>{p.name}</button>
            ))}
          </div>
          <textarea rows={2} placeholder="Why? (needed)" value={t.giving.reason} onChange={(e) => t.setGiveReason(e.target.value)} />
          <div className="xeplr-tickets-actions">
            <button type="button" className="xeplr-tickets-btn xeplr-tickets-btn--main" disabled={busy || !t.giving.to || !t.giving.reason.trim()} onClick={t.give}>Give</button>
            <button type="button" className="xeplr-tickets-btn" onClick={t.cancelGive}>Cancel</button>
          </div>
        </div>
      )}

      {t.error && <div className="xeplr-tickets-error" role="alert">{t.error}</div>}

      {k.details.length > 0 && (
        <dl className="xeplr-tickets-details">
          {k.details.map((d) => <div key={d.name}><dt>{d.label}</dt><dd>{String(d.value)}</dd></div>)}
        </dl>
      )}

      <ul id="xeplr-tickets-messages" className="xeplr-tickets-messages">
        {k.messages.map((m) => <Message key={m.id} m={m} now={now} />)}
      </ul>

      {(may.reply || may.note) && (
        <div className={'xeplr-tickets-compose' + (t.mode === 'note' ? ' xeplr-tickets-compose--note' : '')}>
          {may.note && (
            <div className="xeplr-tickets-status" role="group" aria-label="Write">
              <button type="button" aria-pressed={t.mode === 'reply'} className={'xeplr-tickets-chip' + (t.mode === 'reply' ? ' xeplr-tickets-chip--on' : '')} onClick={() => t.setMode('reply')}>Reply</button>
              <button type="button" aria-pressed={t.mode === 'note'} className={'xeplr-tickets-chip' + (t.mode === 'note' ? ' xeplr-tickets-chip--on' : '')} onClick={() => t.setMode('note')}>Note for the team</button>
            </div>
          )}
          <textarea id="xeplr-tickets-reply" rows={3} value={t.reply} onChange={(e) => t.setReply(e.target.value)}
            placeholder={t.mode === 'note' ? 'Only the team sees notes' : 'Write a reply: ' + (may.note ? 'they are emailed it' : 'the team is emailed it')} />
          <div className="xeplr-tickets-actions">
            <button type="button" data-xeplr-action="send" className="xeplr-tickets-btn xeplr-tickets-btn--main" disabled={busy || !t.reply.trim()} onClick={() => t.send(false)}>
              {t.mode === 'note' ? 'Add note' : 'Send'}
            </button>
            {may.wait && t.mode === 'reply' && (
              <button type="button" data-xeplr-action="wait" className="xeplr-tickets-btn" disabled={busy || !t.reply.trim()} onClick={() => t.send(true)}>Send and wait for their answer</button>
            )}
          </div>
        </div>
      )}
    </article>
  )
}
