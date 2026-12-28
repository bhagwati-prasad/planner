// @ts-check
/**
 * What every control of the kit shares (task 0503, design system §7, ADR 0028): it works on its
 * own, without the facade or the shell; it reports the value it commits as a
 * `strata:value-changed` event (eng §5, eng §11); a disabled control stays focusable, ignores
 * activation and gives its reason; the keys a control handles never reach the app's shortcuts
 * (design system §9); and its focus ring is the design system's, on `:focus-visible`. A disabled
 * control's reason is a <strata-tooltip> beside its focusable part (ADR 0029).
 */
import { StrataElement } from '../base.js'
import { tooltipFor } from './tooltip.js'
import { anchorReady } from './overlay.js'

/** Styles every control shares: its text, and the focus ring of design system §10. */
export const CONTROL_CSS = `
:host { display: inline-block; vertical-align: middle; box-sizing: border-box; color: var(--st-color-text-primary); font: var(--st-type-body); }
*, *::before, *::after { box-sizing: border-box; }
:focus-visible { outline: var(--st-stroke-focus) solid var(--st-color-focus); outline-offset: var(--st-space-1); }
:focus:not(:focus-visible) { outline: none; }
.visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@media (forced-colors: active) { :focus-visible { outline-color: Highlight; } }
`

/**
 * The base of the kit's controls: standalone elements with the shared styles, a disabled state
 * with its reason, and a way to report changes.
 * @example
 * class StrataSwitch extends KitControl {
 *   static css = SWITCH_CSS
 *   static template = SWITCH_TEMPLATE
 * }
 */
export class KitControl extends StrataElement {
  static standalone = true
  static delegatesFocus = true
  static baseCss = CONTROL_CSS
  /** @type {string[]} */
  static observedAttributes = ['disabled', 'reason', 'title']
  static properties = ['disabled', 'reason']

  /** @type {Element|null} the part that takes focus, once the control has rendered */
  #part = null
  /** @type {import('./tooltip.js').StrataTooltip|null} the reason's tooltip */
  #tip = null

  /** Whether the control is disabled: it stays focusable and visible, and ignores activation. */
  get disabled() {
    return this.hasAttribute('disabled')
  }
  set disabled(value) {
    this.toggleAttribute('disabled', !!value)
  }

  /**
   * The part that takes focus and carries the control's role, where a popover it opens says it is
   * open: the host until the control has rendered.
   * @returns {Element}
   */
  get focusPart() {
    return this.#part ?? this
  }

  /**
   * A tooltip of the control's own that shows its disabled reason in place of a second one, as an
   * icon button's label tooltip does (ADR 0031): none unless a control has one.
   * @returns {import('./tooltip.js').StrataTooltip|null}
   */
  get ownTooltip() {
    return null
  }

  /** Why the control is disabled, shown as its tooltip (design system §7). */
  get reason() {
    return this.getAttribute('reason') ?? ''
  }
  set reason(value) {
    this.setAttribute('reason', value)
  }

  /**
   * Renders again when an observed attribute changes, once the control is in the page.
   * @param {string} [name] @param {string|null} [old] @param {string|null} [value]
   */
  attributeChangedCallback(name, old, value) {
    if (!this.isConnected) return
    // A title matters only to the reason: rendering again would lose what is being typed.
    if (name === 'title') {
      if (this.#part) this.showDisabled(this.#part)
    } else this.update()
  }

  /**
   * Marks the focusable part disabled or not. Disabled, its reason is its tooltip and accessible
   * description: in the tooltip the page gave the control, whose shortcut stays, else in the
   * control's own tooltip (`ownTooltip`), else in one beside the part made for the reason. A title
   * the page gave the control with the same text stands for it.
   * @param {Element} part
   */
  showDisabled(part) {
    const first = !this.#part
    this.#part = part
    // Overlays wired before the control rendered wire again, to the part that takes focus.
    if (first) anchorReady(this)
    part.setAttribute('aria-disabled', String(this.disabled))
    const reason = this.disabled && this.reason !== this.title ? this.reason : ''
    const given = tooltipFor(this)
    if (given && given.reason !== reason) given.reason = reason
    const own = given ? null : this.ownTooltip
    if (own && own.reason !== reason) own.reason = reason
    // Giving the reason can move the tooltip away, so it is looked up again.
    if (!reason || tooltipFor(this) || own) {
      this.#tip?.remove()
      this.#tip = null
      return
    }
    const tip = (this.#tip ??= /** @type {import('./tooltip.js').StrataTooltip} */ (
      this.ownerDocument.createElement('strata-tooltip')
    ))
    tip.anchor = part
    tip.textContent = reason
    if (tip.isConnected) tip.update()
    else this.shadowRoot?.append(tip)
  }

  /**
   * Reports a committed value as `strata:value-changed`, bubbling out of the shadow root.
   * @param {unknown} value
   * @example this.changed(this.checked)
   */
  changed(value) {
    this.dispatchEvent(
      new CustomEvent('strata:value-changed', { bubbles: true, composed: true, detail: { value } })
    )
  }

  /**
   * Handles keys on a part until the control leaves the page. A handled key is taken: its default
   * is prevented and it goes no further, so the app's shortcuts never see it, unless its handler
   * returns `false`, as one for Tab does that lets focus move. Keys that confirm text being
   * composed, such as an IME's Enter, are left to the composition.
   * @param {EventTarget} part
   * @param {Record<string, (event: KeyboardEvent) => void|boolean>} handlers  by `key`, with
   *   `Shift+` for Shift, such as 'Shift+ArrowUp', and `Alt+` when Alt is the only modifier, such
   *   as 'Alt+ArrowDown'; `Printable` takes any other single character typed without Ctrl, Meta
   *   or Alt (ADR 0031)
   * @example this.keys(box, { ' ': () => this.toggle() })
   */
  keys(part, handlers) {
    this.listen(part, 'keydown', (/** @type {KeyboardEvent} */ event) => {
      if (event.ctrlKey || event.metaKey) return
      if (event.isComposing || event.keyCode === 229) return
      const key = event.key === 'Spacebar' ? ' ' : event.key
      const handler = event.altKey
        ? !event.shiftKey && handlers[`Alt+${key}`]
        : (event.shiftKey && handlers[`Shift+${key}`]) ||
          handlers[key] ||
          ([...key].length === 1 && handlers.Printable)
      if (!handler) return
      if (handler(event) === false) return
      event.preventDefault()
      event.stopPropagation()
    })
  }
}
