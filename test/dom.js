// A browser for the tests: a happy-dom window as the globals react-dom needs,
// React from node_modules, src/ itself (its JSX through jsx.mjs), and
// render/type/click helpers that go through React the way a person's input does.
import { Window } from 'happy-dom'

/** Sets up the window and loads everything: { React, src, missingFrom, render, type, click, until, close }. */
export async function openBrowser() {
  const window = new Window({ url: 'http://localhost/tickets' })
  for (const k of ['window', 'document', 'navigator', 'HTMLElement', 'HTMLInputElement', 'HTMLTextAreaElement', 'HTMLSelectElement', 'Node', 'Element', 'Event', 'MouseEvent', 'KeyboardEvent', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'ResizeObserver', 'MutationObserver', 'matchMedia', 'localStorage', 'sessionStorage']) {
    if (window[k] !== undefined) Object.defineProperty(globalThis, k, { value: k === 'window' ? window : window[k], configurable: true, writable: true })
  }
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const React = await import('react')
  const { createRoot } = await import('react-dom/client')
  const { MemoryRouter } = await import('react-router-dom')
  const src = await import('../src/index.js')
  const { missingFrom } = await import('@xeplr/ui-utils/src/designCheck/designCheck.js')
  const act = React.act

  /** Renders `element` inside a router at `url`. */
  async function render(element, url) {
    const el = document.createElement('div')
    document.body.appendChild(el)
    const root = createRoot(el)
    await act(async () => { root.render(React.createElement(MemoryRouter, { initialEntries: [url || '/tickets'] }, element)) })
    return { el, done: () => act(async () => root.unmount()).then(() => el.remove()) }
  }

  /** Types into an input or textarea as a person would: React sees the change. */
  async function type(input, value) {
    if (!input) throw new Error('type: no such input')
    const proto = input.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype
    await act(async () => {
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(input, value)
      input.dispatchEvent(new window.Event('input', { bubbles: true }))
    })
  }

  /** Picks an option in a select, as a person would. */
  async function choose(select, value) {
    if (!select) throw new Error('choose: no such select')
    await act(async () => {
      Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set.call(select, value)
      select.dispatchEvent(new window.Event('change', { bubbles: true }))
    })
  }

  async function click(node) {
    if (!node) throw new Error('click: nothing to click')
    await act(async () => { node.dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  }

  /** Waits (letting requests finish) until `check()` gives something truthy; that is returned. */
  async function until(check, what, ms) {
    const end = Date.now() + (ms || 10000)
    for (;;) {
      const got = check()
      if (got) return got
      // Say what the screen showed instead: the quickest way to see why.
      if (Date.now() > end) throw new Error('Timed out waiting for ' + (what || 'the screen') + '. The screen said: ' + document.body.textContent.replace(/\s+/g, ' ').slice(0, 600))
      await act(async () => { await new Promise((r) => setTimeout(r, 25)) })
    }
  }

  return { React, src, missingFrom, act, render, type, choose, click, until, close: () => window.happyDOM.close() }
}
