// @ts-check
/**
 * The units a unit input offers (task 0515c, ADR 0031): each quantity's display units, read by the
 * facade's own parser, so the factors here are the ones values are stored with. A duration is in
 * ms, s, min, h or d; a size in B, KB, MB, GB or TB (decimal, eng §8); a rate per second, minute or
 * hour, after the field's noun ("req/min"); a bandwidth in bps, kbps, Mbps or Gbps. Percentages,
 * times and money have one unit each. A field's `units` attribute, of space-separated units,
 * replaces the list; its own unit is always offered, and the list is smallest unit first.
 */
import { parseQuantity } from '../../../../facade/src/index.js'

/** Each quantity's display units, smallest first; a rate's after the field's noun. */
export const DISPLAY_UNITS = Object.freeze({
  duration: Object.freeze(['ms', 's', 'min', 'h', 'd']),
  size: Object.freeze(['B', 'KB', 'MB', 'GB', 'TB']),
  rate: Object.freeze(['/s', '/min', '/h']),
  bandwidth: Object.freeze(['bps', 'kbps', 'Mbps', 'Gbps']),
})

/**
 * How many canonical units one of a unit is, or undefined when the parser cannot read it.
 * @param {string} quantity @param {string} unit
 * @returns {number|undefined}
 */
function factorOf(quantity, unit) {
  const one = parseQuantity(quantity, `1 ${unit}`)
  return one.ok && typeof one.value === 'number' && one.value > 0 ? one.value : undefined
}

/**
 * How many canonical units one of a unit is, read by the facade's own parser: 1 for ms and 1000
 * for s in a duration, 1000 for KB in a size, 0.01 for % in a percent. 1 when there is no unit.
 * @param {string|null} quantity @param {string|null} unit
 * @returns {number}
 * @example unitFactor('duration', 's') // 1000
 */
export function unitFactor(quantity, unit) {
  return (quantity && unit && factorOf(quantity, unit)) || 1
}

/**
 * The units a field offers, smallest first: its quantity's display units, or those its `units`
 * attribute names, that the parser can read, with the field's own unit always among them. Fewer
 * than two means it has no dropdown.
 * @param {string|null} quantity @param {string} unit  the field's own unit
 * @param {string|null} units  the `units` attribute, or null when it has none
 * @returns {string[]}
 * @example unitsFor('rate', 'req/s', null) // ['req/s', 'req/min', 'req/h']
 */
export function unitsFor(quantity, unit, units) {
  if (!unit) return []
  if (!quantity) return [unit]
  const noun = quantity === 'rate' ? unit.slice(0, Math.max(0, unit.indexOf('/'))) : ''
  const listed = /** @type {Record<string, readonly string[]>} */ (DISPLAY_UNITS)[quantity] ?? []
  const named = units === null ? listed.map(each => noun + each) : units.split(/\s+/)
  // A rate is stored per second, so a bigger unit, per minute or per hour, is a smaller factor.
  const size = (/** @type {number} */ factor) => (quantity === 'rate' ? 1 / factor : factor)
  /** @type {Map<string, number>} */
  const read = new Map()
  // Another name for a unit already offered, such as sec beside s, is left out, so the field's own
  // spelling wins.
  for (const each of [unit, ...named]) {
    const factor = each && !read.has(each) ? factorOf(quantity, each) : undefined
    if (factor !== undefined && ![...read.values()].includes(size(factor)))
      read.set(each, size(factor))
  }
  if (!read.has(unit)) return [unit]
  return [...read].sort((a, b) => a[1] - b[1]).map(([each]) => each)
}
