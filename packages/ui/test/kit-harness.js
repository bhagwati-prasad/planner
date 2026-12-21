// @ts-check
// The test side of the kit's browser specs (task 0503): opening the element harness in a theme,
// with axe and the CSP recorder, showing a control's gallery (kit-fixtures.js) and reading the
// changes controls report. kit-controls.spec.js and kit-behaviour.spec.js share it.
import { expect, HARNESS } from '../../../tools/testing/playwright.js'
import { RECORD_VIOLATIONS, strictCsp } from '../../../tools/testing/csp.js'
import { AXE_SCRIPT } from '../../../tools/testing/axe.js'

export const KIT = '/packages/ui/src/elements/kit/index.js'
export const FIXTURES = '/packages/ui/test/kit-fixtures.js'
export const CONTROLS = [
  'strata-button',
  'strata-input',
  'strata-unit-input',
  'strata-checkbox',
  'strata-switch',
  'strata-segmented',
  'strata-slider',
]

/** The themes of design system §3: `data-theme`, and the system's colour scheme under it. */
export const THEMES = /** @type {const} */ ([
  { name: 'light', theme: 'light', scheme: 'light' },
  { name: 'dark', theme: 'dark', scheme: 'dark' },
  { name: 'contrast-light', theme: 'contrast', scheme: 'light' },
  { name: 'contrast-dark', theme: 'contrast', scheme: 'dark' },
])

/** Errors thrown in each page and not caught. */
const pageErrors = new WeakMap()

/**
 * Opens the element harness in a theme, with axe and the CSP recorder, and loads the kit.
 * @param {import('@playwright/test').Page} page
 * @param {(typeof THEMES)[number]} [theme]
 * @param {{ forcedColors?: 'active'|'none' }} [media]
 */
export async function open(page, theme = THEMES[0], { forcedColors = 'none' } = {}) {
  /** @type {string[]} */
  const errors = []
  pageErrors.set(page, errors)
  page.on('pageerror', err => errors.push(err.message))
  await page.emulateMedia({ colorScheme: theme.scheme, reducedMotion: 'reduce', forcedColors })
  await page.addInitScript(RECORD_VIOLATIONS)
  await page.addInitScript({ path: AXE_SCRIPT })
  const response = await page.goto(HARNESS)
  expect(response?.headers()['content-security-policy']).toBe(strictCsp())
  await page.waitForFunction(() => /** @type {any} */ (window).harnessReady === true)
  await page.evaluate(
    async ({ kit, theme }) => {
      document.documentElement.dataset.theme = theme
      await import(kit)
    },
    { kit: KIT, theme: theme.theme }
  )
}

/**
 * Fails a test on any CSP violation or error nothing caught; for `test.afterEach`.
 * @param {{ page: import('@playwright/test').Page }} fixtures
 */
export async function noErrors({ page }) {
  const violations = await page.evaluate(() => /** @type {any} */ (window).cspViolations ?? [])
  expect(violations, 'CSP violations').toEqual([])
  expect(pageErrors.get(page) ?? [], 'errors nothing caught').toEqual([])
}

/**
 * Shows a control's gallery, or every control's, and returns the tags the kit left undefined.
 * @param {import('@playwright/test').Page} page
 * @param {string} [tag]
 */
export async function show(page, tag) {
  return page.evaluate(
    async ({ fixtures, tag, controls }) => {
      const f = await import(fixtures)
      f.gallery(tag)
      return (tag ? [tag] : controls).filter(name => !customElements.get(name))
    },
    { fixtures: FIXTURES, tag, controls: CONTROLS }
  )
}

/**
 * Records every `strata:value-changed` event's value in `window.changes`.
 * @param {import('@playwright/test').Page} page
 */
export async function recordChanges(page) {
  await page.evaluate(() => {
    const w = /** @type {any} */ (window)
    w.changes = []
    document.addEventListener('strata:value-changed', (/** @type {any} */ e) =>
      w.changes.push(e.detail.value)
    )
  })
}

/** The values recorded so far. @param {import('@playwright/test').Page} page */
export const changes = page => page.evaluate(() => /** @type {any} */ (window).changes)
