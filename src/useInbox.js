// CONTROLLER — the inbox: which view, status, search and open ticket, all in
// the URL (?view=&status=&q=&ticket=), so a refresh or a shared link lands on
// the same screen. No JSX.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { inboxStateOf, inboxParamsOf, viewsFor, errorText } from './ticketsFormat.js'

/**
 * @param {{ api, staff?: boolean }} opts — staff: show the team views. Left
 *   out, they show once the person has tickets in them.
 */
export function useInbox({ api, staff }) {
  const [params, setParams] = useSearchParams()
  const state = inboxStateOf(params)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const [search, setSearch] = useState(state.q)
  const asked = useRef(0)

  // One list at a time: a newer one, or leaving the page, stops the one before
  // (workspace rule "No query runs that nobody needs" — the server cancels it in Postgres).
  useEffect(() => {
    const mine = ++asked.current
    const stop = new AbortController()
    setLoading(true)
    api.list({ view: state.view, status: state.status, q: state.q, kind: state.kind }, { signal: stop.signal }).then((r) => {
      if (mine !== asked.current) return
      setResult(r); setError(''); setLoading(false)
    }, (e) => {
      if (mine !== asked.current || stop.signal.aborted) return
      setError(errorText(e)); setLoading(false)
    })
    return () => stop.abort()
  }, [api, state.view, state.status, state.q, state.kind, reloadKey])

  const change = useCallback((patch) => {
    setParams((p) => inboxParamsOf(Object.assign(inboxStateOf(p), patch)))
  }, [setParams])

  // The search box sends after a pause, not on every key.
  useEffect(() => {
    if (search === state.q) return undefined
    const t = setTimeout(() => change({ q: search, ticket: '' }), 300)
    return () => clearTimeout(t)
  }, [search]) // eslint-disable-line react-hooks/exhaustive-deps

  const counts = (result && result.counts) || {}
  const isStaff = staff === undefined ? Boolean(counts.me || counts.teams) : Boolean(staff)

  return {
    view: state.view,
    status: state.status,
    kind: state.kind,
    q: search,
    openId: state.ticket,
    tickets: (result && result.tickets) || [],
    total: (result && result.total) || 0,
    views: viewsFor(counts, state.view, isStaff),
    staff: isStaff,
    loading, error,
    setView: (view) => change({ view, ticket: '' }),
    setStatus: (status) => change({ status, ticket: '' }),
    setKind: (kind) => change({ kind, ticket: '' }),
    setQ: setSearch,
    open: (id) => change({ ticket: id }),
    close: () => change({ ticket: '' }),
    reload: () => setReloadKey((k) => k + 1)
  }
}
