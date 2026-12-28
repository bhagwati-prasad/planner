// @ts-check
/**
 * <strata-popover> (task 0504a, design system §7, ADR 0029): a non-modal dialog opened from the
 * trigger its `for` names, in the same tree, which it follows. It opens below the trigger and
 * flips above it when there is no room, in the top layer, so no panel clips it. Opening, focus
 * goes to its `autofocus` element, else its first field, else itself; Tab goes on from it to what
 * follows its trigger, and Shift+Tab back to the trigger, closing it. Escape and a pointer-down
 * outside close it and give focus back to its trigger. Popovers nest: one inside another closes
 * alone.
 *
 *   <strata-button id="run-options">Options</strata-button>
 *   <strata-popover for="run-options" label="Run options">
 *     <strata-input label="Seed"></strata-input>
 *   </strata-popover>
 */
import { define } from '../base.js'
import { KitOverlay } from './overlay.js'
import { open, close, isOpen, follow, within, deepActive } from './layer.js'

/**
 * The look of a raised overlay, as declarations: the popover's, and the listbox's (ADR 0031).
 * @example `.popup { ${RAISED_CSS} padding: var(--st-space-2); }`
 */
export const RAISED_CSS =
  'border: var(--st-stroke-hairline) solid var(--st-color-border-raised); border-radius: var(--st-radius-lg); background: var(--st-color-bg-raised); color: var(--st-color-text-primary); font: var(--st-type-body); box-shadow: var(--st-elevation-1);'

const POPOVER_CSS = `
:host { padding: var(--st-space-5); ${RAISED_CSS} max-width: min(400px, var(--st-overlay-max-width, 400px)); overflow: auto; overscroll-behavior: contain; outline: none; opacity: 1; transition: opacity var(--st-duration-base) var(--st-ease-standard); }
:host(:popover-open) { display: block; }
:host(:focus-visible) { outline: var(--st-stroke-focus) solid var(--st-color-focus); outline-offset: var(--st-space-1); }
@media (forced-colors: active) { :host(:focus-visible) { outline-color: Highlight; } }
@starting-style { :host(:popover-open) { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { :host { transition: none; } }
`

const POPOVER_TEMPLATE = document.createElement('template')
POPOVER_TEMPLATE.innerHTML = '<slot></slot>'

/**
 * The part of a trigger that takes focus and carries its role: a kit control's focusable part, or
 * the trigger itself.
 * @param {Element} trigger
 * @returns {Element}
 */
const focusPart = trigger => /** @type {any} */ (trigger).focusPart ?? trigger

export class StrataPopover extends KitOverlay {
  static css = POPOVER_CSS
  static template = POPOVER_TEMPLATE
  static observedAttributes = ['for', 'label']

  /** @type {import('./layer.js').Overlay} */
  #overlay = {
    surface: this,
    anchor: () => this.anchor,
    dismiss: () => this.hide(),
    returnTo: () => /** @type {HTMLElement|null} */ (this.anchor),
  }
  /** @type {Element|null} the trigger it listens to */
  #trigger = null
  /** @type {AbortController|null} */
  #wiring = null
  /** @type {Element|null} the part it last told about itself */
  #reflected = null
  /** @type {AbortController|null} what it listens to while open */
  #watching = null
  /** @type {(() => void)|null} */
  #unfollow = null
  /** Whether a pointer is pressing the trigger, whose focus then does not close it. */
  #pressed = false

  reanchor() {
    this.#wire(null)
    this.update()
  }

  /** Whether the popover is open. */
  get open() {
    return isOpen(this.#overlay)
  }

  /** Opens the popover against its trigger and moves focus into it. */
  show() {
    const anchor = this.anchor
    if (this.open || !this.isConnected || !anchor?.getClientRects().length) return
    open(this.#overlay)
    this.#unfollow = follow(
      this,
      anchor,
      { side: 'bottom', align: 'start', gap: 4 },
      this.sheet,
      () => this.hide()
    )
    this.#watching = new AbortController()
    this.ownerDocument.addEventListener('focusin', event => this.#left(event), {
      capture: true,
      signal: this.#watching.signal,
    })
    this.#reflect()
    this.#focusFirst()
  }

  /** Closes the popover, and any popover opened inside it, leaving focus where it is. */
  hide() {
    if (!this.open) return
    close(this.#overlay)
    this.#unfollow?.()
    this.#watching?.abort()
    this.#unfollow = this.#watching = null
    this.#reflect()
  }

  /** Opens the popover when it is closed and closes it when it is open. */
  toggle() {
    if (this.open) this.hide()
    else this.show()
  }

  subscribe() {
    this.surface('dialog', 'strata-popover')
    this.setAttribute('tabindex', '-1')
    this.cleanup(() => {
      this.hide()
      this.#wire(null)
    })
    return []
  }

  update() {
    const label = this.getAttribute('label')
    if (label) this.setAttribute('aria-label', label)
    else this.removeAttribute('aria-label')
    this.#wire(this.anchor)
    this.#reflect()
  }

  /**
   * Listens to the trigger's presses, and to no other's.
   * @param {Element|null} trigger
   */
  #wire(trigger) {
    if (trigger === this.#trigger) return
    this.#wiring?.abort()
    this.#wiring = null
    this.#unreflect()
    this.#trigger = trigger
    if (!trigger) return
    this.#wiring = new AbortController()
    const { signal } = this.#wiring
    trigger.addEventListener('pointerdown', () => (this.#pressed = true), { signal })
    trigger.addEventListener(
      'click',
      () => {
        this.#pressed = false
        this.toggle()
      },
      { signal }
    )
    const release = () => (this.#pressed = false)
    this.ownerDocument.addEventListener('pointerup', release, { signal })
    this.ownerDocument.addEventListener('pointercancel', release, { signal })
  }

  /** Tells assistive technology, on the trigger's focusable part, what it opens and whether it is open. */
  #reflect() {
    if (!this.#trigger) return
    const part = focusPart(this.#trigger)
    if (part !== this.#reflected) this.#unreflect()
    this.#reflected = part
    part.setAttribute('aria-haspopup', 'dialog')
    part.setAttribute('aria-expanded', String(this.open))
    // An id reaches only its own tree.
    if (part.getRootNode() === this.getRootNode()) part.setAttribute('aria-controls', this.id)
    else part.removeAttribute('aria-controls')
  }

  /** Takes what it said off the part it last told. */
  #unreflect() {
    for (const name of ['aria-haspopup', 'aria-expanded', 'aria-controls'])
      this.#reflected?.removeAttribute(name)
    this.#reflected = null
  }

  /** Focuses the `autofocus` element, else the first that takes focus, else the popover. */
  #focusFirst() {
    const auto = /** @type {HTMLElement|null} */ (this.querySelector('[autofocus]'))
    const candidates = auto
      ? [auto]
      : /** @type {HTMLElement[]} */ ([...this.querySelectorAll('*')])
    for (const el of candidates) {
      if (el.getAttribute('tabindex') === '-1' || el.closest('strata-popover') !== this) continue
      el.focus({ preventScroll: true })
      if (within(deepActive(this.ownerDocument), this)) return
    }
    this.focus({ preventScroll: true })
  }

  /**
   * Closes the popover when focus moves out of it, except to its trigger while it is pressed.
   * @param {FocusEvent} event
   */
  #left(event) {
    const path = event.composedPath()
    if (path.includes(this)) return
    if (this.#pressed && this.#trigger && path.includes(this.#trigger)) return
    this.hide()
  }
}

define('strata-popover', StrataPopover)
