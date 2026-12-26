// @ts-check
/**
 * <strata-unit-input> (design system §7 "Unit input", ADR 0028, eng §8): a number with its unit
 * inside the field. Its `value` is canonical, such as milliseconds for a duration, and it shows
 * that value in its own `unit` with digit grouping: typing `2s` into a millisecond field shows
 * `2,000` and stores 2000. A bare number is in the field's unit; Up and Down step by one of it,
 * Shift by ten. What it cannot read is refused with a message, and the value stays. Choosing
 * another unit from a dropdown is task 0515.
 *
 *   <strata-unit-input label="Timeout" quantity="duration" unit="ms" value="2000"></strata-unit-input>
 */
import { parseQuantity } from '../../../../facade/src/index.js'
import { define } from '../base.js'
import { KitControl } from './control.js'
import { FIELD_CSS, FIELD_TEMPLATE } from './input.js'

/** A number as people write it, with digit grouping: 2000 is "2,000". */
export const NUMBER = new Intl.NumberFormat('en', { maximumFractionDigits: 6 })

/** A bare number, possibly with digit grouping, such as "2,000" or "-0.5". */
const BARE = /^[-+]?(\d{1,3}(,\d{3})+|\d*)(\.\d+)?$/

/**
 * How many canonical units one of a unit is, read by the facade's own parser: 1 for ms and 1000
 * for s in a duration, 1000 for KB in a size, 0.01 for % in a percent. 1 when there is no unit.
 * @param {string|null} quantity @param {string|null} unit
 * @returns {number}
 * @example unitFactor('duration', 's') // 1000
 */
export function unitFactor(quantity, unit) {
  if (!quantity || !unit) return 1
  const one = parseQuantity(quantity, `1 ${unit}`)
  return one.ok && typeof one.value === 'number' && one.value > 0 ? one.value : 1
}

/** A number without binary floating-point noise, such as 14 for 14.000000000000002. */
const clean = (/** @type {number} */ n) => Number(n.toPrecision(12))

export class StrataUnitInput extends KitControl {
  static css = FIELD_CSS
  static template = FIELD_TEMPLATE
  static observedAttributes = [
    'disabled',
    'reason',
    'title',
    'label',
    'quantity',
    'unit',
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
    const next = clean(clean(from / this.#factor) + units)
    const value = this.#read(String(next))
    if (value !== undefined) this.#set(value)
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
