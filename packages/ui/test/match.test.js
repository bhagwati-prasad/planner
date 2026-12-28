// @ts-check
// The kit's type-ahead matcher (task 0515b, ADR 0031): pure, so 0515b's select, 0504c's menus and
// 0504d's tree share it, and tested here in Node.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { fold, typeahead, typeaheadIndex, TYPEAHEAD_TIMEOUT } from '../src/elements/kit/match.js'

const LABELS = ['Event', 'Hop', 'Followed hop', 'Method call', 'Time', 'Ëxpress', 'fan-out']
/** The index type-ahead lands on in LABELS. @param {string} query @param {number} from */
const find = (query, from) =>
  typeaheadIndex({ count: LABELS.length, label: i => LABELS[i], from, query })

describe('fold', () => {
  it('removes case and accents, so labels match however they are typed', () => {
    assert.equal(fold('Ëxpress'), 'express')
    assert.equal(fold('CAFÉ Noël'), 'cafe noel')
    assert.equal(fold('ﬁ'), 'ﬁ'.normalize('NFD').toLowerCase())
  })
})

describe('typeaheadIndex', () => {
  it('finds the first label that starts with the query, folded on both sides', () => {
    assert.equal(find('met', -1), 3)
    assert.equal(find('MET', -1), 3)
    assert.equal(find('expr', -1), 5)
  })

  it('cycles a single character, or one repeated, from the item after the current one', () => {
    assert.equal(find('e', -1), 0)
    assert.equal(find('e', 0), 5)
    assert.equal(find('ee', 5), 0)
    assert.equal(find('fff', 2), 6)
  })

  it('searches a longer query from the current item, so a query growing keeps its match', () => {
    assert.equal(find('fo', 2), 2)
    assert.equal(find('ti', 2), 4)
    // Two labels share the prefix: from the second, the query stays there; from none, the first.
    const methods = ['Method call', 'Method return', 'Time']
    const at = (/** @type {string} */ query, /** @type {number} */ from) =>
      typeaheadIndex({ count: methods.length, label: i => methods[i], from, query })
    assert.equal(at('me', 1), 1)
    assert.equal(at('met', 1), 1)
    assert.equal(at('me', -1), 0)
    assert.equal(at('me', 2), 0)
  })

  it('wraps past the end to the start', () => {
    assert.equal(find('h', 1), 1)
    assert.equal(find('ho', 6), 1)
    assert.equal(find('f', 6), 2)
  })

  it('counts disabled items, which the caller does not skip, and moves nothing with no match', () => {
    // 'Method call' at 3 is disabled in the caller's list; type-ahead still lands on it.
    assert.equal(find('m', -1), 3)
    assert.equal(find('zz', 2), -1)
    assert.equal(find('q', -1), -1)
  })
})

describe('typeahead', () => {
  it('starts a query with a key, and adds keys to it within the timeout', () => {
    const first = typeahead(null, 'f', 100)
    assert.deepEqual(first, { query: 'f', at: 100 })
    assert.deepEqual(typeahead(first, 'o', 100 + TYPEAHEAD_TIMEOUT - 1), {
      query: 'fo',
      at: 100 + TYPEAHEAD_TIMEOUT - 1,
    })
  })

  it('starts afresh 1000 ms after the last key, but not at 999 ms', () => {
    assert.equal(TYPEAHEAD_TIMEOUT, 1000)
    const query = { query: 'fo', at: 5000 }
    assert.deepEqual(typeahead(query, 'l', 5999), { query: 'fol', at: 5999 })
    assert.deepEqual(typeahead(query, 'l', 6000), { query: 'l', at: 6000 })
  })

  it('joins Space only to a query being typed, and otherwise leaves it to the control', () => {
    assert.equal(typeahead(null, ' ', 0), null)
    assert.equal(typeahead({ query: 'fo', at: 0 }, ' ', TYPEAHEAD_TIMEOUT), null)
    assert.deepEqual(typeahead({ query: 'followed', at: 0 }, ' ', 10), {
      query: 'followed ',
      at: 10,
    })
  })
})
