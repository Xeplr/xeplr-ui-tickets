// DESIGN — Raise a ticket. Presentation only: everything comes from the
// controller (useRaiseTicket) as `r`. The kind's form itself is drawn by
// `renderForm` (pages.jsx passes @xeplr/ui-factory's FactoryScreen), so this
// design never learns how a form is made.

/**
 * @param {{ r: object, renderForm: (r) => JSX.Element, title?: string, onDone?: () => void }} props
 */
export function RaiseScreen({ r, renderForm, title, onDone }) {
  return (
    <div className="xeplr-tickets xeplr-tickets-raise">
      <header className="xeplr-tickets-head">
        <h1>{title || 'Raise a ticket'}</h1>
        {onDone && <button type="button" className="xeplr-tickets-btn" onClick={onDone}>Back to tickets</button>}
      </header>

      {r.error && <div className="xeplr-tickets-error" role="alert">{r.error}</div>}
      {r.loading && !r.error && <div className="xeplr-tickets-quiet">Loading…</div>}

      {r.raised && (
        <div className="xeplr-tickets-done" role="status">
          <strong>{r.raised.number}</strong> is raised. {r.raised.status === 'to_approve' ? 'It goes for approval first.' : 'It went to ' + r.raised.team + '.'}
        </div>
      )}

      {r.choosing && r.kinds && (
        r.kinds.length
          ? (
            <div id="xeplr-tickets-kinds" className="xeplr-tickets-kinds">
              <p className="xeplr-tickets-quiet">What do you need?</p>
              {r.kinds.map((k) => (
                <button key={k.key} type="button" data-xeplr-kind={k.key} className="xeplr-tickets-kind" onClick={() => r.pick(k.key)}>
                  <span className="xeplr-tickets-kind-label">{k.label}</span>
                  {k.blurb && <span className="xeplr-tickets-kind-blurb">{k.blurb}</span>}
                  <span className="xeplr-tickets-kind-route">
                    {k.approval ? 'Approved by ' + (k.approval.role || 'your manager') + ', then ' : 'Goes to '}{k.team}
                  </span>
                </button>
              ))}
            </div>
          )
          : <div className="xeplr-tickets-quiet">This app has no kinds of ticket yet.</div>
      )}

      {r.kind && r.form && (
        <section className="xeplr-tickets-raise-form">
          <div className="xeplr-tickets-raise-kind">
            <strong>{r.kind.label}</strong>
            {r.canGoBack && <button type="button" className="xeplr-tickets-link" onClick={r.back}>Change</button>}
          </div>
          <div id="xeplr-tickets-form">{renderForm(r)}</div>
        </section>
      )}
    </div>
  )
}
