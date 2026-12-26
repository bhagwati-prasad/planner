// @ts-check
/**
 * Where an overlay goes against its anchor (task 0504a, ADR 0029). A pure function, so it is
 * tested in Node; kit/layer.js measures the page and writes the result to the overlay's own
 * stylesheet.
 */

/**
 * @typedef {{ x: number, y: number, width: number, height: number }} Rect
 * @typedef {'top'|'bottom'|'left'|'right'} Side
 * @typedef {'start'|'center'|'end'} Align
 * @typedef {object} Placement
 * @property {number} x  the overlay's left edge, in viewport pixels
 * @property {number} y  its top edge
 * @property {Side} side  the side it went to, after any flip
 * @property {number} maxWidth  the most room it has across
 * @property {number} maxHeight  the most room it has down
 */

/** The vertical axis, then the horizontal one. */
const AXES = /** @type {const} */ ([
  { low: 'y', length: 'height' },
  { low: 'x', length: 'width' },
])

/** The side opposite each side. */
const OPPOSITE = /** @type {const} */ ({
  top: 'bottom',
  bottom: 'top',
  left: 'right',
  right: 'left',
})

/**
 * Places an overlay of `size` against `anchor` in `viewport`. It goes on its preferred side,
 * `gap` from the anchor; flips to the other side when its own lacks room and the other has more;
 * shifts along the edge to stay `margin` inside the viewport; and, when neither side fits, takes
 * the roomier side with a maximum size there, so it scrolls.
 * @param {object} options
 * @param {Rect} options.anchor  a 0 × 0 rect for a point, such as where a pointer was
 * @param {{ width: number, height: number }} options.size  the overlay's own size
 * @param {{ width: number, height: number }} options.viewport
 * @param {Side} [options.side]
 * @param {Align} [options.align]  along the anchor's edge, from its start
 * @param {number} [options.gap]
 * @param {number} [options.margin]
 * @returns {Placement}
 * @example place({ anchor: button.getBoundingClientRect(), size, viewport, side: 'top', align: 'center' })
 */
export function place({
  anchor,
  size,
  viewport,
  side = 'bottom',
  align = 'start',
  gap = 4,
  margin = 8,
}) {
  const vertical = side === 'top' || side === 'bottom'
  const [main, cross] = vertical ? AXES : [AXES[1], AXES[0]]
  const along = away(
    side,
    anchor[main.low],
    anchor[main.length],
    viewport[main.length],
    size[main.length],
    gap,
    margin
  )
  const at = beside(
    align,
    anchor[cross.low],
    anchor[cross.length],
    viewport[cross.length],
    size[cross.length],
    margin
  )
  const across = viewport[cross.length] - 2 * margin
  const [x, y, maxWidth, maxHeight] = vertical
    ? [at, along.at, across, along.room]
    : [along.at, at, along.room, across]
  return {
    x: Math.round(x),
    y: Math.round(y),
    side: along.side,
    maxWidth: Math.round(maxWidth),
    maxHeight: Math.round(maxHeight),
  }
}

/**
 * Where the overlay starts on the axis away from the anchor, the side it goes to, and the room it
 * has there.
 * @param {Side} side @param {number} low the anchor's start on this axis @param {number} length
 * @param {number} extent the viewport's length @param {number} own the overlay's length
 * @param {number} gap @param {number} margin
 * @returns {{ at: number, side: Side, room: number }}
 */
function away(side, low, length, extent, own, gap, margin) {
  const after = (/** @type {Side} */ s) => s === 'bottom' || s === 'right'
  const room = (/** @type {Side} */ s) =>
    Math.max(0, after(s) ? extent - margin - (low + length + gap) : low - gap - margin)
  const other = OPPOSITE[side]
  const chosen = own > room(side) && room(other) > room(side) ? other : side
  const space = room(chosen)
  const at = after(chosen) ? low + length + gap : low - gap - Math.min(own, space)
  return { at, side: chosen, room: space }
}

/**
 * Where the overlay starts along the anchor's edge, shifted to stay inside the margin.
 * @param {Align} align @param {number} low the anchor's start on this axis @param {number} length
 * @param {number} extent the viewport's length @param {number} own the overlay's length
 * @param {number} margin
 */
function beside(align, low, length, extent, own, margin) {
  const offset = { start: 0, center: (length - own) / 2, end: length - own }[align]
  return Math.max(margin, Math.min(low + offset, extent - margin - own))
}
