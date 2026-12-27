// @ts-check
/**
 * <strata-dialog> (task 0504b, design system §7, ADR 0030): a modal dialog, 480, 640 (the default)
 * or 800 px wide (`size` "sm", "md" or "lg"), shrinking to fit a narrow viewport, with its `label`
 * as its title, its content as a body that scrolls, and a footer whose `slot="footer"` buttons come
 * before its `slot="primary"` one, rightmost. It opens on the kit's overlay layer with `show()`,
 * focusing its `autofocus` element, else its first field, else itself. Tab cycles inside it, its
 * keys never reach the app, and nothing behind it can be used. `close()`, Escape or a footer
 * button closes it, and focus goes back to where it was when it opened. Marked `unsaved`, Escape
 * asks "Discard unsaved changes?" in the footer instead, and never discards. A press on the
 * backdrop does nothing. There is no close button in R0. A scroller inside it needs
 * `tabindex="0"`, as axe asks, to be a stop Tab wraps between: engines differ on whether one
 * without is.
 *
 *   <strata-dialog label="Rename system">
 *     <strata-input label="Name"></strata-input>
 *     <strata-button slot="footer">Cancel</strata-button>
 *     <strata-button slot="primary" variant="primary">Save</strata-button>
 *   </strata-dialog>
 */
import { StrataElement, define } from '../base.js'
import { StrataError } from '../../../../facade/src/index.js'
import { open, close, isOpen, deepActive, within } from './layer.js'
import { tabbables } from './focus.js'
import './button.js'

const DIALOG_CSS = `
:host { display: contents; }
*, *::before, *::after { box-sizing: border-box; }
dialog { flex-direction: column; width: 640px; max-width: calc(100% - 2 * var(--st-space-8)); max-height: calc(100% - 2 * var(--st-space-8)); margin: auto; padding: 0; border: var(--st-stroke-hairline) solid var(--st-color-border-raised); border-radius: var(--st-radius-xl); background: var(--st-color-bg-raised); color: var(--st-color-text-primary); font: var(--st-type-body); box-shadow: var(--st-elevation-2); overflow: hidden; opacity: 1; transition: opacity var(--st-duration-base) var(--st-ease-standard); }
dialog[open] { display: flex; }
:host([size="sm"]) dialog { width: 480px; }
:host([size="lg"]) dialog { width: 800px; }
dialog::backdrop { background: var(--st-color-scrim); opacity: 1; transition: opacity var(--st-duration-base) var(--st-ease-standard); }
@starting-style { dialog[open], dialog[open]::backdrop { opacity: 0; } }
:focus-visible { outline: var(--st-stroke-focus) solid var(--st-color-focus); outline-offset: var(--st-space-1); }
h2 { margin: 0; padding: var(--st-space-8) var(--st-space-8) var(--st-space-5); font: var(--st-type-title); }
.body { flex: 1 1 auto; min-height: 0; display: grid; align-content: start; justify-items: start; gap: var(--st-space-5); margin-inline: var(--st-space-2); padding: var(--st-space-2) calc(var(--st-space-8) - var(--st-space-2)); overflow: auto; overscroll-behavior: contain; border-block: var(--st-stroke-hairline) solid transparent; }
.body[data-overflow] { border-block-color: var(--st-color-border-subtle); }
.footer { padding: var(--st-space-6) var(--st-space-8) var(--st-space-8); }
.actions, .confirm { display: flex; align-items: center; justify-content: flex-end; gap: var(--st-space-4); }
.actions[hidden], .confirm[hidden] { display: none; }
.question { margin-inline-end: auto; }
@media (forced-colors: active) { :focus-visible { outline-color: Highlight; } .body:not([data-overflow]) { border-block-color: Canvas; } }
@media (prefers-reduced-motion: reduce) { dialog, dialog::backdrop { transition: none; } }
`

const DIALOG_TEMPLATE = document.createElement('template')
DIALOG_TEMPLATE.innerHTML = `<dialog part="dialog" aria-labelledby="title"><h2 id="title" part="title"></h2><div class="body" part="body"><slot></slot></div><div class="footer" part="footer"><div class="actions"><slot name="footer"></slot><slot name="primary"></slot></div><div class="confirm" role="group" aria-labelledby="question" hidden><span class="question" id="question">Discard unsaved changes?</span><strata-button class="keep">Keep editing</strata-button><strata-button class="discard" variant="danger">Discard</strata-button></div></div></dialog>`

/** Whether focus can go to an element: it is in the page and rendered. @param {Element|null|undefined} el */
const usable = el => !!el?.isConnected && el.checkVisibility()

export class StrataDialog extends StrataElement {
  static standalone = true
  /** Not the shell's base styles, whose panel headings would restyle the title. */
  static baseCss = ''
  static css = DIALOG_CSS
  static template = DIALOG_TEMPLATE
  static observedAttributes = ['label', 'size', 'unsaved']
  static properties = ['unsaved']

  /** @type {import('./layer.js').Overlay} */
  #overlay = {
    surface: this.#dialog,
    anchor: () => this,
    dismiss: why => (why === 'escape' ? this.#escape() : this.close()),
    modal: true,
  }
  /** @type {HTMLElement|null} where code asked focus to go back */
  #returnTo = null
  /** @type {Element|null} where focus was when it opened */
  #opener = null
  /** @type {HTMLElement[]} where the overlays it closed on opening would have given focus, innermost first */
  #fallbacks = []
  /** @type {Element|null} where focus was when it asked about unsaved changes */
  #before = null

  get #dialog() {
    return /** @type {HTMLDialogElement} */ (this.shadowRoot?.querySelector('dialog'))
  }

  /** @param {string} selector */
  #part(selector) {
    return /** @type {HTMLElement} */ (this.shadowRoot?.querySelector(selector))
  }

  /** Whether the dialog is open. */
  get open() {
    return isOpen(this.#overlay)
  }

  /** Whether the dialog holds changes Escape must not discard; its owner sets it. */
  get unsaved() {
    return this.hasAttribute('unsaved')
  }
  set unsaved(value) {
    this.toggleAttribute('unsaved', !!value)
  }

  /**
   * Opens the dialog, modal, and moves focus into it.
   * @param {{ returnTo?: HTMLElement|null }} [options]  where focus goes back when it closes, for
   *   a dialog opened from code; by default, where focus was when it opened
   * @throws {StrataError} INVALID when the dialog is not in the page, or renders nothing, such as
   *   inside a hidden element, so it would block the page unseen; it does not open
   * @example dialog.show({ returnTo: canvas })
   */
  show({ returnTo = null } = {}) {
    if (this.open) return
    const label = this.getAttribute('label') ?? ''
    if (!this.isConnected)
      throw new StrataError('INVALID', `The dialog "${label}" is not in the page`)
    this.#returnTo = returnTo
    this.#opener = deepActive(this.ownerDocument)
    this.#reset()
    const dismissed = open(this.#overlay)
    this.#fallbacks = dismissed.map(o => o.returnTo?.() ?? null).filter(el => el !== null)
    if (!this.#dialog.checkVisibility()) {
      close(this.#overlay)
      this.#restore()
      throw new StrataError(
        'INVALID',
        `The dialog "${label}" renders nothing, so it would block the page unseen: show it where it is displayed`
      )
    }
    this.#overflow()
    this.#focusFirst()
  }

  /** Closes the dialog without asking, and gives focus back to where it was when it opened. */
  close() {
    if (!this.open) return
    this.#ask(false)
    close(this.#overlay)
    this.#restore()
  }

  /**
   * Renders again when an attribute changes, and stops asking when it no longer holds unsaved
   * changes.
   * @param {string} [name] @param {string|null} [old] @param {string|null} [value]
   */
  attributeChangedCallback(name, old, value) {
    if (!this.isConnected) return
    if (name === 'unsaved' && !this.unsaved) this.#ask(false)
    this.update()
  }

  subscribe() {
    const dialog = this.#dialog
    this.listen(dialog, 'keydown', (/** @type {KeyboardEvent} */ event) => {
      if (event.key === 'Tab' && !event.altKey && !event.ctrlKey && !event.metaKey)
        this.#wrap(event)
      // Keys stay inside the dialog, so the app's shortcuts never act behind it.
      event.stopPropagation()
    })
    // A press on the backdrop keeps focus where it is.
    this.listen(dialog, 'mousedown', (/** @type {MouseEvent} */ event) => {
      if (event.target === dialog) event.preventDefault()
    })
    this.listen(dialog, 'cancel', (/** @type {Event} */ event) => {
      event.preventDefault()
      this.#escape()
    })
    // Closed some other way, such as a form's method="dialog": a close() then show() in one task
    // leaves it open, and the event comes after both.
    this.listen(dialog, 'close', () => {
      if (this.open && !dialog.open) this.#gone()
    })
    this.listen(this.#part('.keep'), 'click', () => this.#ask(false))
    this.listen(this.#part('.discard'), 'click', () => this.close())
    const View = /** @type {Window & typeof globalThis} */ (this.ownerDocument.defaultView)
    const resized = new View.ResizeObserver(() => this.#overflow())
    resized.observe(this.#part('.body'))
    this.cleanup(() => {
      resized.disconnect()
      if (this.open) this.#gone()
    })
    return []
  }

  update() {
    this.#part('h2').textContent = this.getAttribute('label') ?? ''
  }

  /** Takes the dialog off the layer when it closed without close(), putting its footer back. */
  #gone() {
    close(this.#overlay)
    this.#reset()
    this.#restore()
  }

  /** Puts the footer's own buttons back, without moving focus. */
  #reset() {
    this.#part('.confirm').hidden = true
    this.#part('.actions').hidden = false
  }

  /** Escape asks about unsaved changes, goes back to them, or closes. */
  #escape() {
    if (!this.#part('.confirm').hidden) this.#ask(false)
    else if (this.unsaved) this.#ask(true)
    else this.close()
  }

  /**
   * Shows the question about unsaved changes in the footer, focusing "Keep editing" inside the
   * group it names, or puts the footer back and focus where it was.
   * @param {boolean} asking
   */
  #ask(asking) {
    const confirm = this.#part('.confirm')
    if (asking === !confirm.hidden) return
    if (!asking) {
      this.#reset()
      const before = /** @type {HTMLElement|null} */ (this.#before)
      if (!this.open) return
      if (usable(before)) before?.focus()
      else this.#focusFirst()
      return
    }
    this.#before = deepActive(this.ownerDocument)
    confirm.hidden = false
    this.#part('.actions').hidden = true
    this.#part('.keep').focus()
  }

  /**
   * Keeps Tab and Shift+Tab inside the dialog, wrapping at its ends.
   * @param {KeyboardEvent} event
   */
  #wrap(event) {
    const dialog = this.#dialog
    const stops = tabbables(dialog)
    const focused = deepActive(this.ownerDocument)
    const first = stops[0]
    const last = stops[stops.length - 1]
    if (!first) {
      event.preventDefault()
      dialog.focus()
    } else if (event.shiftKey && (focused === first || focused === dialog)) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && (focused === last || focused === dialog)) {
      event.preventDefault()
      first.focus()
    }
  }

  /** Focuses the `autofocus` element, else the first that takes Tab, else the dialog. */
  #focusFirst() {
    const auto = /** @type {HTMLElement|null} */ (this.querySelector('[autofocus]'))
    const target = auto ?? tabbables(this.#dialog)[0]
    if (target) return target.focus()
    this.#dialog.tabIndex = -1
    this.#dialog.focus()
  }

  /**
   * Marks a body that overflows, and gives it a stop when nothing in it takes one. A focused body
   * that stops overflowing passes focus to the dialog, so focus never leaves it.
   */
  #overflow() {
    const body = this.#part('.body')
    const over = body.scrollHeight > body.clientHeight + 1
    body.toggleAttribute('data-overflow', over)
    if (over && !tabbables(body).length) {
      body.tabIndex = 0
      return
    }
    if (body.hasAttribute('tabindex') && this.shadowRoot?.activeElement === body) {
      this.#dialog.tabIndex = -1
      this.#dialog.focus()
    }
    body.removeAttribute('tabindex')
  }

  /**
   * Gives focus back where code asked, else where it was when the dialog opened, else where the
   * overlays it closed would have, the innermost still shown first; else it leaves focus on the
   * page.
   */
  #restore() {
    const target = [this.#returnTo, this.#opener, ...this.#fallbacks].find(usable)
    if (target) return /** @type {HTMLElement} */ (target).focus()
    const stranded = deepActive(this.ownerDocument)
    if (stranded && within(stranded, this)) /** @type {HTMLElement} */ (stranded).blur()
  }
}

define('strata-dialog', StrataDialog)
