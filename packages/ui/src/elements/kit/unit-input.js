// @ts-check
/**
 * <strata-unit-input> (design system §7 "Unit input", ADR 0028, eng §8): a number with its unit
 * inside the field. Its `value` is canonical, such as milliseconds for a duration, and it shows
 * that value in its own `unit` with digit grouping: typing `2s` into a millisecond field shows
 * `2,000` and stores 2000. A bare number is in the field's unit; Up and Down step by one of it,
 * Shift by ten, in canonical units, so 2,000 ms shown in minutes, plus one, is 62,000 ms. What it
 * cannot read is refused with a message, and the value stays. Numbers keep three significant
 * digits, so a value that is not zero never shows as 0.
 *
 * When its quantity has other units (kit/units.js), its unit is a dropdown, the field's second tab
 * stop, named "Timeout unit" for a Timeout field, with the select's keys (kit/picker.js). Choosing
 * a unit re-expresses the value: 2,000 ms becomes 2 beside s and still stores 2000. It sets
 * `unit` and fires `strata:unit-changed` with `{ unit }`, which owners keep as view state; it never
 * fires `strata:value-changed`. A `units` attribute names the units offered, and `units=""` none.
 * A disabled field shows its unit as plain text (ADR 0031).
 *
 *   <strata-unit-input label="Timeout" quantity="duration" unit="ms" value="2000"></strata-unit-input>
 */
import { parseQuantity, formatQuantity } from '../../../../facade/src/index.js'
import { define } from '../base.js'
import { KitControl } from './control.js'
import { FIELD_CSS } from './input.js'
import { LISTBOX_CSS } from './listbox.js'
import { Picker } from './picker.js'
import { unitFactor, unitsFor } from './units.js'
import './icon.js'

export { unitFactor } from './units.js'

/**
 * A number as people write it, with digit grouping, and at least three significant digits so a
 * value that is not zero never shows as 0: 2000 is "2,000", and 1 ms in hours "0.000000278".
 */
export const NUMBER = new Intl.NumberFormat(
  'en',
  // roundingPriority, in every engine CI runs, is newer than TypeScript's library.
  /** @type {Intl.NumberFormatOptions} */ (
    /** @type {unknown} */ ({
      maximumFractionDigits: 6,
      maximumSignificantDigits: 3,
      roundingPriority: 'morePrecision',
    })
  )
)

const UNIT_CSS = `${FIELD_CSS}
.unit-trigger { display: flex; align-items: center; flex: none; gap: var(--st-space-1); }
.unit-trigger:not([role]):has(> .unit:empty) { display: none; }
.unit-trigger[role="combobox"] { height: var(--st-control-compact); padding: 0 var(--st-space-1) 0 var(--st-space-2); border-radius: var(--st-radius-sm); cursor: default; user-select: none; }
.unit-trigger[role="combobox"] .unit, .unit-chevron { color: var(--st-color-text-secondary); }
.unit-trigger[role="combobox"]:hover :is(.unit, .unit-chevron) { color: var(--st-color-text-primary); }
.field:has([role="combobox"]) { padding-inline-end: var(--st-space-1); }
.field:focus-within { outline: none; }
.field:has(input:focus-visible) { outline: var(--st-stroke-focus) solid var(--st-color-focus); outline-offset: var(--st-space-1); }
.unit-trigger:focus-visible { outline: var(--st-stroke-focus) solid var(--st-color-focus); outline-offset: calc(-1 * var(--st-stroke-focus)); }
@media (forced-colors: active) { .field:has(input:focus-visible), .unit-trigger:focus-visible { outline-color: Highlight; } }
${LISTBOX_CSS}`

/** The field's markup: the input, its unit, which is a dropdown when there are others, and its message. */
const UNIT_TEMPLATE = document.createElement('template')
UNIT_TEMPLATE.innerHTML =
  '<div class="content" part="content"><div class="field" part="field"><input part="input" aria-describedby="unit message"><div class="unit-trigger" part="unit-trigger"><span class="unit" id="unit" part="unit"></span><strata-icon class="unit-chevron" name="chevron-down" hidden></strata-icon></div></div><p class="message" id="message" part="message" aria-live="polite"></p></div>'

/** A bare number, possibly with digit grouping, such as "2,000" or "-0.5". */
const BARE = /^[-+]?(\d{1,3}(,\d{3})+|\d*)(\.\d+)?$/

/**
 * A number without binary floating-point noise, such as 14 for 14.000000000000002, keeping 15
 * significant digits, so a 13-digit size or a step of 1/3600 in a rate is kept.
 */
const clean = (/** @type {number} */ n) => Number(n.toPrecision(15))

export class StrataUnitInput extends KitControl {
  static css = UNIT_CSS
  static template = UNIT_TEMPLATE
  static observedAttributes = [
    'disabled',
    'reason',
    'title',
    'label',
    'quantity',
    'unit',
    'units',
    'value',
    'min',
    'max',
  ]
  static properties = ['disabled', 'reason', 'value']

  /** @type {HTMLInputElement} */
  #input
  /** The value as given or committed, before the range in force clamps it. */
  #value = 0
  /** @type {string} what was typed and could not be read, or '' */
  #refused = ''
  /** @type {Picker|null} the unit's dropdown */
  #picker = null

  constructor() {
    super()
    this.#input = /** @type {HTMLInputElement} */ (this.content.querySelector('input'))
  }

  /**
   * The canonical value, such as milliseconds for a duration, within `min` and `max` as they are
   * now, whichever came first. Setting it reports nothing.
   */
  get value() {
    return this.#clamp(this.#value)
  }
  set value(value) {
    this.#value = Number(value) || 0
    this.#refused = ''
    if (this.isConnected) this.update()
  }

  /**
   * @param {string} name @param {string|null} old @param {string|null} value
   */
  attributeChangedCallback(name, old, value) {
    if (name === 'value') this.value = Number(value ?? 0)
    else super.attributeChangedCallback(name, old, value)
  }

  subscribe() {
    // A blur commits an edit; an Enter or a blur that changes nothing stores nothing.
    this.listen(this.#input, 'blur', () => this.#commit(this.#input.value))
    const step = (/** @type {number} */ by) => () => this.#step(by)
    this.keys(this.#input, {
      Enter: () => this.#commit(this.#input.value),
      ArrowUp: step(1),
      ArrowDown: step(-1),
      'Shift+ArrowUp': step(10),
      'Shift+ArrowDown': step(-10),
    })
    this.#picker ??= new Picker({
      control: this,
      trigger: this.#trigger,
      options: () => this.#unitOptions(),
      chosen: () => Math.max(0, this.#units.indexOf(this.#unit)),
      choose: index => this.#chooseUnit(index),
      enabled: () => this.#pickable,
      align: 'end',
    })
    this.#picker.wire()
    return []
  }

  update() {
    const input = this.#input
    input.inputMode = 'decimal'
    input.setAttribute('aria-label', this.getAttribute('label') ?? '')
    input.readOnly = this.disabled
    this.showDisabled(input)
    input.setAttribute('aria-invalid', String(!!this.#refused))
    this.content.classList.toggle('invalid', !!this.#refused)
    this.content.classList.add('numeric')
    const unit = /** @type {HTMLElement} */ (this.content.querySelector('.unit'))
    unit.textContent = this.#unit
    this.#showUnits()
    const message = /** @type {HTMLElement} */ (this.content.querySelector('.message'))
    message.textContent = this.#refused
      ? `"${this.#refused}" is not a ${this.getAttribute('quantity') ?? 'number'}`
      : ''
    if (!this.#refused) input.value = this.format(this.value)
  }

  /**
   * The canonical value as the field shows it: in the field's unit, with digit grouping.
   * @param {number} value
   * @returns {string}
   * @example unitInput.format(2000) // '2,000' in a millisecond field
   */
  format(value) {
    return NUMBER.format(value / this.#factor)
  }

  get #unit() {
    return this.getAttribute('unit') ?? ''
  }

  /** The unit's wrapper, which is a combobox when there are other units. */
  get #trigger() {
    return /** @type {HTMLElement} */ (this.content.querySelector('.unit-trigger'))
  }

  /** The units offered, smallest first, the field's own among them. */
  get #units() {
    return unitsFor(this.getAttribute('quantity'), this.#unit, this.getAttribute('units'))
  }

  /** Whether the unit is a dropdown: there are other units, and the field is not disabled. */
  get #pickable() {
    return !this.disabled && this.#units.length > 1
  }

  /** Each unit as an option, with the value in that unit as its description. */
  #unitOptions() {
    const quantity = this.getAttribute('quantity')
    return this.#units.map(unit => ({
      value: unit,
      label: unit,
      description: NUMBER.format(this.value / unitFactor(quantity, unit)),
    }))
  }

  /** Makes the unit a combobox when there are other units, and plain text otherwise. */
  #showUnits() {
    const picker = this.#picker
    const trigger = this.#trigger
    const chevron = /** @type {HTMLElement} */ (trigger.querySelector('.unit-chevron'))
    if (!picker) return
    const name = `${this.getAttribute('label') ?? ''} unit`
    const pickable = this.#pickable
    chevron.hidden = !pickable
    if (!pickable) {
      // A unit with focus that stops being a dropdown hands focus to the number, its one stop.
      if (this.shadowRoot?.activeElement === trigger) this.#input.focus({ preventScroll: true })
      picker.hide()
      for (const attr of [
        'role',
        'tabindex',
        'aria-label',
        'aria-haspopup',
        'aria-controls',
        'aria-expanded',
      ])
        trigger.removeAttribute(attr)
      return
    }
    trigger.setAttribute('role', 'combobox')
    trigger.tabIndex = 0
    trigger.setAttribute('aria-label', name)
    trigger.setAttribute('aria-haspopup', 'listbox')
    trigger.setAttribute('aria-controls', 'listbox')
    trigger.setAttribute('aria-expanded', String(picker.open))
    picker.list.label = name
    picker.list.options = this.#unitOptions()
    picker.list.selected = [this.#unit]
  }

  /**
   * Shows the value in another unit: the stored value stays, and owners hear of the unit, as view
   * state, never as a change of value.
   * @param {number} index
   */
  #chooseUnit(index) {
    const unit = this.#units[index]
    this.#picker?.hide()
    if (!unit || unit === this.#unit) return
    this.setAttribute('unit', unit)
    this.dispatchEvent(
      new CustomEvent('strata:unit-changed', { bubbles: true, composed: true, detail: { unit } })
    )
  }

  get #factor() {
    return unitFactor(this.getAttribute('quantity'), this.#unit)
  }

  /** @param {number} value */
  #clamp(value) {
    const min = this.getAttribute('min')
    const max = this.getAttribute('max')
    if (min !== null && value < Number(min)) return Number(min)
    if (max !== null && value > Number(max)) return Number(max)
    return value
  }

  /**
   * Reads a number in the field's unit, or a quantity with a unit of its own, through the facade,
   * which moves the decimal point rather than multiplying, so 57 % is exactly 0.57, and refuses
   * what the quantity cannot hold, such as a negative duration.
   * @param {string} text
   * @returns {number|undefined}
   */
  #read(text) {
    const typed = text.trim().replace(/(\d),(?=\d{3}\b)/g, '$1')
    const quantity = this.getAttribute('quantity')
    const bare = BARE.test(typed) && /\d/.test(typed)
    if (!quantity) return bare ? Number(typed) : undefined
    const read = parseQuantity(quantity, bare && this.#unit ? `${typed} ${this.#unit}` : typed)
    return read.ok && typeof read.value === 'number' ? read.value : undefined
  }

  /** Whether the field holds something other than the value it shows. */
  get #edited() {
    return !!this.#refused || this.#input.value !== this.format(this.value)
  }

  /** @param {string} text */
  #commit(text) {
    if (this.disabled || !this.#edited) return
    const value = this.#read(text)
    if (value === undefined) {
      this.#refused = text.trim()
      this.update()
      return
    }
    this.#set(value)
  }

  /**
   * Steps by whole units of the field, from what is typed if it was edited.
   * @param {number} units
   */
  #step(units) {
    if (this.disabled) return
    const from = this.#edited ? this.#read(this.#input.value) : this.value
    if (from === undefined) {
      this.#refused = this.#input.value.trim()
      this.update()
      return
    }
    // In canonical units, so a step in a coarse unit adds exactly one of it.
    const next = clean(from + units * this.#factor)
    if (this.#holds(next)) this.#set(next)
  }

  /**
   * Whether the quantity can hold a value, as a negative duration it cannot.
   * @param {number} value
   */
  #holds(value) {
    const quantity = this.getAttribute('quantity')
    if (!quantity) return Number.isFinite(value)
    try {
      formatQuantity(quantity, value)
      return true
    } catch {
      return false
    }
  }

  /** @param {number} value */
  #set(value) {
    const before = this.value
    this.#value = value
    this.#refused = ''
    this.update()
    if (this.value !== before) this.changed(this.value)
  }
}

define('strata-unit-input', StrataUnitInput)
