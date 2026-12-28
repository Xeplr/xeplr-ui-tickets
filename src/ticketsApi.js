// MODEL — every call the ticket screens make, to @xeplr/tickets' routes.
// No React: usable from a script, a test or another framework.
//
//   import { authFetch } from '@xeplr/ui-account'
//   const api = createTicketsApi({ fetch: authFetch, base: '/api/tickets' })
//
// `fetch` is the app's authFetch (or anything shaped like it): it takes a URL
// and options, and returns the PARSED body, throwing an Error with `status`,
// `code` and `body` on a refusal. A read's options carry an AbortSignal
// through to it (authFetch passes them to fetch).

function trimBase(base) {
  return String(base || '/api/tickets').replace(/\/+$/, '')
}

/** A query string from an object, skipping empty values. '' when nothing is left. */
export function query(params) {
  const parts = Object.keys(params || {})
    .filter((k) => params[k] !== undefined && params[k] !== null && params[k] !== '')
    .map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(params[k]))
  return parts.length ? '?' + parts.join('&') : ''
}

/**
 * @param {{ fetch: (url: string, opts?: object) => Promise<any>, base?: string }} opts
 */
export function createTicketsApi(opts) {
  if (!opts || typeof opts.fetch !== 'function') throw new Error('createTicketsApi: pass { fetch } — the app\'s authFetch')
  const call = opts.fetch
  const base = trimBase(opts.base)
  // `signal` (an AbortSignal) stops a read nobody waits for any more; the
  // server then cancels its query in the database.
  const get = (path, opts) => call(base + path, opts && opts.signal ? { signal: opts.signal } : undefined)
  const post = (path, body) => call(base + path, { method: 'POST', body: JSON.stringify(body || {}) })
  const one = (id) => '/' + encodeURIComponent(String(id))

  return {
    base,
    /** → { kinds: [{ key, label, prefix, description, team, approval, due }] } */
    kinds: () => get('/kinds'),
    /** → { kind, document } — the kind's published form (Title first). */
    form: (key) => get('/kinds/' + encodeURIComponent(key) + '/form'),
    /** values: the form's values, title among them → the ticket */
    raise: (kind, values) => post('/raise', { kind, values }),
    /** { view, status, kind, q, limit, offset }, { signal }? → { view, total, counts, tickets } */
    list: (params, opts) => get('/' + query(params), opts),
    /** id, { signal }? → the ticket: details, messages, waitingFor, may */
    get: (id, opts) => get(one(id), opts),
    /** wait: true asks the requester and waits for their answer */
    reply: (id, body, wait) => post(one(id) + '/reply', { body, wait: Boolean(wait) }),
    note: (id, body) => post(one(id) + '/note', { body }),
    /** decision: 'approved' | 'rejected' */
    approve: (id, decision, comment) => post(one(id) + '/approve', { decision, comment }),
    take: (id) => post(one(id) + '/take'),
    /** to: { userId, name, email } | { role } */
    give: (id, to, reason) => post(one(id) + '/give', Object.assign({}, to, { reason })),
    close: (id, body) => post(one(id) + '/close', { body }),
    withdraw: (id, reason) => post(one(id) + '/withdraw', { reason }),
    /** → { people: [{ id, name, email }], teams: [role] } — who "Give to…" offers */
    people: (q) => get('/people' + query({ q }))
  }
}
