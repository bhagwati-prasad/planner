// @ts-check
/**
 * <strata-button> (design system §7, ADR 0028): primary, secondary (the default), ghost or danger,
 * 24, 28 (the default) or 32 px high. Its label is its text, a verb such as "Run scenario".
 * Enter and Space press it, as any button; disabled, it stays focusable, says why in its tooltip
 * and does nothing when pressed.
 *
 *   <strata-button variant="primary">Run scenario</strata-button>
 *   <strata-button disabled reason="Nothing to run yet">Run</strata-button>
 */
import { define } from '../base.js'
import { KitControl } from './control.js'

/** The button's styles, which <strata-icon-button> builds on. */
export const BUTTON_CSS = `
button { display: inline-flex; align-items: center; justify-content: center; gap: var(--st-space-3); height: var(--st-control-standard); padding: 0 var(--st-space-5); margin: 0; border-radius: var(--st-radius-sm); border: var(--st-stroke-control) solid var(--st-color-border-control); background: var(--st-color-bg-surface); color: var(--st-color-text-primary); font: var(--st-type-label); white-space: nowrap; cursor: pointer; transition: background-color var(--st-duration-fast) var(--st-ease-standard), border-color var(--st-duration-fast) var(--st-ease-standard); }
:host([size="sm"]) button { height: var(--st-control-compact); padding: 0 var(--st-space-4); }
:host([size="lg"]) button { height: var(--st-control-large); padding: 0 var(--st-space-6); }
button:hover { border-color: var(--st-color-border-strong); }
button:active { background: var(--st-color-bg-subtle); }
:host([variant="primary"]) button { background: var(--st-color-accent); border-color: var(--st-color-accent); color: var(--st-color-text-on-accent); }
:host([variant="primary"]) button:hover, :host([variant="primary"]) button:active { background: var(--st-color-accent-hover); border-color: var(--st-color-accent-hover); }
:host([variant="ghost"]) button { background: transparent; border-color: transparent; }
:host([variant="ghost"]) button:hover, :host([variant="ghost"]) button:active { background: var(--st-color-bg-subtle); }
:host([variant="danger"]) button { background: var(--st-color-danger-text); border-color: var(--st-color-danger-text); color: var(--st-color-text-on-accent); }
:host([variant="danger"]) button:hover, :host([variant="danger"]) button:active { background: var(--st-color-danger-hover); border-color: var(--st-color-danger-hover); }
:host([disabled]) button, :host([disabled]) button:hover, :host([disabled]) button:active { background: var(--st-color-bg-surface); border-color: var(--st-color-border-default); color: var(--st-color-text-tertiary); cursor: default; }
:host([disabled][variant="ghost"]) button { background: transparent; border-color: transparent; }
@media (forced-colors: active) { :host([disabled]) button, :host([disabled]) button:hover { color: GrayText; border-color: GrayText; } }
`

const BUTTON_TEMPLATE = document.createElement('template')
BUTTON_TEMPLATE.innerHTML =
  '<button class="content" part="button" type="button"><slot></slot></button>'

export class StrataButton extends KitControl {
  static css = BUTTON_CSS
  static template = BUTTON_TEMPLATE
  static observedAttributes = ['disabled', 'reason', 'title', 'variant', 'size']

  subscribe() {
    const button = this.content
    // Disabled, a press goes no further than the control, on the button or on its reason's
    // tooltip, so the page's listeners never see it.
    this.listen(/** @type {ShadowRoot} */ (this.shadowRoot), 'click', event => {
      if (!this.disabled) return
      event.preventDefault()
      event.stopImmediatePropagation()
    })
    // The button presses itself on Enter and Space, as every engine's button does; the keys stop
    // here so the app's shortcuts never see them.
    this.listen(button, 'keydown', (/** @type {KeyboardEvent} */ event) => {
      if (event.key === 'Enter' || event.key === ' ') event.stopPropagation()
    })
    return []
  }

  update() {
    this.showDisabled(this.content)
  }
}

define('strata-button', StrataButton)
