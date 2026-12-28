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
import { define, fill, h } from '../base.js'
import { KitControl } from './control.js'
import './input.js'
import { NUMBER, unitFactor } from './unit-input.js'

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
@media (forced-colors: active) {
  .track::before { background: CanvasText; forced-color-adjust: none; }
  .fill { background: Highlight; forced-color-adjust: none; }
  .thumb { background: Canvas; border-color: Highlight; forced-color-adjust: none; }
  :host([disabled]) .fill, :host([disabled]) .thumb { border-color: GrayText; background: GrayText; }
}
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
    'title',
    'label',
    'min',
    'max',
    'step',
    'value',
    'quantity',
    'unit',
    'ticks',
  ]
  static properties = ['disabled', 'reason', 'value']

  /** @type {HTMLElement} */
  #thumb
  /** @type {HTMLElement} */
  #track
  /** @type {any} the paired input for exact values: a unit input for a quantity, else a number */
  #exact = null
  /** The value as given or set, before the range in force clamps and snaps it. */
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

  /**
   * The value, within `min` and `max` as they are now, whichever came first. Setting it reports
   * nothing.
   */
  get value() {
    return this.#clamp(this.#value)
  }
  set value(value) {
    this.#value = Number(value) || 0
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
    const by = (/** @type {number} */ steps) => () => this.#set(this.value + steps * this.step)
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
    // The paired input's value is the slider's: it is reported once, as the slider's, and the
    // field then shows the value the slider settled on. An empty or unreadable entry is ignored.
    this.listen(this.content, 'strata:value-changed', (/** @type {CustomEvent} */ event) => {
      if (event.target === this) return
      event.stopPropagation()
      const text = String(event.detail.value).trim()
      if (text !== '' && Number.isFinite(Number(text))) this.#set(Number(text), false)
      this.update()
    })
    return []
  }

  update() {
    const thumb = this.#thumb
    const value = this.value
    thumb.setAttribute('aria-label', this.getAttribute('label') ?? '')
    thumb.setAttribute('aria-valuemin', String(this.min))
    thumb.setAttribute('aria-valuemax', String(this.max))
    thumb.setAttribute('aria-valuenow', String(value))
    thumb.setAttribute('aria-valuetext', this.#text(value))
    this.showDisabled(thumb)
    this.#syncExact(value)
    const span = this.max - this.min
    const at = span > 0 ? ((value - this.min) / span) * 100 : 0
    // Where the thumb sits, in the element's own stylesheet: never a style attribute (eng §11).
    this.sheet.replaceSync(`.fill { width: ${at}%; } .thumb { left: ${at}%; }`)
    // A whole number of steps, allowing for binary rounding (0.3 / 0.1 is 2.9999999999999996).
    const count = Math.floor(span / this.step + 1e-9) + 1
    const ticks = this.hasAttribute('ticks') && count <= MAX_TICKS ? count : 0
    fill(
      /** @type {HTMLElement} */ (this.content.querySelector('.ticks')),
      Array.from({ length: ticks }, () => h('span'))
    )
  }

  /**
   * Keeps the paired input for exact values in step with the slider: a unit input for a quantity
   * and a number input otherwise, made again if `quantity` comes or goes, with the slider's label,
   * unit, range, state and value.
   * @param {number} value
   */
  #syncExact(value) {
    const quantity = this.getAttribute('quantity')
    const tag = quantity ? 'strata-unit-input' : 'strata-input'
    if (this.#exact?.localName !== tag) {
      this.#exact?.remove()
      this.#exact = h(tag)
      const holder = /** @type {HTMLElement} */ (this.content.querySelector('.exact'))
      holder.append(this.#exact)
    }
    const exact = this.#exact
    /** @type {Record<string, string|null>} */
    const attrs = quantity
      ? // The slider sets the value, so its exact field shows one unit and offers no others.
        { quantity, unit: this.getAttribute('unit'), units: '' }
      : { type: 'number', step: String(this.step) }
    Object.assign(attrs, {
      label: this.getAttribute('label') ?? '',
      min: String(this.min),
      max: String(this.max),
      reason: this.getAttribute('reason'),
    })
    for (const [name, v] of Object.entries(attrs))
      if (v === null) exact.removeAttribute(name)
      else if (exact.getAttribute(name) !== v) exact.setAttribute(name, v)
    exact.toggleAttribute('disabled', this.disabled)
    exact.value = quantity ? value : String(value)
  }

  /** The value as words: in the slider's unit for a quantity, as `250 ms`. @param {number} value */
  #text(value) {
    const quantity = this.getAttribute('quantity')
    const unit = this.getAttribute('unit')
    if (!quantity || !unit) return String(value)
    return `${NUMBER.format(value / unitFactor(quantity, unit))} ${unit}`
  }

  /** @param {number} value */
  #clamp(value) {
    return Math.min(this.max, Math.max(this.min, value))
  }

  /** @param {number} value  snapped to the nearest step from min, without binary rounding */
  #snap(value) {
    const steps = Math.round((value - this.min) / this.step)
    return Number((this.min + steps * this.step).toPrecision(12))
  }

  /**
   * Sets the value, snapped to a step unless it is exact, and reports it if it changed.
   * @param {number} value @param {boolean} [snap]
   */
  #set(value, snap = true) {
    if (this.disabled || !Number.isFinite(value)) return
    const next = this.#clamp(snap ? this.#snap(value) : value)
    if (next === this.value) return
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
      // The track takes no focus: the thumb keeps it, so the keys go on moving the slider.
      event.preventDefault()
      start = this.value
      track.setPointerCapture(event.pointerId)
      this.#thumb.focus()
      this.value = valueAt(event)
    })
    this.listen(track, 'pointermove', (/** @type {PointerEvent} */ event) => {
      if (start !== null) this.value = valueAt(event)
    })
    const end = () => {
      if (start !== null && this.value !== start) this.changed(this.value)
      start = null
    }
    this.listen(track, 'pointerup', end)
    this.listen(track, 'pointercancel', end)
  }
}

define('strata-slider', StrataSlider)
