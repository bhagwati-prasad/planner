// @ts-check
/**
 * The interface icon sprite (task 0514, design system §13): the in-house drawings <strata-icon>
 * renders, bundled with the code so a page opened from `file://` never asks for a sprite file. Each
 * icon is a list of shapes on a 16-unit grid, stroked 1.5 units with round caps and joins, and kept
 * within 1.75..14.25 so that, with half the stroke, they leave 1 px of padding. A shape with the
 * class `dot` is filled instead, for the points of "i" and "!", which stand at least a unit (a pixel at
 * 16 px) clear of their stems so the two never blur together. Status icons follow design system
 * §3: success is a check in a circle, warning a triangle, danger an octagon and info an "i" in a
 * circle.
 */

/**
 * @typedef {{ tag: 'path' | 'circle', [attribute: string]: string }} Shape
 */

/** A circle filling the grid inside its padding. @type {Shape} */
const RING = { tag: 'circle', cx: '8', cy: '8', r: '6.25' }

/**
 * The sprite: each interface icon's shapes, by name, on a prototype-free object so that only these
 * names draw.
 * @type {Readonly<Record<string, ReadonlyArray<Shape>>>}
 * @example ICONS.search // [{ tag: 'circle', … }, { tag: 'path', … }]
 */
export const ICONS = Object.freeze(
  Object.assign(Object.create(null), {
    check: [{ tag: 'path', d: 'M3.5 8.5l3 3 6-7' }],
    'chevron-down': [{ tag: 'path', d: 'M4 6l4 4 4-4' }],
    close: [{ tag: 'path', d: 'M4 4l8 8M12 4l-8 8' }],
    search: [
      { tag: 'circle', cx: '7', cy: '7', r: '4.25' },
      { tag: 'path', d: 'M10.25 10.25l3.25 3.25' },
    ],
    info: [
      RING,
      { tag: 'path', d: 'M8 7.25v3.75' },
      { tag: 'circle', class: 'dot', cx: '8', cy: '4.5', r: '0.875' },
    ],
    success: [RING, { tag: 'path', d: 'M5.25 8.25l1.875 1.875L10.75 6' }],
    warning: [
      { tag: 'path', d: 'M8 1.75l6.25 12.5H1.75z' },
      { tag: 'path', d: 'M8 6.75v1.5' },
      { tag: 'circle', class: 'dot', cx: '8', cy: '11', r: '1' },
    ],
    danger: [
      { tag: 'path', d: 'M5.4 1.75h5.2l3.65 3.65v5.2l-3.65 3.65h-5.2L1.75 10.6V5.4z' },
      { tag: 'path', d: 'M8 4.5v3.75' },
      { tag: 'circle', class: 'dot', cx: '8', cy: '11', r: '0.875' },
    ],
  })
)
