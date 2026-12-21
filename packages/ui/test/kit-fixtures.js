// @ts-check
// Browser-side helpers for kit-controls.spec.js (task 0503): each control's gallery of variants
// and states, built from attributes and text alone, as a page would write them.

/** The controls task 0503 adds, in the order the gallery shows them. */
export const CONTROLS = Object.freeze([
  'strata-button',
  'strata-input',
  'strata-unit-input',
  'strata-checkbox',
  'strata-switch',
  'strata-segmented',
  'strata-slider',
])

/**
 * Makes an element from a tag, attributes and child text or nodes.
 * @param {string} tag
 * @param {Record<string, string>} [attrs]
 * @param {...(string|Node)} children
 * @returns {HTMLElement}
 */
export function make(tag, attrs = {}, ...children) {
  const el = document.createElement(tag)
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value)
  el.append(...children)
  return el
}

/** @param {string} value @param {string} label */
const option = (value, label) => make('option', { value }, label)

/**
 * The variants and states of one control, each in its own row.
 * @param {string} tag
 * @returns {HTMLElement[]}
 */
export function variants(tag) {
  switch (tag) {
    case 'strata-button':
      return [
        make(tag, { variant: 'primary' }, 'Run scenario'),
        make(tag, { variant: 'secondary' }, 'Add component'),
        make(tag, { variant: 'ghost' }, 'Cancel'),
        make(tag, { variant: 'danger' }, 'Delete system'),
        make(tag, { size: 'sm' }, 'Small'),
        make(tag, { size: 'lg', variant: 'primary' }, 'Large'),
        make(tag, { variant: 'primary', disabled: '', reason: 'Nothing to run yet' }, 'Run'),
      ]
    case 'strata-input':
      return [
        make(tag, { label: 'Name', value: 'Orders API' }),
        make(tag, { label: 'Search', type: 'search', placeholder: 'Search components' }),
        make(tag, { label: 'Replicas', type: 'number', value: '3', unit: 'pods' }),
        make(tag, {
          label: 'Region',
          value: 'eu west',
          error: 'Use a region id, such as eu-west-1',
        }),
        make(tag, { label: 'Owner', value: 'Platform', disabled: '', reason: 'Read-only system' }),
      ]
    case 'strata-unit-input':
      return [
        make(tag, { label: 'Timeout', quantity: 'duration', unit: 'ms', value: '500' }),
        make(tag, { label: 'Payload', quantity: 'size', unit: 'KB', value: '512000' }),
        make(tag, {
          label: 'Latency',
          quantity: 'duration',
          unit: 'ms',
          value: '40',
          disabled: '',
          reason: 'Rolled up from inside the system',
        }),
      ]
    case 'strata-checkbox':
      return [
        make(tag, {}, 'Cache responses'),
        make(tag, { checked: '' }, 'Retry on failure'),
        make(tag, { mixed: '' }, 'Encrypt (some selected)'),
        make(tag, { disabled: '', reason: 'Needs a database' }, 'Replicate'),
      ]
    case 'strata-switch':
      return [
        make(tag, {}, 'Show grid'),
        make(tag, { checked: '' }, 'Snap to grid'),
        make(tag, { disabled: '', reason: 'Only while paused' }, 'Follow request'),
      ]
    case 'strata-segmented':
      return [
        make(
          tag,
          { label: 'View', value: 'logical' },
          option('logical', 'Logical'),
          option('deployment', 'Deployment'),
          option('data-flow', 'Data flow')
        ),
        make(
          tag,
          { label: 'Speed', value: '1' },
          option('0.1', '0.1×'),
          option('1', '1×'),
          option('10', '10×'),
          option('max', 'Max')
        ),
      ]
    case 'strata-slider':
      return [
        make(tag, {
          label: 'Timeout',
          quantity: 'duration',
          unit: 'ms',
          min: '0',
          max: '1000',
          step: '10',
          value: '250',
        }),
        make(tag, { label: 'Replicas', min: '0', max: '10', step: '1', value: '3', ticks: '' }),
      ]
    default:
      throw new Error(`No gallery for ${tag}`)
  }
}

/**
 * Shows one control's gallery, or every control's, in the harness's host.
 * @param {string} [tag]
 * @returns {HTMLElement} the gallery
 */
export function gallery(tag) {
  const host = /** @type {HTMLElement} */ (document.getElementById('host'))
  const shown = make('div', { class: 'gallery' })
  for (const each of tag ? [tag] : CONTROLS)
    for (const el of variants(each)) shown.append(make('div', { class: 'row' }, el))
  host.replaceChildren(shown)
  return shown
}
