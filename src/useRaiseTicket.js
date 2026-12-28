// CONTROLLER — raising a ticket: the kinds, the one picked (kept in the URL
// as ?kind=, so a refresh lands on the same form), its form, and the Save
// that raises it. No JSX.
import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { errorText } from './ticketsFormat.js'

/**
 * @param {{ api, onRaised?: (ticket) => void }} opts
 * @returns {{ kinds, kind, form, loading, error, pick, back, save, raised }}
 */
export function useRaiseTicket({ api, onRaised }) {
  const [params, setParams] = useSearchParams()
  const picked = params.get('kind') || ''
  const [kinds, setKinds] = useState(null)
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [raised, setRaised] = useState(null)

  useEffect(() => {
    let live = true
    api.kinds().then((r) => { if (live) setKinds(r.kinds || []) }, (e) => { if (live) setError(errorText(e)) })
    return () => { live = false }
  }, [api])

  // One kind only: nothing to pick.
  const only = kinds && kinds.length === 1 ? kinds[0].key : ''
  const key = picked || only
  const kind = (kinds || []).find((k) => k.key === key) || null

  useEffect(() => {
    if (!key) { setForm(null); return undefined }
    let live = true
    setForm(null)
    api.form(key).then((r) => { if (live) setForm(r.document) }, (e) => { if (live) setError(errorText(e)) })
    return () => { live = false }
  }, [api, key])

  const pick = useCallback((k) => {
    setError(''); setRaised(null)
    setParams((p) => { const n = new URLSearchParams(p); n.set('kind', k); return n })
  }, [setParams])

  const back = useCallback(() => {
    setError('')
    setParams((p) => { const n = new URLSearchParams(p); n.delete('kind'); return n })
  }, [setParams])

  /** The form's Save: raises the ticket. Throws the refusal, so the form shows it on its fields. */
  const save = useCallback(async (values) => {
    setError('')
    try {
      const ticket = await api.raise(key, values)
      setRaised(ticket)
      if (onRaised) onRaised(ticket)
      return ticket
    } catch (e) {
      setError(errorText(e))
      throw e
    }
  }, [api, key, onRaised])

  return {
    kinds, kind, form, error, raised,
    loading: kinds === null || Boolean(key && !form && !error),
    choosing: Boolean(kinds) && !kind,
    canGoBack: Boolean(kind) && !only,
    pick, back, save
  }
}
