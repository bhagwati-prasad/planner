// @ts-check
/**
 * <strata-icon-button> (task 0515a, design system §7, ADR 0031): a square button showing one of
 * 0514's icons. Its `label` is required: it is the button's accessible name and the text of the
 * button's own tooltip, which shows the `shortcut` beside it and describes nothing (`type="label"`),
 * so a reader hears "Search, button, Ctrl+F" rather than the label twice. Its description is the
 * shortcut, or the reason and the shortcut when it is disabled, and a disabled button's own tooltip
 * shows the reason with the shortcut. A tooltip the page gives it replaces its own and is its
 * description, as on every kit control (ADR 0029).
 *
 * It is ghost by default, or `variant="secondary"`, or `primary` for the run bar's Play, and 24, 28
 * (the default) or 32 px square with `size` sm, md or lg. With `toggle` it keeps `aria-pressed`: a
 * press flips `pressed` and reports `strata:value-changed`, and pressed shows an accent-subtle fill,
 * an accent icon and a 2 px accent mark, the cue that is not colour. Its label never changes with
 * the state. Changing its icon or label redraws the same button, so focus stays.
 *
 *   <strata-icon-button icon="search" label="Search" shortcut="Ctrl+F"></strata-icon-button>
 *   <strata-icon-button icon="check" label="Pin" toggle pressed></strata-icon-button>
 */
import { define } from '../base.js'
import { displayShortcut } from '../actions.js'
import { BUTTON_CSS, StrataButton } from './button.js'
import { tooltipFor } from './tooltip.js'
import './icon.js'

const ICON_BUTTON_CSS = `${BUTTON_CSS}
button { position: relative; width: var(--st-control-standard); padding: 0; vertical-align: top; }
:host([size="sm"]) button { width: var(--st-control-compact); padding: 0; }
:host([size="lg"]) button { width: var(--st-control-large); padding: 0; }
:host(:not([variant])) button { background: transparent; border-color: transparent; }
:host(:not([variant])) button:is(:hover, :active, [aria-expanded="true"]), :host([variant="ghost"]:not([disabled])) button[aria-expanded="true"] { background: var(--st-color-bg-subtle); }
:host([disabled]:not([variant])) button:is(*, :hover, :active) { background: transparent; border-color: transparent; }
:host([toggle]) [aria-pressed="true"]:is(*, :hover, :active) { background: var(--st-color-accent-subtle); color: var(--st-color-accent); }
:host([toggle]) [aria-pressed="true"]::after { content: ''; position: absolute; inset-inline: calc(var(--st-space-2) - var(--st-stroke-control)); bottom: calc(var(--st-space-1) - var(--st-stroke-control)); border-bottom: var(--st-stroke-focus) solid var(--st-color-accent); }
:host([toggle][disabled]) [aria-pressed="true"]:is(*, :hover, :active) { background: transparent; color: var(--st-color-text-tertiary); }
:host([toggle][disabled][variant="secondary"]) [aria-pressed="true"]:is(*, :hover, :active) { background: var(--st-color-bg-surface); }
:host([toggle][disabled]) [aria-pressed="true"]::after { border-bottom-color: var(--st-color-border-default); }
@media (forced-colors: active) {
  :host([disabled]:is(*, :not([variant]))) button:is(*, :hover, :active) { border-color: GrayText; }
  :host([toggle]) [aria-pressed="true"]:is(*, :hover, :active) { background: Highlight; color: HighlightText; border-color: Highlight; forced-color-adjust: none; }
  :host([toggle]) [aria-pressed="true"]::after { border-bottom-color: HighlightText; }
  :host([toggle][disabled]) [aria-pressed="true"]:is(*, :hover, :active), :host([toggle][disabled][variant]) [aria-pressed="true"]:is(*, :hover, :active) { background: Canvas; color: GrayText; border-color: GrayText; }
  :host([toggle][disabled]) [aria-pressed="true"]::after { border-bottom-color: GrayText; }
}
`

const ICON_BUTTON_TEMPLATE = document.createElement('template')
ICON_BUTTON_TEMPLATE.innerHTML =
  '<button class="content" part="button" type="button"><strata-icon part="icon"></strata-icon></button><span id="description" hidden></span>'

export class StrataIconButton extends StrataButton {
  static css = ICON_BUTTON_CSS
  static template = ICON_BUTTON_TEMPLATE
  static observedAttributes = [
    ...StrataButton.observedAttributes,
    'icon',
    'label',
    'shortcut',
    'toggle',
    'pressed',
  ]
  static properties = [...StrataButton.properties, 'pressed']

  /** @type {import('./tooltip.js').StrataTooltip|null} its own tooltip, showing its label */
  #label = null

  /** Whether a toggle is pressed: reflected as `pressed`, and as `aria-pressed` on its button. */
  get pressed() {
    return this.hasAttribute('pressed')
  }
  set pressed(value) {
    this.toggleAttribute('pressed', !!value)
  }

  /** Its own tooltip, which shows its disabled reason in place of its label, unless the page gave it one. */
  get ownTooltip() {
    return tooltipFor(this) ? null : this.#label
  }

  subscribe() {
    const subscriptions = super.subscribe()
    // A press on its own tooltip, which can be hovered, is not a press on the button: it goes no
    // further than the control, so the page never takes it for one.
    this.listen(/** @type {ShadowRoot} */ (this.shadowRoot), 'click', event => {
      if (!this.#label || !event.composedPath().includes(this.#label)) return
      event.preventDefault()
      event.stopImmediatePropagation()
    })
    // A toggle flips on a press, which Enter and Space give a button; disabled, nothing happens.
    this.listen(this.content, 'click', () => {
      if (this.disabled || !this.hasAttribute('toggle')) return
      this.pressed = !this.pressed
      this.changed(this.pressed)
    })
    return subscriptions
  }

  update() {
    const button = this.content
    const label = this.getAttribute('label') ?? ''
    if (label) button.setAttribute('aria-label', label)
    else button.removeAttribute('aria-label')
    const icon = /** @type {Element} */ (button.querySelector('strata-icon'))
    icon.setAttribute('name', this.getAttribute('icon') ?? '')
    if (this.hasAttribute('toggle')) button.setAttribute('aria-pressed', String(this.pressed))
    else button.removeAttribute('aria-pressed')
    this.#showLabel(button, label)
    this.showDisabled(button)
  }

  /**
   * Shows the label and shortcut in its own tooltip, or takes that tooltip away while the page
   * gives the button one.
   * @param {Element} button @param {string} label
   */
  #showLabel(button, label) {
    if (tooltipFor(this)) {
      this.#label?.remove()
      return
    }
    const tip = (this.#label ??= this.#makeLabel())
    tip.textContent = label
    const shortcut = this.getAttribute('shortcut')
    if (shortcut) tip.setAttribute('shortcut', shortcut)
    else tip.removeAttribute('shortcut')
    if (!tip.isConnected) {
      tip.anchor = button
      this.shadowRoot?.append(tip)
    } else if (tip.anchor !== button) tip.anchor = button
    else tip.update()
  }

  #makeLabel() {
    const tip = /** @type {import('./tooltip.js').StrataTooltip} */ (
      this.ownerDocument.createElement('strata-tooltip')
    )
    tip.setAttribute('type', 'label')
    return tip
  }

  /**
   * Marks the button disabled or not, then describes it: by its shortcut, or its reason and its
   * shortcut, unless the page gave it a tooltip, which describes it instead.
   * @param {Element} part
   */
  showDisabled(part) {
    super.showDisabled(part)
    const description = /** @type {HTMLElement} */ (this.shadowRoot?.getElementById('description'))
    const shortcut = this.getAttribute('shortcut')
    const reason = this.disabled && this.reason !== this.title ? this.reason : ''
    // A label tooltip the page gave it describes nothing, so its own description stays.
    const given = tooltipFor(this)
    const text =
      given && given.getAttribute('type') !== 'label'
        ? ''
        : [reason, shortcut && displayShortcut(shortcut)].filter(Boolean).join(', ')
    description.textContent = text
    if (text) part.setAttribute('aria-describedby', 'description')
    else if (part.getAttribute('aria-describedby') === 'description')
      part.removeAttribute('aria-describedby')
  }
}

define('strata-icon-button', StrataIconButton)
