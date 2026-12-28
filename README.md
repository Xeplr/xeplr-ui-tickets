# @xeplr/ui-tickets

The screens of [`@xeplr/tickets`](https://www.npmjs.com/package/@xeplr/tickets): raise a ticket of any kind the app registered, an inbox, and one ticket with its conversation.

- **Raise a ticket:** pick a kind (New database, Customer support, …), fill its form, Save. The form is the kind's own, drawn by `@xeplr/ui-factory`, with every rule it has. Title comes first.
- **The inbox:** Raised by me · To approve · Given to me · My teams · All (admins). Open, closed or any. A search by title or number.
- **One ticket:** its steps (Raised → Approve → the team → Closed), its details, the conversation, and the buttons the server says this person may press: Approve / Reject, Take it, Give to…, Send / Send and wait for their answer, Note for the team, Close, Withdraw.

Dark by default; every colour is a `@xeplr/ui-account` theme token, so the screens follow the theme the person picked. Everything open is in the URL (`?view=teams&ticket=…`, `/new?kind=db_request`), so a refresh or a shared link lands on the same screen.

## Install

```sh
npm install @xeplr/ui-tickets
```

Peers the app already has: `@xeplr/ui-factory` 1.51.4+, `@xeplr/ui-utils`, `react`, `react-router-dom`. The server side is `@xeplr/tickets`, mounted at `/api/tickets` (its README).

## Use: one route

```jsx
import { authFetch } from '@xeplr/ui-account'
import { createTicketsApi, TicketsPages } from '@xeplr/ui-tickets'

const tickets = createTicketsApi({ fetch: authFetch, base: '/api/tickets' })

<Route path="/tickets/*" element={<TicketsPages api={tickets} />} />
```

`/tickets` is the inbox and `/tickets/new` raises one. A raised ticket opens in the inbox. The menu entry is `Tickets`, the name `@xeplr/tickets`' auth migration inserts.

`TicketsPages` props:

| prop | what |
|---|---|
| `api` | `createTicketsApi({ fetch, base })`. **Required.** `fetch` is the app's `authFetch`. |
| `factoryProps` | `createFactoryApi(…).screenProps`, when a kind's form has table dropdowns or uploads |
| `staff` | show the team views (Given to me, My teams). Left out, they show once the person has tickets there. |
| `title` | the inbox's heading (`Tickets`) |
| `designs` | `{ inbox, ticket, raise }`: your own designs for any of them |

## Three ways to use it

1. **The ready-made pages:** `TicketsPages`, or each page alone: `InboxPage`, `RaisePage`, `TicketPanel`.
2. **The controllers with your own design:** `useInbox({ api, staff })`, `useTicket({ api, id, kinds, onChanged })`, `useRaiseTicket({ api, onRaised })`. These are React hooks with no JSX. Or pass `design` / `designs` to a page: the same controller, your look.
3. **The model with no React:** `createTicketsApi` (every route, as functions), and `ticketsFormat.js` (`viewsFor`, `dueOf`, `stepsOf`, `eventText`, `waitingText`, `inboxStateOf` …).

## A design must have its controls

A page checks its design after every render (`@xeplr/ui-utils`' `useDesignCheck`). A design that leaves out a required element does not load: the page shows what is missing instead. The rules are exported:

| rules | require |
|---|---|
| `RAISE_RULES` | a button per kind, `data-xeplr-kind="<key>"`, inside `#xeplr-tickets-kinds` (while choosing); `#xeplr-tickets-form` holding the kind's form (once picked) |
| `INBOX_RULES` | a tab per view, `data-xeplr-view="<key>"`, inside `#xeplr-tickets-views`; `#xeplr-tickets-search`; `#xeplr-tickets-list` (once loaded) |
| `TICKET_RULES` | `#xeplr-tickets-messages`; `#xeplr-tickets-reply` (a textarea, when they may reply); a `data-xeplr-action` button for each thing the server allows: `send`, `wait`, `approve`, `reject`, `take`, `give`, `close`, `withdraw`; a textarea in `#xeplr-tickets-ask` while a reason is asked; `data-xeplr-give` choices in `#xeplr-tickets-give` while giving |

A button is required only while the server's `may` allows it. A closed ticket needs none.

## Nothing runs that nobody needs

The inbox's list and a ticket's read take an `AbortSignal`. A newer search, or leaving the page, stops the one before. `@xeplr/tickets` then cancels the query in Postgres. `api.list(params, { signal })` and `api.get(id, { signal })` take one in your own code too.

## Classes

Every class starts `xeplr-tickets-`. The ready-made designs import `src/designs/tickets.css`, which reads the `--xeplr-*` theme tokens (dark fallbacks).

## Test

```sh
npm test
```

- `api.test.js`: every call the client makes is a route `@xeplr/tickets` serves, by its own catalog. Every route is called.
- `format.test.js`: the words, due times, steps and URL state.
- `designs.test.js`: the shipped designs rendered for real (react-dom in happy-dom), checked with `@xeplr/ui-utils`' own `missingFrom` against their rules. A design without its Close button breaks them, and a page refuses a design without its search box.
- `live.test.js`: the pages against a **real** tickets server (`@xeplr/tickets/testing/server.js`: Postgres, factory, workflow engine, SMTP). Asha raises a database request in its real form, Ravi approves it, Meera takes it, adds a note and asks a question, Asha answers, Meera gives it to Mira, and Mira closes it. Also: a refusal shown, the search, the routes, and leaving the inbox stopping its list in Postgres (gone from `pg_stat_activity`).

The JSX is loaded file by file (`test/jsx.mjs`, esbuild), so coverage counts `src/` itself. Postgres comes from `PG_HOST` / `PG_PORT` / `PG_USER` / `PG_PASSWORD`, or this machine's own. Without one, `live.test.js` is skipped and says so.

## Licence

MIT
