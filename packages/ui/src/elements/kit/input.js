// @ts-check
/**
 * <strata-input> (design system §7, ADR 0028): a text, number or search field, 28 px high, named
 * by its `label`, with an optional unit inside on the right and an `error` message below. It
 * reports the value it commits, on Enter or when it loses focus, as `strata:value-changed`.
 *
 *   <strata-input label="Name" value="Orders API"></strata-input>
 *   <strata-input label="Replicas" type="number" value="3" unit="pods"></strata-input>
 */
import { define } from '../base.js'
import { KitControl } from './control.js'

/** The field every text control shares: the input's look, its unit and its message. */
export const FIELD_CSS = `
:host { display: inline-flex; flex-direction: column; gap: var(--st-space-1); min-width: 160px; }
.field { display: flex; align-items: center; gap: var(--st-space-3); height: var(--st-control-standard); padding: 0 var(--st-space-4); background: var(--st-color-bg-surface); border: var(--st-stroke-control) solid var(--st-color-border-control); border-radius: var(--st-radius-sm); transition: border-color var(--st-duration-fast) var(--st-ease-standard); }
.field:hover { border-color: var(--st-color-border-strong); }
.field:focus-within { outline: var(--st-stroke-focus) solid var(--st-color-focus); outline-offset: var(--st-space-1); }
input { flex: 1; min-width: 0; margin: 0; padding: 0; border: 0; background: transparent; color: var(--st-color-text-primary); font: var(--st-type-body); }
input:focus-visible { outline: none; }
input::placeholder { color: var(--st-color-text-tertiary); opacity: 1; }
input[type="number"] { appearance: textfield; }
input::-webkit-inner-spin-button, input::-webkit-outer-spin-button { appearance: none; margin: 0; }
.numeric input { text-align: right; font-variant-numeric: tabular-nums; }
.unit { color: var(--st-color-text-tertiary); font: var(--st-type-label); }
.unit:empty { display: none; }
.message { margin: 0; color: var(--st-color-danger-text); font: var(--st-type-label); }
.message:empty { display: none; }
.invalid .field { border-color: var(--st-color-danger-text); }
:host([disabled]) .field, :host([disabled]) .field:hover { border-color: var(--st-color-border-default); }
:host([disabled]) input, :host([disabled]) .unit { color: var(--st-color-text-tertiary); }
@media (forced-colors: active) { :host([disabled]) .field { border-color: GrayText; } :host([disabled]) input, :host([disabled]) .unit { color: GrayText; } }
`

/** The field's markup: the input, its unit and its message, which describe it. */
export const FIELD_TEMPLATE = document.createElement('template')
FIELD_TEMPLATE.innerHTML =
  '<div class="content" part="content"><div class="field" part="field"><input part="input" aria-describedby="unit message"><span class="unit" id="unit" part="unit"></span></div><p class="message" id="message" part="message" aria-live="polite"></p></div>'

export class StrataInput extends KitControl {
  static css = FIELD_CSS
  static template = FIELD_TEMPLATE
  static observedAttributes = [
    'disabled',
    'reason',
    'title',
    'label',
    'type',
    'placeholder',
    'unit',
    'error',
    'value',
    'min',
    'max',
    'step',
  ]
  static properties = ['disabled', 'reason', 'value']

  /** @type {HTMLInputElement} */
  #input
  /** The value last committed, so a commit that changes nothing reports nothing. */
  #committed = ''

  constructor() {
    super()
    this.#input = /** @type {HTMLInputElement} */ (this.content.querySelector('input'))
  }

  /** The text in the field. Setting it reports nothing. */
  get value() {
    return this.#input.value
  }
  set value(value) {
    this.#input.value = String(value ?? '')
    this.#committed = this.#input.value
  }

  /**
   * @param {string} name @param {string|null} old @param {string|null} value
   */
  attributeChangedCallback(name, old, value) {
    if (name === 'value') this.value = value ?? ''
    super.attributeChangedCallback(name, old, value)
  }

  subscribe() {
    // A blur commits what changed since the last commit, even text given back after an Enter,
    // which the native change event would miss.
    this.listen(this.#input, 'blur', () => this.#commit())
    this.keys(this.#input, { Enter: () => this.#commit() })
    return []
  }

  update() {
    const input = this.#input
    const type = this.getAttribute('type')
    input.type = type === 'number' || type === 'search' ? type : 'text'
    input.setAttribute('aria-label', this.getAttribute('label') ?? '')
    input.placeholder = this.getAttribute('placeholder') ?? ''
    for (const name of ['min', 'max', 'step']) {
      const value = input.type === 'number' ? this.getAttribute(name) : null
      if (value === null) input.removeAttribute(name)
      else input.setAttribute(name, value)
    }
    input.readOnly = this.disabled
    this.showDisabled(input)
    const error = this.getAttribute('error') ?? ''
    input.setAttribute('aria-invalid', String(!!error))
    this.content.classList.toggle('invalid', !!error)
    this.content.classList.toggle('numeric', input.type === 'number')
    const unit = /** @type {HTMLElement} */ (this.content.querySelector('.unit'))
    unit.textContent = this.getAttribute('unit') ?? ''
    const message = /** @type {HTMLElement} */ (this.content.querySelector('.message'))
    message.textContent = error
  }

  /** Reports the field's text if it changed since the last commit. */
  #commit() {
    if (this.disabled || this.#input.value === this.#committed) return
    this.#committed = this.#input.value
    this.changed(this.#committed)
  }
}

define('strata-input', StrataInput)
