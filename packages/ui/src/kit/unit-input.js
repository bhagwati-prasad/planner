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
import { parseQuantity } from '../../../facade/src/index.js'
import { define } from '../elements/base.js'
import { KitControl } from './control.js'
import { FIELD_CSS, FIELD_TEMPLATE } from './input.js'

/** A number as people write it, with digit grouping: 2000 is "2,000". */
const NUMBER = new Intl.NumberFormat('en', { maximumFractionDigits: 6 })

/** A bare number, possibly with digit grouping, such as "2,000" or "-0.5". */
const BARE = /^[-+]?(\d{1,3}(,\d{3})+|\d*)(\.\d+)?$/

export class StrataUnitInput extends KitControl {
  static css = FIELD_CSS
  static template = FIELD_TEMPLATE
  static observedAttributes = [
    'disabled',
    'reason',
    'label',
    'quantity',
    'unit',
    'value',
    'min',
    'max',
  ]

  /** @type {HTMLInputElement} */
  #input
  #value = 0
  /** @type {string} what was typed and could not be read, or '' */
  #refused = ''

  constructor() {
    super()
    this.#input = /** @type {HTMLInputElement} */ (this.content.querySelector('input'))
  }

  /** The canonical value, such as milliseconds for a duration. Setting it reports nothing. */
  get value() {
    return this.#value
  }
  set value(value) {
    this.#value = this.#clamp(Number(value) || 0)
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
    this.listen(this.#input, 'change', () => this.#commit(this.#input.value))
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
    if (!this.#refused) input.value = this.format(this.#value)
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

  /** How many canonical units one of the field's unit is: 1 for ms, 1000 for s in a duration. */
  get #factor() {
    const quantity = this.getAttribute('quantity')
    if (!quantity || !this.#unit) return 1
    const one = parseQuantity(quantity, `1 ${this.#unit}`)
    return one.ok && typeof one.value === 'number' && one.value > 0 ? one.value : 1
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
   * Reads what was typed: a bare number in the field's unit, or a quantity with its own unit.
   * @param {string} text
   * @returns {number|undefined}
   */
  #read(text) {
    const typed = text.trim()
    if (BARE.test(typed) && /\d/.test(typed)) return Number(typed.replace(/,/g, '')) * this.#factor
    const quantity = this.getAttribute('quantity')
    if (!quantity) return undefined
    const read = parseQuantity(quantity, typed.replace(/(\d),(?=\d{3}\b)/g, '$1'))
    return read.ok && typeof read.value === 'number' ? read.value : undefined
  }

  /** @param {string} text */
  #commit(text) {
    if (this.disabled) return
    const value = this.#read(text)
    if (value === undefined) {
      this.#refused = text.trim()
      this.update()
      return
    }
    this.#set(value)
  }

  /** @param {number} units  how many of the field's unit to add */
  #step(units) {
    if (this.disabled) return
    this.#set(this.#value + units * this.#factor)
  }

  /** @param {number} value */
  #set(value) {
    const next = this.#clamp(value)
    const changed = next !== this.#value
    this.#value = next
    this.#refused = ''
    this.update()
    if (changed) this.changed(next)
  }
}

define('strata-unit-input', StrataUnitInput)
