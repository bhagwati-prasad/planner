// @ts-check
// Browser-side scenes for kit-select.spec.js (tasks 0515a to 0515d, ADR 0031), shown in the element
// harness's host and laid out by a stylesheet the document adopts (no style attributes, for the
// strict CSP).
import { make } from './kit-fixtures.js'

const SCENE_CSS = `
.sheet { display: grid; gap: 12px; padding: 48px 16px 16px; justify-items: start; }
.row { display: flex; align-items: center; gap: 8px; }
.row-label { width: 96px; font: var(--st-type-small); color: var(--st-color-text-secondary); }
.selects { display: grid; grid-template-columns: repeat(3, 200px); gap: 16px; padding: 16px; align-items: start; }
.selects strata-select { width: 200px; }
.low { margin-top: 360px; padding-inline: 16px; }
.low strata-select { width: 200px; }
.units { display: grid; grid-template-columns: repeat(3, 200px); gap: 16px; padding: 16px; align-items: start; }
#after { display: block; margin: 400px 16px 0; }
#host button { min-width: 32px; min-height: 28px; padding: 0 var(--st-space-4); border: var(--st-stroke-control) solid var(--st-color-border-control); border-radius: var(--st-radius-sm); background: var(--st-color-bg-surface); color: var(--st-color-text-primary); font: var(--st-type-label); }
`

/** Adopts the scenes' stylesheet once. */
function adopt() {
  const marked = /** @type {any} */ (document)
  if (marked.selectSheet) return
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(SCENE_CSS)
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  marked.selectSheet = sheet
}

/** @param {...Node} children */
function show(...children) {
  adopt()
  const host = /** @type {HTMLElement} */ (document.getElementById('host'))
  host.replaceChildren(...children)
}

/** @param {string} label @param {...Node} children */
const row = (label, ...children) =>
  make('div', { class: 'row' }, make('span', { class: 'row-label' }, label), ...children)

/**
 * Every icon button look: each variant at each size, then pressed, disabled, and pressed and
 * disabled; the first button has a shortcut, for a shown tooltip.
 */
export function iconButtons() {
  /** @param {string|null} variant */
  const variantRow = variant => {
    /** @param {Record<string, string>} attrs */
    const button = attrs =>
      make('strata-icon-button', {
        icon: 'search',
        label: 'Search',
        ...(variant ? { variant } : {}),
        ...attrs,
      })
    const toggles =
      variant === 'primary'
        ? []
        : [
            button({ icon: 'check', label: 'Pin', toggle: '', pressed: '' }),
            button({
              icon: 'close',
              label: 'Close panel',
              disabled: '',
              reason: 'Nothing to close',
            }),
            button({
              icon: 'check',
              label: 'Pin',
              toggle: '',
              pressed: '',
              disabled: '',
              reason: 'Nothing to pin',
            }),
          ]
    return row(
      variant ?? 'ghost',
      button({ size: 'sm' }),
      button(variant ? {} : { id: 'search', shortcut: 'Ctrl+F' }),
      button({ size: 'lg' }),
      ...toggles
    )
  }
  show(
    make(
      'div',
      { class: 'sheet', id: 'icon-buttons' },
      variantRow(null),
      variantRow('secondary'),
      variantRow('primary')
    )
  )
}

/**
 * The icon button's behaviours, in tab order: one with a shortcut, a toggle, a disabled one with a
 * shortcut, a pressed and disabled toggle, and one the page gave a tooltip of its own. Clicks that
 * reach the document are recorded in `window.clicks` by the host's id.
 */
export function iconButtonCases() {
  show(
    make(
      'div',
      { class: 'row' },
      make('strata-icon-button', {
        id: 'search',
        icon: 'search',
        label: 'Search',
        shortcut: 'Ctrl+F',
      }),
      make('strata-icon-button', { id: 'pin', icon: 'check', label: 'Pin', toggle: '' }),
      make('strata-icon-button', {
        id: 'closer',
        icon: 'close',
        label: 'Close panel',
        shortcut: 'Ctrl+Shift+E',
        disabled: '',
        reason: 'Nothing to close',
      }),
      make('strata-icon-button', {
        id: 'locked',
        icon: 'check',
        label: 'Lock',
        toggle: '',
        pressed: '',
        disabled: '',
        reason: 'Locked by the owner',
      }),
      make('strata-icon-button', {
        id: 'info',
        icon: 'info',
        label: 'Details',
        shortcut: 'Ctrl+I',
      }),
      make('strata-tooltip', { for: 'info' }, 'Show the details panel')
    )
  )
  const w = /** @type {any} */ (window)
  w.clicks = []
  if (!w.clicksRecorded)
    document.addEventListener('click', event => {
      const target = /** @type {Element} */ (event.target)
      w.clicks.push(target.id)
    })
  w.clicksRecorded = true
}

/**
 * Two ghost icon buttons, one spelled `variant="ghost"` and one by default, each the trigger of a
 * popover, and two disabled controls a page gave a label tooltip.
 */
export function triggersAndLabels() {
  show(
    make(
      'div',
      { class: 'row' },
      make('strata-icon-button', {
        id: 'explicit',
        icon: 'search',
        label: 'Explicit',
        variant: 'ghost',
      }),
      make(
        'strata-popover',
        { for: 'explicit', label: 'Explicit options' },
        make('button', {}, 'One')
      ),
      make('strata-icon-button', { id: 'implicit', icon: 'search', label: 'Implicit' }),
      make(
        'strata-popover',
        { for: 'implicit', label: 'Implicit options' },
        make('button', {}, 'Two')
      ),
      make('strata-button', { id: 'run', disabled: '', reason: 'Nothing to run yet' }, 'Run'),
      make('strata-tooltip', { for: 'run', type: 'label', shortcut: 'F5' }, 'Run'),
      make('strata-icon-button', {
        id: 'undo',
        icon: 'close',
        label: 'Undo',
        shortcut: 'Ctrl+Z',
        disabled: '',
        reason: 'Nothing to undo',
      }),
      make('strata-tooltip', { for: 'undo', type: 'label', shortcut: 'Ctrl+Z' }, 'Undo')
    )
  )
}

/** The distribution kinds, with icons, descriptions, groups and a disabled option. */
export const KINDS = Object.freeze([
  {
    value: 'constant',
    label: 'Constant',
    icon: 'success',
    group: 'Simple',
    description: 'one value',
  },
  {
    value: 'uniform',
    label: 'Uniform',
    icon: 'search',
    group: 'Simple',
    description: 'min to max',
  },
  {
    value: 'normal',
    label: 'Normal',
    icon: 'info',
    group: 'Shaped',
    description: 'mean and spread',
  },
  {
    value: 'lognormal',
    label: 'Lognormal',
    icon: 'info',
    group: 'Shaped',
    description: 'median and p99',
  },
  {
    value: 'empirical',
    label: 'Empirical',
    icon: 'warning',
    group: 'Shaped',
    disabled: true,
    reason: 'Import samples first',
  },
])

/**
 * A select, typed so its properties can be set.
 * @param {Record<string, string>} attrs @param {...Node} children
 * @returns {any}
 */
const select = (attrs, ...children) => make('strata-select', attrs, ...children)

/**
 * The selects, in tab order: a single select from an `options` property, with icons,
 * descriptions, groups and a disabled option; one from `<option>` children; one empty with a
 * placeholder; a disabled one; and a multiple one. Then a plain button, to tab to.
 */
export function selects() {
  const kind = select({ id: 'kind', label: 'Distribution kind', value: 'lognormal' })
  kind.options = KINDS
  /** @param {string} value @param {string} label @param {Record<string, string>} [attrs] */
  const option = (value, label, attrs = {}) => make('option', { value, ...attrs }, label)
  const step = select(
    { id: 'step', label: 'Step unit', value: 'event' },
    option('event', 'Event'),
    option('hop', 'Hop'),
    option('followed', 'Followed hop', { disabled: '', 'data-reason': 'Follow a request first' }),
    option('method', 'Method call'),
    option('time', 'Time')
  )
  const empty = select({ id: 'empty', label: 'Kind', placeholder: 'Mixed' })
  empty.options = KINDS.slice(0, 4)
  const off = select({
    id: 'off',
    label: 'Scope',
    value: 'all',
    disabled: '',
    reason: 'Pause the run first',
  })
  off.options = [{ value: 'all', label: 'Whole system' }]
  const tags = select({ id: 'tags', label: 'Tags', multiple: '' })
  tags.options = [
    { value: 'api', label: 'API' },
    { value: 'db', label: 'Database' },
    { value: 'queue', label: 'Queue' },
    { value: 'cache', label: 'Cache', disabled: true, reason: 'No caches yet' },
  ]
  tags.value = ['db', 'api']
  show(
    make('div', { class: 'selects', id: 'selects' }, kind, step, empty, off, tags),
    make('button', { id: 'after', type: 'button' }, 'After')
  )
  const w = /** @type {any} */ (window)
  w.log = []
  w.keysSeen = []
  if (!w.selectsRecorded) {
    document.addEventListener('strata:value-changed', event => {
      const target = /** @type {any} */ (event.target)
      const { value } = /** @type {CustomEvent} */ (event).detail
      w.log.push({ id: target.id, value, open: target.open })
    })
    document.addEventListener('keydown', event => w.keysSeen.push(event.key))
  }
  w.selectsRecorded = true
}

/** A select inside a popover, opened from a button. */
export function selectInPopover() {
  const inner = select({ id: 'inner', label: 'Seed source', value: 'fixed' })
  inner.options = [
    { value: 'fixed', label: 'Fixed' },
    { value: 'random', label: 'Random' },
    { value: 'clock', label: 'Clock' },
  ]
  show(
    make(
      'div',
      { class: 'row' },
      make('button', { id: 'options', type: 'button' }, 'Options'),
      make('strata-popover', { for: 'options', label: 'Run options' }, inner)
    )
  )
}

/** A select with 30 options, low on the page, where a full-length list would not fit below. */
export function longSelect() {
  const long = select({ id: 'long', label: 'Component', value: 'c1' })
  long.options = Array.from({ length: 30 }, (_, i) => ({
    value: `c${i + 1}`,
    label: `Component ${i + 1}`,
  }))
  show(make('div', { class: 'low' }, long))
}

/**
 * One select, `#custom`, with the options and attributes a test gives, and the scene's recorders.
 * @param {any[]} options @param {Record<string, string>} [attrs]
 */
export function customSelect(options, attrs = {}) {
  const custom = select({ id: 'custom', label: 'Custom', ...attrs })
  custom.options = options
  show(make('div', { class: 'selects', id: 'selects' }, custom))
  const w = /** @type {any} */ (window)
  w.keysSeen = []
  if (!w.customKeys) document.addEventListener('keydown', event => w.keysSeen.push(event.key))
  w.customKeys = true
}

/**
 * Unit inputs, in tab order: a duration and a size with dropdowns, a rate in its own noun, a percent
 * with no alternatives, a disabled duration, one limited by a `units` attribute, and a slider whose
 * exact field offers none. `window.units` records each `strata:unit-changed` and
 * `window.values` each `strata:value-changed`, by the field's label.
 */
export function unitInputs() {
  /** @param {Record<string, string>} attrs */
  const field = attrs => make('strata-unit-input', attrs)
  show(
    make(
      'div',
      { class: 'units', id: 'units' },
      field({ id: 'timeout', label: 'Timeout', quantity: 'duration', unit: 'ms', value: '2000' }),
      field({ id: 'payload', label: 'Payload', quantity: 'size', unit: 'KB', value: '512000' }),
      field({ id: 'rate', label: 'Arrivals', quantity: 'rate', unit: 'req/s', value: '850' }),
      field({ id: 'share', label: 'Share', quantity: 'percent', unit: '%', value: '0.57' }),
      field({
        id: 'latency',
        label: 'Latency',
        quantity: 'duration',
        unit: 'ms',
        value: '40',
        disabled: '',
        reason: 'Rolled up from inside the system',
      }),
      field({
        id: 'window',
        label: 'Window',
        quantity: 'duration',
        unit: 's',
        value: '60000',
        units: 's min',
      }),
      make('strata-slider', {
        id: 'slider',
        label: 'Delay',
        quantity: 'duration',
        unit: 'ms',
        min: '0',
        max: '5000',
        value: '2000',
      })
    )
  )
  const w = /** @type {any} */ (window)
  w.units = []
  w.values = []
  if (!w.unitsRecorded) {
    document.addEventListener('strata:unit-changed', event => {
      const target = /** @type {Element} */ (event.target)
      w.units.push([target.getAttribute('label'), /** @type {CustomEvent} */ (event).detail.unit])
    })
    document.addEventListener('strata:value-changed', event => {
      const target = /** @type {Element} */ (event.target)
      w.values.push([target.getAttribute('label'), /** @type {CustomEvent} */ (event).detail.value])
    })
  }
  w.unitsRecorded = true
}
