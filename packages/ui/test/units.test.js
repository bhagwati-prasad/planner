// @ts-check
// The units a unit input offers (task 0515c, ADR 0031): each quantity's display units, read by the
// facade's own parser, which a `units` attribute can replace. Pure, so tested here in Node.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { DISPLAY_UNITS, unitFactor, unitsFor } from '../src/elements/kit/units.js'

describe('DISPLAY_UNITS', () => {
  it('lists the units of ADR 0031 for duration, size, rate and bandwidth, and none for the rest', () => {
    assert.deepEqual(DISPLAY_UNITS, {
      duration: ['ms', 's', 'min', 'h', 'd'],
      size: ['B', 'KB', 'MB', 'GB', 'TB'],
      rate: ['/s', '/min', '/h'],
      bandwidth: ['bps', 'kbps', 'Mbps', 'Gbps'],
    })
  })

  it('has every display unit read by the facade, each a bigger unit than the one before', () => {
    for (const [quantity, units] of Object.entries(DISPLAY_UNITS)) {
      const factors = units.map(unit =>
        unitFactor(quantity, quantity === 'rate' ? `req${unit}` : unit)
      )
      // A rate is stored per second, so a bigger unit, per minute or per hour, is a smaller factor.
      const sizes = quantity === 'rate' ? factors.map(f => 1 / f) : factors
      for (let i = 1; i < sizes.length; i++)
        assert.ok(sizes[i] > sizes[i - 1], `${quantity}: ${units[i]} after ${units[i - 1]}`)
    }
  })
})

describe('unitFactor', () => {
  it('reads how many canonical units one of a unit is, through the facade, and 1 for none', () => {
    assert.equal(unitFactor('duration', 'min'), 60_000)
    assert.equal(unitFactor('size', 'KB'), 1000)
    assert.equal(unitFactor('percent', '%'), 0.01)
    assert.equal(unitFactor('duration', 'nope'), 1)
    assert.equal(unitFactor(null, 'ms'), 1)
  })
})

describe('unitsFor', () => {
  it('offers a quantity\u2019s display units, with the field\u2019s own, smallest first', () => {
    assert.deepEqual(unitsFor('duration', 'ms', null), ['ms', 's', 'min', 'h', 'd'])
    assert.deepEqual(unitsFor('size', 'KB', null), ['B', 'KB', 'MB', 'GB', 'TB'])
    assert.deepEqual(unitsFor('bandwidth', 'Mbps', null), ['bps', 'kbps', 'Mbps', 'Gbps'])
    // A field in a unit the list lacks still offers its own, in its place by size.
    assert.deepEqual(unitsFor('duration', 'w', null), ['ms', 's', 'min', 'h', 'd', 'w'])
  })

  it('offers a unit once, in the field\u2019s own spelling, when that spelling is another name for a display unit', () => {
    assert.deepEqual(unitsFor('duration', 'sec', null), ['ms', 'sec', 'min', 'h', 'd'])
    assert.deepEqual(unitsFor('size', 'kB', null), ['B', 'kB', 'MB', 'GB', 'TB'])
    assert.deepEqual(unitsFor('rate', 'req/sec', null), ['req/sec', 'req/min', 'req/h'])
  })

  it('joins a rate\u2019s units to the field\u2019s noun', () => {
    assert.deepEqual(unitsFor('rate', 'req/s', null), ['req/s', 'req/min', 'req/h'])
    assert.deepEqual(unitsFor('rate', '/s', null), ['/s', '/min', '/h'])
  })

  it('replaces the list with a units attribute, dropping what the parser cannot read and keeping the field\u2019s own unit', () => {
    assert.deepEqual(unitsFor('duration', 'ms', 'min s nope'), ['ms', 's', 'min'])
    assert.deepEqual(unitsFor('duration', 'ms', ''), ['ms'])
  })

  it('offers only the field\u2019s own unit for a quantity with no display units, and none without a unit', () => {
    assert.deepEqual(unitsFor('percent', '%', null), ['%'])
    assert.deepEqual(unitsFor('money', 'USD', null), ['USD'])
    assert.deepEqual(unitsFor(null, '', null), [])
  })
})
