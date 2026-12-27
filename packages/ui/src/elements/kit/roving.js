// @ts-check
/**
 * A roving tab stop (task 0504b, ADR 0030; WAI-ARIA Authoring Practices, "Managing focus within components using a
 * roving tabindex"): one item of a group is in the tab order, and the arrow keys, Home and End
 * move focus among the items, wrapping at the ends. strata-segmented and strata-tabs share it.
 *
 *   this.#roving = new Roving({
 *     items: () => [...this.content.children],
 *     stop: () => this.#segment(this.value),
 *     moved: segment => this.#select(segment.dataset.value, true),
 *   })
 *   this.keys(this.content, { ...this.#roving.keys, ' ': () => this.#roving.move(0) })
 */

/** @typedef {number|'first'|'last'} RovingMove  an offset from the focused item, or an end */

/** The keys each axis moves by. */
const AXES = /** @type {const} */ ({
  horizontal: { ArrowRight: 1, ArrowLeft: -1, Home: 'first', End: 'last' },
  vertical: { ArrowDown: 1, ArrowUp: -1, Home: 'first', End: 'last' },
  both: { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: 'first', End: 'last' },
})

/**
 * The index a move reaches among `count` items, from `from`, passing over the items `skip` names
 * and wrapping at the ends; -1 when there are none to reach. Pure, so Node can test it.
 * @param {number} count
 * @param {number} from  the focused item's index, or -1
 * @param {RovingMove} to
 * @param {(index: number) => boolean} [skip]
 * @returns {number}
 * @example rovingIndex(3, 0, -1) // 2
 */
export function rovingIndex(count, from, to, skip = () => false) {
  const open = [...Array(count).keys()].filter(i => !skip(i))
  if (!open.length) return -1
  if (to === 'first') return open[0]
  if (to === 'last') return open[open.length - 1]
  if (from < 0) return open[0]
  if (to === 0) return skip(from) ? -1 : from
  const step = Math.sign(to)
  let at = from
  for (let n = 0; n < Math.abs(to); n++) {
    do at = (at + step + count) % count
    while (skip(at))
  }
  return at
}

export class Roving {
  /** @type {() => HTMLElement[]} */
  #items
  /** @type {() => HTMLElement|null|undefined} */
  #stop
  /** @type {(item: HTMLElement) => void} */
  #moved
  /** @type {(item: HTMLElement) => boolean} */
  #skip
  /** @type {keyof typeof AXES} */
  #axis

  /**
   * @param {object} options
   * @param {() => HTMLElement[]} options.items  the group's items, in order
   * @param {() => HTMLElement|null|undefined} options.stop  the item that holds the tab stop,
   *   such as the selected one; the first item when there is none
   * @param {(item: HTMLElement) => void} [options.moved]  what a move does once focus is on the
   *   item: select it (segmented, tabs with automatic activation) or nothing
   * @param {keyof typeof AXES} [options.axis]  which arrows move: 'both' (a radio group, the
   *   default), 'horizontal' (a tab list) or 'vertical'
   * @param {(item: HTMLElement) => boolean} [options.skip]  items the arrows pass over; none by
   *   default, since a disabled item stays reachable and gives its reason
   */
  constructor({ items, stop, moved = () => {}, axis = 'both', skip = () => false }) {
    this.#items = items
    this.#stop = stop
    this.#moved = moved
    this.#axis = axis
    this.#skip = skip
  }

  /**
   * The keys it takes, as handlers for `KitControl.keys`, which keeps them from the app.
   * @returns {Record<string, () => void>}
   */
  get keys() {
    return Object.fromEntries(
      Object.entries(AXES[this.#axis]).map(([key, to]) => [key, () => this.move(to)])
    )
  }

  /** Puts the tab stop on its item, and takes every other item out of the tab order. */
  update() {
    const items = this.#items()
    const stop = this.#stop()
    const holder = stop && items.includes(stop) ? stop : items.find(i => !this.#skip(i))
    for (const item of items) item.tabIndex = item === holder ? 0 : -1
  }

  /**
   * Moves focus by an offset from the focused item (wrapping), or to an end, then does what
   * `moved` says. With no item focused it moves from the tab stop.
   * @param {RovingMove} to
   */
  move(to) {
    const items = this.#items()
    if (!items.length) return
    const focused = items.findIndex(item => {
      const root = /** @type {Document|ShadowRoot} */ (item.getRootNode())
      return root.activeElement === item
    })
    const stop = this.#stop()
    const from = focused >= 0 ? focused : stop ? items.indexOf(stop) : -1
    const index = rovingIndex(items.length, from, to, i => this.#skip(items[i]))
    const item = items[index]
    if (!item) return
    item.focus()
    this.#moved(item)
  }
}
