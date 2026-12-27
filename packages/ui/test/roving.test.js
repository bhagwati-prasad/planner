// @ts-check
// The roving tab stop's arithmetic (task 0504b, ADR 0030): moves by an offset wrap at the ends,
// Home and End reach the ends, and items it passes over are skipped.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { rovingIndex } from '../src/elements/kit/roving.js'

describe('rovingIndex', () => {
  it('moves by one and wraps at both ends', () => {
    assert.equal(rovingIndex(4, 1, 1), 2)
    assert.equal(rovingIndex(4, 3, 1), 0)
    assert.equal(rovingIndex(4, 0, -1), 3)
  })

  it('reaches the first and last items', () => {
    assert.equal(rovingIndex(4, 2, 'first'), 0)
    assert.equal(rovingIndex(4, 1, 'last'), 3)
  })

  it('starts from the first item when nothing is focused', () => {
    assert.equal(rovingIndex(4, -1, 1), 0)
    assert.equal(rovingIndex(4, -1, -1), 0)
  })

  it('passes over the items it is told to skip, ends included', () => {
    const skip = (/** @type {number} */ i) => i === 1 || i === 3
    assert.equal(rovingIndex(5, 0, 1, skip), 2)
    assert.equal(rovingIndex(5, 4, 1, skip), 0)
    assert.equal(rovingIndex(5, 2, -1, skip), 0)
    assert.equal(rovingIndex(4, 0, 'last', skip), 2)
  })

  it('stays on the focused item for a move of nothing', () => {
    assert.equal(rovingIndex(3, 1, 0), 1)
  })

  it('reaches nothing when there are no items, or all are skipped', () => {
    assert.equal(rovingIndex(0, -1, 1), -1)
    assert.equal(
      rovingIndex(3, 0, 1, () => true),
      -1
    )
  })
})
