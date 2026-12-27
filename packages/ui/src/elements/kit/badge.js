// @ts-check
/**
 * <strata-badge> (task 0504b, design system §7, ADR 0030): a count in a 16 px neutral pill. Its
 * digits are its text, so whatever holds it is named with them; above 99 it shows `99+`, hidden
 * from assistive technology, beside the full count, visually hidden. At zero, or for anything but a
 * positive number, it shows nothing and takes no room. It has no role and no live region: a host
 * that should announce a change does so itself.
 *
 *   <button>Problems <strata-badge count="3"></strata-badge></button>
 */
import { StrataElement, define } from '../base.js'

/** The largest count shown in full; above it the badge shows `99+`. */
export const CAP = 99

/** Counts in the interface's number format (eng §22's formatter replaces this). */
const COUNT = new Intl.NumberFormat('en')

const BADGE_CSS = `
:host { display: inline-flex; vertical-align: middle; }
:host(:state(empty)) { display: none; }
.pill { box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; height: 16px; min-width: 16px; padding: 0 calc(var(--st-space-2) - var(--st-stroke-hairline)); border: var(--st-stroke-hairline) solid transparent; border-radius: var(--st-radius-full); background: var(--st-color-bg-subtle); color: var(--st-color-text-secondary); font: var(--st-type-caption); font-variant-numeric: tabular-nums; white-space: nowrap; }
.full { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@media (forced-colors: active) { .pill { border-color: CanvasText; } }
`

const BADGE_TEMPLATE = document.createElement('template')
BADGE_TEMPLATE.innerHTML = '<span class="pill" part="pill"></span><span class="full"></span>'

export class StrataBadge extends StrataElement {
  static standalone = true
  static css = BADGE_CSS
  static template = BADGE_TEMPLATE
  static observedAttributes = ['count']
  static properties = ['count']

  /** Lets CSS hide an empty badge without the page's own `hidden`. */
  #internals = this.attachInternals()

  /** The count shown: a whole number, of which only positive ones show. */
  get count() {
    return Math.trunc(Number(this.getAttribute('count') ?? 0)) || 0
  }
  set count(value) {
    this.setAttribute('count', String(value))
  }

  /**
   * Renders again when the count changes, once the badge is in the page.
   * @param {string} [name] @param {string|null} [old] @param {string|null} [value]
   */
  attributeChangedCallback(name, old, value) {
    if (this.isConnected) this.update()
  }

  update() {
    const root = /** @type {ShadowRoot} */ (this.shadowRoot)
    const pill = /** @type {HTMLElement} */ (root.querySelector('.pill'))
    const full = /** @type {HTMLElement} */ (root.querySelector('.full'))
    const count = this.count
    const capped = count > CAP
    if (count > 0) this.#internals.states.delete('empty')
    else this.#internals.states.add('empty')
    pill.textContent = count > 0 ? (capped ? `${COUNT.format(CAP)}+` : COUNT.format(count)) : ''
    if (capped) pill.setAttribute('aria-hidden', 'true')
    else pill.removeAttribute('aria-hidden')
    full.textContent = capped ? COUNT.format(count) : ''
  }
}

define('strata-badge', StrataBadge)
