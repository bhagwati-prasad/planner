// @ts-check
// Canonical units for the UI (eng §8, ADR 0028): the shell may import only the facade (eng §4),
// so the facade gives it core's parseQuantity and formatQuantity, which the unit input uses to
// read what people type and store the canonical value.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as facade from '../src/index.js'

describe('the facade’s units', () => {
  it('reads a written quantity into its canonical value, and writes one back', () => {
    const { parseQuantity, formatQuantity } = /** @type {any} */ (facade)
    assert.equal(typeof parseQuantity, 'function', 'parseQuantity is exported')
    assert.equal(typeof formatQuantity, 'function', 'formatQuantity is exported')
    assert.deepEqual(parseQuantity('duration', '2s'), { ok: true, value: 2000 })
    assert.equal(parseQuantity('duration', 'soon').code, 'E_UNIT_PARSE')
    assert.equal(formatQuantity('duration', 2000), '2 s')
  })
})
