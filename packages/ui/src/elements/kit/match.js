// @ts-check
/**
 * The kit's type-ahead matcher (task 0515b, ADR 0031): which item a typed query lands on, and how a
 * query grows from key to key. Pure, so it is tested in Node, and shared by 0515b's select, 0504c's
 * menus and 0504d's tree. Labels match by prefix, with case and accents folded away. A query of one
 * character, or of one character repeated, cycles through the items starting with it, from the one
 * after the current item; a longer query searches from the current item, so a match holds while
 * the query grows. Both wrap, and disabled items count, since a control can reach them. With no
 * match nothing moves. A query lasts `TYPEAHEAD_TIMEOUT` after its last key, as a native select's
 * does; the control passes the time, so nothing here sets a timer.
 */

/** How long a type-ahead query lasts after its last key, in milliseconds: a native select's. */
export const TYPEAHEAD_TIMEOUT = 1000

/**
 * Text with its case and accents folded away, for matching what is typed against labels.
 * @param {string} text
 * @returns {string}
 * @example fold('Ëxpress') // 'express'
 */
export const fold = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/**
 * The index a type-ahead query lands on, or -1 when no label starts with it.
 * @param {object} options
 * @param {number} options.count  how many items there are
 * @param {(index: number) => string} options.label  each item's label, read only as needed
 * @param {number} options.from  the current item, or -1 for none
 * @param {string} options.query  what has been typed
 * @returns {number}
 * @example typeaheadIndex({ count: labels.length, label: i => labels[i], from: active, query: 'm' })
 */
export function typeaheadIndex({ count, label, from, query }) {
  const folded = fold(query)
  if (!folded || count <= 0) return -1
  const repeated = [...folded].every(char => char === folded[0])
  // One character, however often it is typed, cycles; a longer query holds its match.
  const prefix = repeated ? folded[0] : folded
  const start = repeated ? from + 1 : Math.max(from, 0)
  for (let step = 0; step < count; step++) {
    const index = (((start + step) % count) + count) % count
    if (fold(label(index)).startsWith(prefix)) return index
  }
  return -1
}

/**
 * The query after a key: the key added to the query being typed, or a new query once
 * `TYPEAHEAD_TIMEOUT` has passed since the last key. Space joins only a query being typed; on its
 * own it is the control's, so this returns null.
 * @param {{ query: string, at: number }|null} previous  the query so far, and when its last key came
 * @param {string} key  one printable character
 * @param {number} now  the time of this key, on the page's clock
 * @returns {{ query: string, at: number }|null}
 * @example this.#query = typeahead(this.#query, event.key, view.performance.now())
 */
export function typeahead(previous, key, now) {
  const fresh = !previous?.query || now - previous.at >= TYPEAHEAD_TIMEOUT
  if (key === ' ' && fresh) return null
  return { query: (fresh ? '' : /** @type {{ query: string }} */ (previous).query) + key, at: now }
}
