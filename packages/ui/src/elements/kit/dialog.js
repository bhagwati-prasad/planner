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
 * backdrop does nothing. There is no close button in R0.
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
dialog { box-sizing: border-box; flex-direction: column; width: 640px; max-width: calc(100% - 2 * var(--st-space-8)); max-height: calc(100% - 2 * var(--st-space-8)); margin: auto; padding: 0; border: var(--st-stroke-hairline) solid var(--st-color-border-raised); border-radius: var(--st-radius-xl); background: var(--st-color-bg-raised); color: var(--st-color-text-primary); font: var(--st-type-body); box-shadow: var(--st-elevation-2); overflow: hidden; opacity: 1; transition: opacity var(--st-duration-base) var(--st-ease-standard); }
dialog[open] { display: flex; }
:host([size="sm"]) dialog { width: 480px; }
:host([size="lg"]) dialog { width: 800px; }
dialog::backdrop { background: var(--st-color-scrim); opacity: 1; transition: opacity var(--st-duration-base) var(--st-ease-standard); }
@starting-style { dialog[open], dialog[open]::backdrop { opacity: 0; } }
dialog:focus-visible { outline: var(--st-stroke-focus) solid var(--st-color-focus); outline-offset: var(--st-space-1); }
h2 { margin: 0; padding: var(--st-space-8) var(--st-space-8) var(--st-space-5); font: var(--st-type-title); }
.body { flex: 1 1 auto; min-height: 0; display: grid; align-content: start; justify-items: start; gap: var(--st-space-5); padding: var(--st-space-2) var(--st-space-8); overflow: auto; overscroll-behavior: contain; border-block: var(--st-stroke-hairline) solid transparent; }
.body[data-overflow] { border-block-color: var(--st-color-border-subtle); }
.body:focus-visible { outline: var(--st-stroke-focus) solid var(--st-color-focus); outline-offset: calc(-1 * var(--st-stroke-focus)); }
.footer { padding: var(--st-space-6) var(--st-space-8) var(--st-space-8); }
.actions, .confirm { display: flex; align-items: center; justify-content: flex-end; gap: var(--st-space-4); }
.actions[hidden], .confirm[hidden] { display: none; }
.question { margin-inline-end: auto; }
@media (forced-colors: active) { dialog:focus-visible, .body:focus-visible { outline-color: Highlight; } }
@media (prefers-reduced-motion: reduce) { dialog, dialog::backdrop { transition: none; } }
`

const DIALOG_TEMPLATE = document.createElement('template')
DIALOG_TEMPLATE.innerHTML = `<dialog part="dialog" aria-labelledby="title"><h2 id="title" part="title"></h2><div class="body" part="body"><slot></slot></div><div class="footer" part="footer"><div class="actions"><slot name="footer"></slot><slot name="primary"></slot></div><div class="confirm" hidden><span class="question" id="question" role="status">Discard unsaved changes?</span><strata-button class="keep" aria-describedby="question">Keep editing</strata-button><strata-button class="discard" variant="danger">Discard</strata-button></div></div></dialog>`

export class StrataDialog extends StrataElement {
  static standalone = true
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
  /** @type {Element|null} where focus was when it opened */
  #opener = null
  /** @type {HTMLElement|null} where an overlay it closed on opening would have given focus */
  #fallback = null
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
   * @throws {StrataError} INVALID when the dialog renders nothing, such as inside a hidden
   *   element, so it would block the page unseen; it is closed again
   */
  show() {
    if (this.open) return
    this.#opener = deepActive(this.ownerDocument)
    const dismissed = open(this.#overlay)
    this.#fallback = dismissed.map(o => o.returnTo?.() ?? null).find(Boolean) ?? null
    if (!this.#dialog.checkVisibility()) {
      close(this.#overlay)
      throw new StrataError(
        'INVALID',
        `The dialog "${this.getAttribute('label') ?? ''}" renders nothing, so it would block the page unseen: show it where it is displayed`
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
    this.listen(dialog, 'close', () => {
      if (this.open) close(this.#overlay)
    })
    this.listen(this.#part('.keep'), 'click', () => this.#ask(false))
    this.listen(this.#part('.discard'), 'click', () => this.close())
    const View = /** @type {Window & typeof globalThis} */ (this.ownerDocument.defaultView)
    const resized = new View.ResizeObserver(() => this.#overflow())
    resized.observe(this.#part('.body'))
    this.cleanup(() => {
      resized.disconnect()
      if (this.open) close(this.#overlay)
    })
    return []
  }

  update() {
    this.#part('h2').textContent = this.getAttribute('label') ?? ''
  }

  /** Escape asks about unsaved changes, goes back to them, or closes. */
  #escape() {
    if (!this.#part('.confirm').hidden) this.#ask(false)
    else if (this.unsaved) this.#ask(true)
    else this.close()
  }

  /**
   * Shows the question about unsaved changes in the footer, focusing "Keep editing", or puts the
   * footer back and focus where it was.
   * @param {boolean} asking
   */
  #ask(asking) {
    const confirm = this.#part('.confirm')
    if (asking === !confirm.hidden) return
    confirm.hidden = !asking
    this.#part('.actions').hidden = asking
    if (asking) {
      this.#before = deepActive(this.ownerDocument)
      this.#part('.keep').focus()
    } else if (this.open) {
      const before = /** @type {HTMLElement|null} */ (this.#before)
      if (before?.isConnected) before.focus()
      else this.#focusFirst()
    }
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
    } else if (!event.shiftKey && focused === last) {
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

  /** Marks a body that overflows, and gives it a stop when nothing in it takes one. */
  #overflow() {
    const body = this.#part('.body')
    const over = body.scrollHeight > body.clientHeight + 1
    body.toggleAttribute('data-overflow', over)
    if (over && !tabbables(body).length) body.tabIndex = 0
    else body.removeAttribute('tabindex')
  }

  /** Gives focus back where it was when the dialog opened, or where an overlay it closed would. */
  #restore() {
    const opener = /** @type {HTMLElement|null} */ (this.#opener)
    const target = opener?.isConnected && opener.checkVisibility() ? opener : this.#fallback
    if (target) return target.focus()
    const stranded = deepActive(this.ownerDocument)
    if (stranded && within(stranded, this)) /** @type {HTMLElement} */ (stranded).blur()
  }
}

define('strata-dialog', StrataDialog)
