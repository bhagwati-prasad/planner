// @ts-check
// The shell config generator (task 0502): packages/ui/shell.json is the one source, and the
// generator writes packages/ui/src/shell-default.js, a module the app imports, served or from
// file://. The module in the repository matches what it writes. (It lives here, not in
// strata-ui's tests, since it formats with Prettier.)
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { generateShellModule } from '../generate.js'

/** @param {string} path */
const read = path => readFileSync(new URL(`../../../packages/ui/${path}`, import.meta.url), 'utf8')

describe('shell config generator', () => {
  it('writes shell-default.js to match shell.json', async () => {
    const module = await generateShellModule(JSON.parse(read('shell.json')))
    assert.equal(module, read('src/shell-default.js'), 'up to date: npm run generate:shell')
    assert.match(module, /^\/\/ @ts-check\n/)
    assert.match(module, /export const SHELL_JSON = /)
  })
})
