// @ts-check
// The shell config (task 0502, spec §18 "Swappable UI", eng §8, eng §11): packages/ui/shell.json
// says which custom element fills each region of <strata-app>. It has a schema version, and the
// reader refuses what it cannot read, naming every problem.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  DEFAULT_SHELL_CONFIG,
  SHELL_REGIONS,
  SHELL_SCHEMA_VERSION,
  readShellConfig,
} from '../src/shell-config.js'

/** @param {string} path */
const json = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))

/** Whether a value and everything in it is frozen. @param {unknown} value @returns {boolean} */
const deeplyFrozen = value =>
  value === null ||
  typeof value !== 'object' ||
  (Object.isFrozen(value) && Object.values(value).every(deeplyFrozen))

describe('shell config', () => {
  it('reads shell.json as the default, deeply frozen', () => {
    const { $comment, ...source } = json('../shell.json')
    assert.ok($comment, 'shell.json says what it is')
    assert.deepEqual(DEFAULT_SHELL_CONFIG, source)
    assert.ok(deeplyFrozen(DEFAULT_SHELL_CONFIG))
    assert.equal(SHELL_SCHEMA_VERSION, 1)
    assert.deepEqual(Object.keys(source.regions), [...SHELL_REGIONS])
  })

  it('reads the schema-version-1 fixture', () => {
    const result = readShellConfig(json('./fixtures/schema-v1/shell.json'))
    assert.equal(result.ok, true)
    assert.deepEqual(result.ok && result.value.regions.right, ['strata-inspector'])
  })

  it('refuses a config it cannot read, naming each problem', () => {
    const base = json('../shell.json')
    /** @param {object} changes */
    const problems = changes => {
      const result = readShellConfig({ ...base, ...changes })
      return result.ok ? [] : /** @type {string[]} */ (result.details.problems)
    }
    assert.match(problems({ schemaVersion: 2 }).join('\n'), /schemaVersion 2 is newer than 1/)
    assert.match(problems({ schemaVersion: undefined }).join('\n'), /schemaVersion/)
    assert.match(
      problems({ regions: { ...base.regions, middle: ['strata-tree'] } }).join('\n'),
      /middle/
    )
    assert.match(
      problems({ regions: { ...base.regions, right: ['Inspector'] } }).join('\n'),
      /Inspector/
    )
    assert.match(problems({ overlays: 'strata-palette' }).join('\n'), /overlays/)
    assert.match(problems({ overlays: ['Palette'] }).join('\n'), /overlays: 'Palette'/)
    assert.match(problems({ regions: ['strata-tree'] }).join('\n'), /regions maps each region/)
    assert.match(problems({ titles: { 'strata-tree': 7 } }).join('\n'), /titles maps/)
    assert.match(problems({ titles: 'Systems' }).join('\n'), /titles maps/)
    assert.deepEqual(readShellConfig(null), {
      ok: false,
      code: 'INVALID',
      details: { problems: ['A shell config is an object'] },
    })
  })

  it('refuses a key it does not know, so a misspelt one is not dropped quietly', () => {
    const { overlays, ...base } = json('../shell.json')
    const result = readShellConfig({ ...base, overlay: overlays })
    assert.equal(result.ok, false)
    assert.deepEqual(result.ok === false && result.details.problems, [
      "'overlay' is not a shell config key; the keys are schemaVersion, regions, overlays, titles",
    ])
  })
})
