# @xeplr/ui-tickets — map

The screens of `@xeplr/tickets` (server: `../xeplr-tickets`, read its map for routes and rules).
Strict MVC: model → controllers → designs → pages, each usable alone.

## Where things are
- `src/ticketsApi.js` — MODEL: `createTicketsApi({ fetch, base })`, one function per route; reads take `{ signal }`
- `src/ticketsFormat.js` — MODEL, pure: `VIEWS`, `viewsFor` (which tabs), `toneOf`, `ago`, `dueOf`, `eventText`, `waitingText`, `stepsOf`, `inboxStateOf`/`inboxParamsOf` (the URL), `errorText`
- `src/useRaiseTicket.js` — CONTROLLER: kinds, `?kind=` in the URL, the kind's form, `save` → `api.raise`
- `src/useInbox.js` — CONTROLLER: view/status/q/kind/ticket in the URL, the list (aborted when replaced or left), search after a pause
- `src/useTicket.js` — CONTROLLER: one ticket, `run(name, fn)` for every action (the answer replaces the ticket), reply/note mode, Give to… state, the reason box (`ask`/`confirm`)
- `src/validateDesign.js` — `RAISE_RULES`, `INBOX_RULES`, `TICKET_RULES` (buttons required only while `may` allows)
- `src/designs/` — VIEW: `RaiseScreen`, `InboxScreen` (draws the open ticket through `renderTicket`), `TicketView`; `tickets.css` (`xeplr-tickets-*`, `var(--xeplr-*)`)
- `src/pages.jsx` — `RaisePage` (FactoryScreen with `RaiseHooks.save` → raise), `TicketPanel`, `InboxPage`, `TicketsPages` (the one route), `Broken`

## Flow
- Raise: `RaisePage` → `useRaiseTicket` → `RaiseScreen` → `renderForm` → `KindForm` (ui-factory `FactoryScreen`, `hooks.save` = `r.save`) → `api.raise(kind, values)` → `onRaised` → inbox `?ticket=`
- Inbox: `InboxPage` → `useInbox` → `InboxScreen` → `renderTicket(id)` → `TicketPanel` (its own design check) → `useTicket` → `TicketView`; any action → `onChanged` = `b.reload`

## To change X, edit Y
- A new server route → `ticketsApi.js` (+ `test/api.test.js` fails until the client calls it), then the controller and design that use it, then `TICKET_RULES` if the button is required
- What a person may press → nothing here: it is the server's `may` (`../xeplr-tickets/lib/tickets.js` `mayDo`)
- The look → `src/designs/*` + `tickets.css`; keep the ids/data attributes the rules name
- A required control → `validateDesign.js` + README table

## Rules and traps
- Designs get everything as props (`r`, `b`, `t`); no requests, no URL reading in them.
- `TicketsPages`' base comes from the URL less the splat, NOT `useResolvedPath('')`: inside `path="/tickets/*"` that resolves to the whole URL (React Router 7), so "back" stayed on `/new`.
- The reason box's go button and the ticket's button share names (Approve, Close): tests pick `#xeplr-tickets-ask .xeplr-tickets-btn--main`.
- Reads pass `{ signal }`: a new effect run or unmount aborts. Keep it for any new read (workspace rule "No query runs that nobody needs").

## Test
`npm test` (flags in each file's `// @flags:` line, which the gate reads: `--enable-source-maps --import=./test/jsx.mjs`). `test/jsx.mjs` loads JSX (ours and the @xeplr UI packages') per file with esbuild; `test/dom.js` = happy-dom + render/type/choose/click/until. `live.test.js` needs Postgres (`PG_*` or this machine's), via `@xeplr/tickets/testing/server.js`.
