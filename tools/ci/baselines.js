#!/usr/bin/env node
// @ts-check
// Candidate visual baselines, as the human chose on 2026-12-21: they come from CI's own
// Chromium. Visual tests compare against baselines the human approves (CLAUDE.md), and
// they must be rendered by the browser build CI pins, which a contributor's machine may not have.
// The manual workflow .github/workflows/baselines.yml runs this with SPEC set to one spec: it
// renders that spec's visual tests in Chromium, writing every snapshot, and the workflow uploads
// them for the human to review before anyone commits them.
//
//   SPEC=packages/ui/test/kit-controls.spec.js node tools/ci/baselines.js
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { isAbsolute, join, normalize, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))

/** A spec path as the repository writes them: no spaces, quotes or shell characters. */
const SPEC = /^[\w./-]+\.spec\.js$/

/**
 * The Playwright command that renders a spec's candidate baselines: its visual tests only, in
 * Chromium, the reference browser of eng §15, writing every snapshot.
 * @param {string} spec  a spec file, relative to the repository root
 * @param {{ root?: string }} [options]
 * @returns {string[]} the arguments for npx
 * @example baselineCommand('packages/ui/test/kit-controls.spec.js')
 */
export function baselineCommand(spec, { root = ROOT } = {}) {
  const path = normalize(spec)
  if (
    !SPEC.test(spec) ||
    isAbsolute(spec) ||
    path.startsWith(`..${sep}`) ||
    !existsSync(join(root, path))
  )
    throw new Error(`'${spec}' is not a spec in this repository`)
  return [
    'playwright',
    'test',
    spec,
    '--project=chromium-served',
    '--grep',
    '@visual',
    '--update-snapshots=all',
  ]
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = baselineCommand(process.env.SPEC ?? '')
    const run = spawnSync('npx', args, { cwd: ROOT, stdio: 'inherit' })
    process.exitCode = run.status ?? 1
  } catch (err) {
    console.error(`baselines: ${/** @type {Error} */ (err).message}`)
    process.exitCode = 1
  }
}
