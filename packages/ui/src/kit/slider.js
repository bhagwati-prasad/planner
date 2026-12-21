// @ts-check
/**
 * <strata-slider> (design system §7, ADR 0028): a 2 px track filled to the value, a 12 px thumb
 * with an accent ring, and beside it a unit input (with `quantity` and `unit`) or a number input
 * for exact values. It is a WAI-ARIA slider: the arrows move one `step`, Shift+Arrow and Page Up
 * or Down ten, Home and End the ends. Stepped sliders with `ticks` show a tick per step. Dragging
 * the thumb or clicking the track moves it too, and the change is reported when the drag ends.
 *
 *   <strata-slider label="Timeout" quantity="duration" unit="ms" min="0" max="1000" step="10" value="250"></strata-slider>
 */
import { define, fill, h } from '../elements/base.js'
import { KitControl } from './control.js'
import './input.js'
import './unit-input.js'

const SLIDER_CSS = `
.content { display: inline-flex; align-items: center; gap: var(--st-space-5); }
.track { position: relative; width: 160px; height: var(--st-control-standard); cursor: pointer; touch-action: none; }
.track::before, .fill { content: ''; position: absolute; left: 0; top: 50%; height: 2px; margin-top: -1px; }
.track::before { right: 0; background: var(--st-color-border-control); }
.fill { width: 0; background: var(--st-color-accent); }
.ticks { position: absolute; left: 0; right: 0; top: calc(50% + 4px); display: flex; justify-content: space-between; }
.ticks span { width: 1px; height: 6px; background: var(--st-color-border-control); }
.thumb { position: absolute; top: 50%; left: 0; width: 12px; height: 12px; margin: -6px 0 0 -6px; border-radius: var(--st-radius-full); background: var(--st-color-bg-surface); border: var(--st-stroke-focus) solid var(--st-color-accent); }
.exact > * { min-width: 0; width: 120px; }
:host([disabled]) .track { cursor: default; }
:host([disabled]) .fill { background: var(--st-color-border-default); }
:host([disabled]) .thumb { border-color: var(--st-color-border-default); }
`

const SLIDER_TEMPLATE = document.createElement('template')
SLIDER_TEMPLATE.innerHTML =
  '<div class="content" part="content"><div class="track" part="track"><div class="fill" part="fill"></div><div class="ticks" part="ticks"></div><div class="thumb" role="slider" tabindex="0" part="thumb"></div></div><div class="exact" part="exact"></div></div>'

/** The most ticks a stepped slider shows. */
const MAX_TICKS = 51

export class StrataSlider extends KitControl {
  static css = SLIDER_CSS
  static template = SLIDER_TEMPLATE
  static observedAttributes = [
    'disabled',
    'reason',
    'label',
    'min',
    'max',
    'step',
    'value',
    'quantity',
    'unit',
    'ticks',
  ]

  /** @type {HTMLElement} */
  #thumb
  /** @type {HTMLElement} */
  #track
  /** @type {any} the paired input for exact values, made once */
  #exact = null
  #value = 0

  constructor() {
    super()
    this.#thumb = /** @type {HTMLElement} */ (this.content.querySelector('.thumb'))
    this.#track = /** @type {HTMLElement} */ (this.content.querySelector('.track'))
  }

  get min() {
    return Number(this.getAttribute('min') ?? 0)
  }
  get max() {
    return Number(this.getAttribute('max') ?? 100)
  }
  get step() {
    const step = Number(this.getAttribute('step') ?? 1)
    return step > 0 ? step : 1
  }

  /** The value, within min and max. Setting it reports nothing. */
  get value() {
    return this.#value
  }
  set value(value) {
    this.#value = this.#clamp(Number(value) || 0)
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
    const by = (/** @type {number} */ steps) => () => this.#set(this.#value + steps * this.step)
    const to = (/** @type {'min'|'max'} */ end) => () => this.#set(this[end])
    this.keys(this.#thumb, {
      ArrowRight: by(1),
      ArrowUp: by(1),
      ArrowLeft: by(-1),
      ArrowDown: by(-1),
      'Shift+ArrowRight': by(10),
      'Shift+ArrowUp': by(10),
      'Shift+ArrowLeft': by(-10),
      'Shift+ArrowDown': by(-10),
      PageUp: by(10),
      PageDown: by(-10),
      Home: to('min'),
      End: to('max'),
    })
    this.#drag()
    // The paired input's value is the slider's: it is reported once, as the slider's.
    this.listen(this.content, 'strata:value-changed', (/** @type {CustomEvent} */ event) => {
      if (event.target === this) return
      event.stopPropagation()
      this.#set(Number(event.detail.value), false)
    })
    return []
  }

  update() {
    const thumb = this.#thumb
    const label = this.getAttribute('label') ?? ''
    thumb.setAttribute('aria-label', label)
    thumb.setAttribute('aria-valuemin', String(this.min))
    thumb.setAttribute('aria-valuemax', String(this.max))
    thumb.setAttribute('aria-valuenow', String(this.#value))
    thumb.setAttribute('aria-valuetext', this.#text(this.#value))
    this.showDisabled(thumb)
    const exact = this.#pairedInput()
    exact.toggleAttribute('disabled', this.disabled)
    exact.value = this.#exact?.localName === 'strata-input' ? String(this.#value) : this.#value
    const span = this.max - this.min
    const at = span > 0 ? ((this.#value - this.min) / span) * 100 : 0
    // Where the thumb sits, in the element's own stylesheet: never a style attribute (eng §11).
    this.sheet.replaceSync(`.fill { width: ${at}%; } .thumb { left: ${at}%; }`)
    const count = Math.floor(span / this.step) + 1
    const ticks = this.hasAttribute('ticks') && count <= MAX_TICKS ? count : 0
    fill(
      /** @type {HTMLElement} */ (this.content.querySelector('.ticks')),
      Array.from({ length: ticks }, () => h('span'))
    )
  }

  /** The input for exact values: a unit input for a quantity, a number input otherwise. */
  #pairedInput() {
    if (!this.#exact) {
      const quantity = this.getAttribute('quantity')
      const attrs = { label: this.getAttribute('label') ?? '' }
      this.#exact = quantity
        ? h('strata-unit-input', {
            ...attrs,
            quantity,
            unit: this.getAttribute('unit') ?? '',
            min: String(this.min),
            max: String(this.max),
          })
        : h('strata-input', { ...attrs, type: 'number' })
      const holder = /** @type {HTMLElement} */ (this.content.querySelector('.exact'))
      holder.append(this.#exact)
    }
    return this.#exact
  }

  /** @param {number} value */
  #text(value) {
    const unit = this.getAttribute('unit')
    if (!this.getAttribute('quantity') || !unit) return String(value)
    return `${this.#pairedInput().format(value)} ${unit}`
  }

  /** @param {number} value */
  #clamp(value) {
    return Math.min(this.max, Math.max(this.min, value))
  }

  /** @param {number} value  snapped to the nearest step from min */
  #snap(value) {
    const steps = Math.round((value - this.min) / this.step)
    const decimals = (String(this.step).split('.')[1] ?? '').length
    return Number((this.min + steps * this.step).toFixed(decimals))
  }

  /**
   * Sets the value, snapped to a step unless it is exact, and reports it if it changed.
   * @param {number} value @param {boolean} [snap]
   */
  #set(value, snap = true) {
    if (this.disabled || !Number.isFinite(value)) return
    const next = this.#clamp(snap ? this.#snap(value) : value)
    if (next === this.#value) return
    this.#value = next
    this.update()
    this.changed(next)
  }

  /** Clicking the track or dragging the thumb moves it, and the drag reports once, at its end. */
  #drag() {
    const track = this.#track
    const valueAt = (/** @type {PointerEvent} */ event) => {
      const rect = track.getBoundingClientRect()
      const part = rect.width ? (event.clientX - rect.left) / rect.width : 0
      return this.#snap(this.#clamp(this.min + part * (this.max - this.min)))
    }
    let start = /** @type {number|null} */ (null)
    this.listen(track, 'pointerdown', (/** @type {PointerEvent} */ event) => {
      if (this.disabled || event.button !== 0) return
      start = this.#value
      track.setPointerCapture(event.pointerId)
      this.#thumb.focus()
      this.value = valueAt(event)
    })
    this.listen(track, 'pointermove', (/** @type {PointerEvent} */ event) => {
      if (start !== null) this.value = valueAt(event)
    })
    const end = () => {
      if (start !== null && this.#value !== start) this.changed(this.#value)
      start = null
    }
    this.listen(track, 'pointerup', end)
    this.listen(track, 'pointercancel', end)
  }
}

define('strata-slider', StrataSlider)
