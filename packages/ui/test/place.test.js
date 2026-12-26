// @ts-check
// Where an overlay goes against its anchor (task 0504a, ADR 0029): its preferred side at the gap,
// a flip when that side has no room, a shift along the edge, and a clamp when neither side fits.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { place } from '../src/elements/kit/place.js'

const viewport = { width: 1000, height: 700 }
/** A 120 × 28 trigger with its top left corner at x, y. @param {number} x @param {number} y */
const trigger = (x, y) => ({ x, y, width: 120, height: 28 })

describe('place', () => {
  it('puts an overlay below its anchor, aligned to its start, at the gap', () => {
    const at = place({ anchor: trigger(100, 100), size: { width: 200, height: 150 }, viewport })
    assert.deepEqual(at, { x: 100, y: 132, side: 'bottom', maxWidth: 984, maxHeight: 560 })
  })

  it('uses the side, alignment, gap and margin it is given', () => {
    const above = place({
      anchor: trigger(400, 300),
      size: { width: 200, height: 40 },
      viewport,
      side: 'top',
      align: 'center',
      gap: 8,
      margin: 12,
    })
    assert.deepEqual(above, { x: 360, y: 252, side: 'top', maxWidth: 976, maxHeight: 280 })
    const end = place({
      anchor: trigger(400, 300),
      size: { width: 200, height: 40 },
      viewport,
      align: 'end',
    })
    assert.equal(end.x, 320)
  })

  it('flips to the other side when its own side has no room and the other has more', () => {
    const at = place({ anchor: trigger(100, 600), size: { width: 200, height: 150 }, viewport })
    assert.deepEqual(at, { x: 100, y: 446, side: 'top', maxWidth: 984, maxHeight: 588 })
  })

  it('stays on its own side when it fits there, however much room the other side has', () => {
    const at = place({ anchor: trigger(100, 500), size: { width: 200, height: 150 }, viewport })
    assert.equal(at.side, 'bottom')
    assert.equal(at.y, 532)
  })

  it('flips across too, for an overlay that opens beside its anchor', () => {
    const at = place({
      anchor: trigger(860, 100),
      size: { width: 200, height: 150 },
      viewport,
      side: 'right',
    })
    assert.deepEqual(at, { x: 656, y: 100, side: 'left', maxWidth: 848, maxHeight: 684 })
  })

  it('shifts along the edge to stay inside the viewport', () => {
    const right = place({ anchor: trigger(900, 100), size: { width: 200, height: 150 }, viewport })
    assert.equal(right.x, 792)
    const left = place({
      anchor: trigger(0, 100),
      size: { width: 200, height: 40 },
      viewport,
      side: 'top',
      align: 'center',
    })
    assert.equal(left.x, 8)
  })

  it('clamps to the roomier side with a maximum height when neither side fits', () => {
    const tall = { width: 200, height: 500 }
    const below = place({ anchor: trigger(100, 250), size: tall, viewport })
    assert.deepEqual(below, { x: 100, y: 282, side: 'bottom', maxWidth: 984, maxHeight: 410 })
    const above = place({ anchor: trigger(100, 400), size: tall, viewport })
    assert.deepEqual(above, { x: 100, y: 8, side: 'top', maxWidth: 984, maxHeight: 388 })
  })

  it('starts at the margin when the overlay is wider than the viewport', () => {
    const at = place({ anchor: trigger(300, 100), size: { width: 1200, height: 40 }, viewport })
    assert.equal(at.x, 8)
    assert.equal(at.maxWidth, 984)
  })

  it('places against a point, such as where a pointer was', () => {
    const at = place({
      anchor: { x: 990, y: 690, width: 0, height: 0 },
      size: { width: 160, height: 90 },
      viewport,
    })
    assert.deepEqual(at, { x: 832, y: 596, side: 'top', maxWidth: 984, maxHeight: 678 })
  })

  it('gives whole pixels', () => {
    const at = place({
      anchor: { x: 10.4, y: 20.6, width: 33, height: 9 },
      size: { width: 21, height: 10 },
      viewport,
      align: 'center',
    })
    // Centred, x is 16.4 and y 33.6.
    assert.deepEqual([at.x, at.y], [16, 34])
  })
})
