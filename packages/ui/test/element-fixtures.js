// @ts-check
// Browser-side helpers for element.spec.js (task 0502), loaded in the element harness with
// import(): the shop project with every facade and shell subscription counted, and ways to make,
// mount and exercise the shell's elements.
import * as ui from '../src/elements/index.js'
import { ordersProject } from './fixtures.js'

export { ui }

/** Subscriptions not yet released, by source. */
export const live = { strata: 0, shell: 0 }

/**
 * A subscribe function whose unsubscribe functions are counted in `live`.
 * @param {'strata'|'shell'} kind @param {Function} subscribe
 */
function counted(kind, subscribe) {
  return function (/** @type {string} */ event, /** @type {Function} */ fn) {
    live[kind]++
    const off = subscribe.call(this, event, fn)
    let done = false
    return () => {
      if (!done) {
        done = true
        live[kind]--
      }
      return off()
    }
  }
}
ui.Shell.prototype.on = counted('shell', ui.Shell.prototype.on)

/** The shop project, with its facade's subscriptions counted. */
export async function shop() {
  const s = await ordersProject()
  s.strata.on = counted('strata', s.strata.on.bind(s.strata))
  return s
}

/**
 * An element ready to mount but not yet in the page: strata-app with its facade, or any other
 * element with a shell of its own, as strata-app would give it.
 * @param {string} tag @param {any} strata
 */
export function make(tag, strata) {
  const el = /** @type {any} */ (document.createElement(tag))
  if (tag !== 'strata-app') {
    const shell = new ui.Shell(strata, {
      config: ui.DEFAULT_CONFIG,
      root: /** @type {HTMLElement} */ (document.getElementById('host')),
    })
    ui.registerDefaultActions(shell)
    el.shell = shell
  }
  el.strata = strata
  return el
}

/** The shell an element was given, or the one strata-app made. @param {any} el */
export const shellOf = el => el.shell

/**
 * Uses an element the way a person would, so it subscribes, schedules renders and opens what it
 * opens: drills into the Orders composite and back, selects the gateway, which is on the root
 * canvas, changes the model, opens the context menu and the palette, and notifies.
 * @param {any} el @param {any} s  the shop
 */
export function exercise(el, s) {
  const shell = shellOf(el)
  s.strata.nav.enter(s.orders)
  s.strata.nav.up()
  shell.select([s.gw.id])
  s.root.add('base:client', { name: 'Mobile', at: { x: 0, y: 300 } })
  shell.openContextMenu({ id: null, kind: null, clientX: 40, clientY: 40, x: 0, y: 0 })
  shell.openPalette('commands')
  shell.notify('Saved')
  shell.emit('help')
}

/**
 * Everything under a root, through every open shadow root.
 * @param {Element|ShadowRoot|Document} root
 * @returns {Element[]}
 */
export function everyElement(root) {
  /** @type {Element[]} */
  const out = []
  for (const el of root.querySelectorAll('*')) {
    out.push(el)
    if (el.shadowRoot) out.push(...everyElement(el.shadowRoot))
  }
  return out
}

/** Lets two animation frames run, so renders an element deferred have happened. */
export const frames = () =>
  new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve(undefined)))
  )

/** Lets pending promise callbacks run, with no timer. */
export async function settle() {
  for (let i = 0; i < 10; i++) await null
}

/** The breadcrumb a canvas shows. @param {any} canvas @returns {string[]} */
export const crumbs = canvas =>
  [...canvas.shadowRoot.querySelectorAll('nav button')].map(b => b.textContent)
