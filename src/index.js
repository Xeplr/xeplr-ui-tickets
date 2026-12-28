// @xeplr/ui-tickets — the screens of @xeplr/tickets: raise a ticket of any
// kind the app registered, an inbox of the tickets that are yours, your
// team's or waiting for your approval, and one ticket with its conversation.
// Model, controllers, designs and the ready-made pages, each usable on its own.
export { createTicketsApi, query } from './ticketsApi.js'
export { VIEWS, STATUSES, viewsFor, toneOf, ago, dueOf, eventText, waitingText, stepsOf, inboxStateOf, inboxParamsOf, errorText } from './ticketsFormat.js'
export { useRaiseTicket } from './useRaiseTicket.js'
export { useInbox } from './useInbox.js'
export { useTicket } from './useTicket.js'
export { RAISE_RULES, INBOX_RULES, TICKET_RULES } from './validateDesign.js'
export { RaiseScreen } from './designs/RaiseScreen.jsx'
export { InboxScreen } from './designs/InboxScreen.jsx'
export { TicketView } from './designs/TicketView.jsx'
export { RaisePage, InboxPage, TicketPanel, TicketsPages, Broken } from './pages.jsx'
