// @ts-check
/**
 * <strata-checkbox> (design system §7, ADR 0028): a 16 px box in a 24 px hit area, named by its
 * text. Checked, it fills with the accent and shows a check mark; mixed, a dash. Space toggles it,
 * as the WAI-ARIA checkbox pattern has it; a mixed box becomes checked. A checkbox's change waits
 * for a Save or Apply (design system §7), so it only reports it.
 *
 *   <strata-checkbox checked>Retry on failure</strata-checkbox>
 */
import { define } from '../base.js'
import { KitControl } from './control.js'

const CHECKBOX_CSS = `
:host { display: inline-flex; align-items: center; gap: var(--st-space-4); min-height: var(--st-space-8); cursor: pointer; border-radius: var(--st-radius-sm); }
:host(:focus-visible) { outline: var(--st-stroke-focus) solid var(--st-color-focus); outline-offset: var(--st-space-1); }
.box { display: inline-grid; place-items: center; flex: none; width: 16px; height: 16px; border-radius: var(--st-radius-sm); border: var(--st-stroke-control) solid var(--st-color-border-control); background: var(--st-color-bg-surface); transition: background-color var(--st-duration-fast) var(--st-ease-standard), border-color var(--st-duration-fast) var(--st-ease-standard); }
:host(:hover) .box { border-color: var(--st-color-border-strong); }
svg { width: 12px; height: 12px; fill: none; stroke: var(--st-color-text-on-accent); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
path { display: none; }
:host([checked]:not([mixed])) .check, :host([mixed]) .dash { display: inline; }
:host([checked]) .box, :host([mixed]) .box { background: var(--st-color-accent); border-color: var(--st-color-accent); }
:host([disabled]) { cursor: default; color: var(--st-color-text-tertiary); }
:host([disabled]) .box, :host([disabled]:hover) .box { border-color: var(--st-color-border-default); }
:host([disabled][checked]) .box, :host([disabled][mixed]) .box { background: var(--st-color-border-default); border-color: var(--st-color-border-default); }
@media (forced-colors: active) {
  :host([checked]) .box, :host([mixed]) .box { background: Highlight; border-color: Highlight; forced-color-adjust: none; }
  svg { stroke: HighlightText; }
  :host([disabled]) { color: GrayText; }
  :host([disabled]) .box { border-color: GrayText; }
  :host([disabled][checked]) .box, :host([disabled][mixed]) .box { background: GrayText; border-color: GrayText; }
  :host(:focus-visible) { outline-color: Highlight; }
}
`

const CHECKBOX_TEMPLATE = document.createElement('template')
CHECKBOX_TEMPLATE.innerHTML =
  '<span class="box content" part="box"><svg viewBox="0 0 12 12" aria-hidden="true"><path class="check" d="M2.5 6.2 5 8.6 9.5 3.6"/><path class="dash" d="M3 6h6"/></svg></span><span class="label" part="label"><slot></slot></span>'

/**
 * A control whose role, state and tab stop sit on the element itself, so its own text names it:
 * the checkbox and the switch. Space toggles it; `toggleKeys` adds others.
 */
export class ToggleControl extends KitControl {
  static observedAttributes = ['disabled', 'reason', 'title', 'checked', 'mixed']
  static properties = ['disabled', 'reason', 'checked']
  // The element itself takes the focus and the keys.
  static delegatesFocus = false
  /** The ARIA role the element takes. */
  static role = 'checkbox'
  /** @type {string[]} */
  static toggleKeys = [' ']

  /** Whether it is on. */
  get checked() {
    return this.hasAttribute('checked')
  }
  set checked(value) {
    this.toggleAttribute('checked', !!value)
    this.removeAttribute('mixed')
  }

  subscribe() {
    this.listen(this, 'click', () => this.#toggle())
    const ctor = /** @type {typeof ToggleControl} */ (this.constructor)
    // A held key toggles once: its repeats are taken but change nothing.
    const toggle = (/** @type {KeyboardEvent} */ event) => {
      if (!event.repeat) this.#toggle()
    }
    this.keys(this, Object.fromEntries(ctor.toggleKeys.map(key => [key, toggle])))
    return []
  }

  update() {
    const ctor = /** @type {typeof ToggleControl} */ (this.constructor)
    this.setAttribute('role', ctor.role)
    if (!this.hasAttribute('tabindex')) this.tabIndex = 0
    this.setAttribute('aria-checked', this.hasAttribute('mixed') ? 'mixed' : String(this.checked))
    this.showDisabled(this)
  }

  /** Toggles it; a mixed one becomes checked first, as the WAI-ARIA checkbox pattern has it. */
  #toggle() {
    if (this.disabled) return
    this.checked = this.hasAttribute('mixed') || !this.checked
    this.changed(this.checked)
  }
}

export class StrataCheckbox extends ToggleControl {
  static css = CHECKBOX_CSS
  static template = CHECKBOX_TEMPLATE
}

define('strata-checkbox', StrataCheckbox)
