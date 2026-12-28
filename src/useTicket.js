// CONTROLLER — one ticket: what it says, its conversation, and what the
// person may do with it (the server's `may`: buttons follow it, nothing is
// guessed here). Every action answers with the ticket as it is now. No JSX.
import { useCallback, useEffect, useRef, useState } from 'react'
import { errorText, stepsOf, waitingText } from './ticketsFormat.js'

/**
 * @param {{ api, id: string, kinds?: Array, onChanged?: (ticket) => void }} opts
 *   kinds: the app's kinds (for the steps' approval); onChanged: after any action, e.g. reload the list
 */
export function useTicket({ api, id, kinds, onChanged }) {
  const [ticket, setTicket] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [reply, setReply] = useState('')
  const [mode, setMode] = useState('reply')   // reply | note
  const [giving, setGiving] = useState(null)  // { q, people, teams, to, reason } while "Give to…" is open
  const [asking, setAsking] = useState(null)  // { action: approve|reject|withdraw|close, text } while a reason is asked
  const changed = useRef(onChanged); changed.current = onChanged

  useEffect(() => {
    if (!id) { setTicket(null); return undefined }
    const stop = new AbortController()
    setTicket(null); setError(''); setReply(''); setGiving(null); setAsking(null)
    api.get(id, { signal: stop.signal }).then((t) => { if (!stop.signal.aborted) setTicket(t) }, (e) => { if (!stop.signal.aborted) setError(errorText(e)) })
    return () => stop.abort()
  }, [api, id])

  /** Run one action; the ticket it answers with replaces the one shown. */
  const run = useCallback(async (name, fn) => {
    setBusy(name); setError('')
    try {
      const t = await fn()
      setTicket(t)
      if (changed.current) changed.current(t)
      return true
    } catch (e) {
      setError(errorText(e))
      return false
    } finally {
      setBusy('')
    }
  }, [])

  const send = useCallback(async (wait) => {
    const body = reply.trim()
    if (!body) return
    const ok = await run(mode === 'note' ? 'note' : wait ? 'wait' : 'reply',
      () => (mode === 'note' ? api.note(id, body) : api.reply(id, body, wait)))
    if (ok) setReply('')
  }, [api, id, reply, mode, run])

  const startGive = useCallback(async () => {
    setGiving({ q: '', people: [], teams: [], to: null, reason: '' })
    try {
      const r = await api.people('')
      setGiving((g) => g && Object.assign({}, g, { people: r.people || [], teams: r.teams || [] }))
    } catch (e) { setError(errorText(e)) }
  }, [api])

  const searchPeople = useCallback(async (q) => {
    setGiving((g) => g && Object.assign({}, g, { q }))
    try {
      const r = await api.people(q)
      setGiving((g) => g && g.q === q ? Object.assign({}, g, { people: r.people || [], teams: r.teams || [] }) : g)
    } catch (e) { setError(errorText(e)) }
  }, [api])

  const give = useCallback(async () => {
    if (!giving || !giving.to || !giving.reason.trim()) return
    const to = giving.to.role ? { role: giving.to.role } : { userId: giving.to.id, name: giving.to.name, email: giving.to.email }
    if (await run('give', () => api.give(id, to, giving.reason.trim()))) setGiving(null)
  }, [api, id, giving, run])

  /** The answer to a question the screen asked (a reason, a comment). */
  const confirm = useCallback(async () => {
    if (!asking) return
    const text = (asking.text || '').trim()
    const a = asking.action
    if ((a === 'withdraw' || a === 'reject') && !text) return
    const fn = a === 'approve' ? () => api.approve(id, 'approved', text)
      : a === 'reject' ? () => api.approve(id, 'rejected', text)
        : a === 'withdraw' ? () => api.withdraw(id, text)
          : () => api.close(id, text)
    if (await run(a, fn)) setAsking(null)
  }, [api, id, asking, run])

  const kind = ticket && (kinds || []).find((k) => k.key === ticket.kind)
  const may = (ticket && ticket.may) || {}

  return {
    ticket, error, busy, may,
    steps: ticket ? stepsOf(ticket, kind) : [],
    waiting: waitingText(ticket),
    reply, setReply, mode, setMode, send,
    take: () => run('take', () => api.take(id)),
    giving, startGive, searchPeople,
    setGiveTo: (to) => setGiving((g) => g && Object.assign({}, g, { to })),
    setGiveReason: (reason) => setGiving((g) => g && Object.assign({}, g, { reason })),
    give, cancelGive: () => setGiving(null),
    asking,
    ask: (action) => setAsking({ action, text: '' }),
    setAskText: (text) => setAsking((a) => a && Object.assign({}, a, { text })),
    confirm, cancelAsk: () => setAsking(null)
  }
}
