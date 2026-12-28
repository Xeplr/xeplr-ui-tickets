// THE TICKET SCREENS, READY-MADE — controllers wired to the designs, each
// behind its design check (@xeplr/ui-utils' useDesignCheck, rules in
// validateDesign.js). They are pages of a xeplr app: its @xeplr/ui-account
// signs people in and supplies the router; what is open lives in the URL.
//
//   import { authFetch } from '@xeplr/ui-account'
//   const api = createTicketsApi({ fetch: authFetch, base: '/api/tickets' })
//   <Route path="/tickets/*" element={<TicketsPages api={api} />} />
//
// A host can pass its own design for any of them (the same controller, its
// own look), use the controllers with its own page, or the model alone.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Routes, Route, useNavigate, useLocation, useParams } from 'react-router-dom'
import { useDesignCheck } from '@xeplr/ui-utils'
import { FactoryScreen, FactoryHooks } from '@xeplr/ui-factory'
import { useRaiseTicket } from './useRaiseTicket.js'
import { useInbox } from './useInbox.js'
import { useTicket } from './useTicket.js'
import { RAISE_RULES, INBOX_RULES, TICKET_RULES } from './validateDesign.js'
import { RaiseScreen } from './designs/RaiseScreen.jsx'
import { InboxScreen } from './designs/InboxScreen.jsx'
import { TicketView } from './designs/TicketView.jsx'
import './designs/tickets.css'

/** What a design that is missing required elements shows instead of itself. */
export function Broken({ page, missing }) {
  return (
    <div className="xeplr-tickets xeplr-tickets-broken" role="alert">
      <h1>{page}: this design cannot be used</h1>
      <p>It is missing what the ticket screens need:</p>
      <ul>{missing.map((m) => <li key={m}>{m}</li>)}</ul>
    </div>
  )
}

/** The kind's Save raises the ticket instead of saving a record on its own. */
class RaiseHooks extends FactoryHooks {
  constructor(saveRef) { super(); this.saveRef = saveRef }
  save(values) { return this.saveRef.current(values) }
}

/** The kind's form: @xeplr/ui-factory's FactoryScreen, its Save raising the ticket. */
function KindForm({ r, factoryProps, onDone }) {
  const saveRef = useRef(r.save); saveRef.current = r.save
  const hooks = useMemo(() => new RaiseHooks(saveRef), [])
  return <FactoryScreen key={r.kind.key} document={r.form} {...(factoryProps || {})} hooks={hooks} onDone={onDone} />
}

/**
 * Raise a ticket: pick a kind, fill its form, Save.
 * Props: api (createTicketsApi), factoryProps? (createFactoryApi(...).screenProps: option lists,
 * uploads), onRaised?(ticket), onDone?() (Cancel / Back), design?, title?
 */
export function RaisePage({ api, factoryProps, onRaised, onDone, design, title }) {
  const r = useRaiseTicket({ api, onRaised })
  const check = useDesignCheck(RAISE_RULES, r)
  const View = design || RaiseScreen
  if (check.missing.length) return <Broken page="RaisePage" missing={check.missing} />
  return (
    <div ref={check.ref}>
      <View r={r} title={title} onDone={onDone}
        renderForm={(c) => <KindForm r={c} factoryProps={factoryProps} onDone={onDone} />} />
    </div>
  )
}

/**
 * One ticket, checked on its own. Props: api, id, kinds?, onChanged?, onClose?, design?
 */
export function TicketPanel({ api, id, kinds, onChanged, onClose, design }) {
  const t = useTicket({ api, id, kinds, onChanged })
  const check = useDesignCheck(TICKET_RULES, t)
  const View = design || TicketView
  if (check.missing.length) return <Broken page="TicketPanel" missing={check.missing} />
  return <div ref={check.ref}><View t={t} onClose={onClose} /></div>
}

/**
 * The inbox, with the open ticket beside it (?ticket=).
 * Props: api, staff? (show the team views; left out: once they have tickets there),
 * onRaise?() (the Raise button), design?, ticketDesign?, title?
 */
export function InboxPage({ api, staff, onRaise, design, ticketDesign, title }) {
  const b = useInbox({ api, staff })
  const [kinds, setKinds] = useState([])
  useEffect(() => {
    let live = true
    api.kinds().then((r) => { if (live) setKinds(r.kinds || []) }, () => {})
    return () => { live = false }
  }, [api])
  const check = useDesignCheck(INBOX_RULES, b)
  const View = design || InboxScreen
  if (check.missing.length) return <Broken page="InboxPage" missing={check.missing} />
  return (
    <div ref={check.ref}>
      <View b={b} title={title} onRaise={onRaise}
        renderTicket={(id) => (
          <TicketPanel key={id} api={api} id={id} kinds={kinds} design={ticketDesign}
            onChanged={b.reload} onClose={b.close} />
        )} />
    </div>
  )
}

/**
 * Both screens behind one route the app mounts, like jobs in BI:
 *   <Route path="/tickets/*" element={<TicketsPages api={api} />} />
 * /tickets is the inbox, /tickets/new raises one; a raised ticket opens in the inbox.
 * Props: api, factoryProps?, staff?, title?, designs? { inbox, ticket, raise }
 */
export function TicketsPages({ api, factoryProps, staff, title, designs }) {
  // Where the app mounted these: the URL less what the splat matched.
  // (Not useResolvedPath(''): inside a splat route it resolves to the whole
  // URL, so from /tickets/new "back" stayed on /tickets/new.)
  const splat = useParams()['*'] || ''
  const path = useLocation().pathname.replace(/\/+$/, '')
  const base = splat && path.endsWith('/' + splat.replace(/\/+$/, '')) ? path.slice(0, path.length - splat.replace(/\/+$/, '').length - 1) : path
  const navigate = useNavigate()
  const d = designs || {}
  return (
    <Routes>
      <Route index element={
        <InboxPage api={api} staff={staff} title={title} design={d.inbox} ticketDesign={d.ticket}
          onRaise={() => navigate(base + '/new')} />
      } />
      <Route path="new" element={
        <RaisePage api={api} factoryProps={factoryProps} design={d.raise}
          onRaised={(t) => navigate(base + '?ticket=' + encodeURIComponent(t.id))}
          onDone={() => navigate(base)} />
      } />
    </Routes>
  )
}
