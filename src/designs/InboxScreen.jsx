// DESIGN — the inbox: the views, the status, the search, the list; the open
// ticket beside it (drawn by `renderTicket`, so its own design check runs on
// it). Presentation only: everything comes from useInbox as `b`.
import { toneOf, dueOf, ago, STATUSES } from '../ticketsFormat.js'

/**
 * @param {{ b: object, renderTicket: (id) => JSX.Element, onRaise?: () => void, title?: string, now?: number }} props
 */
export function InboxScreen({ b, renderTicket, onRaise, title, now }) {
  return (
    <div className={'xeplr-tickets xeplr-tickets-inbox' + (b.openId ? ' xeplr-tickets-inbox--open' : '')}>
      <section className="xeplr-tickets-side">
        <header className="xeplr-tickets-head">
          <h1>{title || 'Tickets'}</h1>
          {onRaise && <button type="button" id="xeplr-tickets-raise" className="xeplr-tickets-btn xeplr-tickets-btn--main" onClick={onRaise}>Raise a ticket</button>}
        </header>

        <nav id="xeplr-tickets-views" className="xeplr-tickets-views" aria-label="Views">
          {b.views.map((v) => (
            <button key={v.key} type="button" data-xeplr-view={v.key}
              className={'xeplr-tickets-view' + (v.key === b.view ? ' xeplr-tickets-view--on' : '')}
              aria-pressed={v.key === b.view} onClick={() => b.setView(v.key)}>
              {v.label}{v.count ? <span className="xeplr-tickets-count">{v.count}</span> : null}
            </button>
          ))}
        </nav>

        <div className="xeplr-tickets-filters">
          <input id="xeplr-tickets-search" type="search" placeholder="Search by title or number" value={b.q} onChange={(e) => b.setQ(e.target.value)} />
          <div className="xeplr-tickets-status" role="group" aria-label="Status">
            {STATUSES.map((s) => (
              <button key={s.key} type="button" aria-pressed={s.key === b.status}
                className={'xeplr-tickets-chip' + (s.key === b.status ? ' xeplr-tickets-chip--on' : '')}
                onClick={() => b.setStatus(s.key)}>{s.label}</button>
            ))}
          </div>
        </div>

        {b.error && <div className="xeplr-tickets-error" role="alert">{b.error}</div>}
        {b.loading && !b.tickets.length && !b.error && <div className="xeplr-tickets-quiet">Loading…</div>}

        {!b.loading && !b.error && (
          <ul id="xeplr-tickets-list" className="xeplr-tickets-list">
            {b.tickets.length === 0 && <li className="xeplr-tickets-quiet">Nothing here.</li>}
            {b.tickets.map((t) => {
              const due = dueOf(t, now)
              return (
                <li key={t.id}>
                  <button type="button" data-xeplr-ticket={t.id}
                    className={'xeplr-tickets-row' + (t.id === b.openId ? ' xeplr-tickets-row--on' : '')}
                    onClick={() => b.open(t.id)}>
                    <span className="xeplr-tickets-row-top">
                      <span className="xeplr-tickets-number">{t.number}</span>
                      <span className={'xeplr-tickets-state xeplr-tickets-state--' + toneOf(t.status)}>{t.statusWords}</span>
                    </span>
                    <span className="xeplr-tickets-row-title">{t.title}</span>
                    <span className="xeplr-tickets-row-meta">
                      {t.kindLabel} · {t.assignee ? t.assignee.name : t.team} · {ago(t.lastMessageAt || t.raisedAt, now)}
                      {due && <span className={due.late ? 'xeplr-tickets-late' : ''}> · {due.text}</span>}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="xeplr-tickets-main">
        {b.openId
          ? renderTicket(b.openId)
          : <div className="xeplr-tickets-quiet xeplr-tickets-empty">Pick a ticket to read it.</div>}
      </section>
    </div>
  )
}
