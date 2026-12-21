// @ts-check
// The UI kit's controls (task 0503, design system §7, ADR 0028): the button, input, unit input,
// checkbox, switch, segmented control and slider. Each is fully keyboard-operable, passes axe
// with no serious violations in every theme, and matches its visual snapshots; typing `2s` into a
// millisecond unit input stores 2,000. They run in the element harness, under the served CSP of
// eng §16.
import { test, expect, HARNESS } from '../../../tools/testing/playwright.js'
import { RECORD_VIOLATIONS, strictCsp } from '../../../tools/testing/csp.js'
import { AXE_SCRIPT, seriousViolations } from '../../../tools/testing/axe.js'

const KIT = '/packages/ui/src/elements/kit/index.js'
const FIXTURES = '/packages/ui/test/kit-fixtures.js'
const CONTROLS = [
  'strata-button',
  'strata-input',
  'strata-unit-input',
  'strata-checkbox',
  'strata-switch',
  'strata-segmented',
  'strata-slider',
]

/** The themes of design system §3: `data-theme`, and the system's colour scheme under it. */
const THEMES = /** @type {const} */ ([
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
 */
async function open(page, theme = THEMES[0]) {
  /** @type {string[]} */
  const errors = []
  pageErrors.set(page, errors)
  page.on('pageerror', err => errors.push(err.message))
  await page.emulateMedia({ colorScheme: theme.scheme, reducedMotion: 'reduce' })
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
 * Shows a control's gallery, or every control's, and returns the tags the kit left undefined.
 * @param {import('@playwright/test').Page} page
 * @param {string} [tag]
 */
async function show(page, tag) {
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
 * Records the `strata:value-changed` events of every element matching a selector, as their
 * details' values, in `window.changes`.
 * @param {import('@playwright/test').Page} page
 */
async function recordChanges(page) {
  await page.evaluate(() => {
    const w = /** @type {any} */ (window)
    w.changes = []
    document.addEventListener('strata:value-changed', (/** @type {any} */ e) =>
      w.changes.push(e.detail.value)
    )
  })
}

/** @param {import('@playwright/test').Page} page */
const changes = page => page.evaluate(() => /** @type {any} */ (window).changes)

// Errors nothing caught, and CSP violations, fail every test.
test.afterEach(async ({ page }) => {
  const violations = await page.evaluate(() => /** @type {any} */ (window).cspViolations ?? [])
  expect(violations, 'CSP violations').toEqual([])
  expect(pageErrors.get(page) ?? [], 'errors nothing caught').toEqual([])
})

for (const theme of THEMES)
  test(`every control passes axe with no serious violations in the ${theme.name} theme`, async ({
    page,
  }) => {
    await open(page, theme)
    expect(await show(page), 'controls the kit defines').toEqual([])
    expect(await seriousViolations(page)).toEqual([])
  })

test('the accessibility check finds a field nothing names', async ({ page }) => {
  // So a browser where axe silently found nothing would fail here rather than pass above.
  await open(page)
  expect(await show(page, 'strata-input')).toEqual([])
  await page.evaluate(() => {
    const host = /** @type {HTMLElement} */ (document.getElementById('host'))
    host.append(document.createElement('strata-input'))
  })
  expect((await seriousViolations(page)).join('\n')).toMatch(/^label: /m)
})

test('a button is activated with Enter and Space, and a disabled one stays focusable but does nothing', async ({
  page,
}) => {
  await open(page)
  expect(await show(page, 'strata-button')).toEqual([])
  await page.evaluate(() => {
    const w = /** @type {any} */ (window)
    w.clicks = []
    for (const button of document.querySelectorAll('strata-button'))
      button.addEventListener('click', () => w.clicks.push(button.textContent))
  })
  const run = page.locator('strata-button[variant="primary"]').first().locator('button')
  await run.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Space')
  const disabled = page.locator('strata-button[disabled]').locator('button')
  await disabled.focus()
  await expect(disabled).toBeFocused()
  await expect(disabled).toHaveAttribute('aria-disabled', 'true')
  await expect(disabled).toHaveAttribute('title', 'Nothing to run yet')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Space')
  await disabled.click({ force: true })
  expect(await page.evaluate(() => /** @type {any} */ (window).clicks)).toEqual([
    'Run scenario',
    'Run scenario',
  ])
})

test('an input takes typing and reports the value it commits', async ({ page }) => {
  await open(page)
  expect(await show(page, 'strata-input')).toEqual([])
  await recordChanges(page)
  const name = page.getByRole('textbox', { name: 'Name' })
  await name.focus()
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.type('Checkout API')
  await page.keyboard.press('Enter')
  expect(await changes(page)).toEqual(['Checkout API'])
  const invalid = page.getByRole('textbox', { name: 'Region' })
  await expect(invalid).toHaveAttribute('aria-invalid', 'true')
  await expect(invalid).toHaveAccessibleDescription('Use a region id, such as eu-west-1')
  const owner = page.getByRole('textbox', { name: 'Owner' })
  await expect(owner).toHaveAttribute('aria-disabled', 'true')
  await expect(owner).toHaveAttribute('readonly', '')
})

test('typing 2s into a millisecond unit input stores 2,000', async ({ page }) => {
  await open(page)
  expect(await show(page, 'strata-unit-input')).toEqual([])
  await recordChanges(page)
  const timeout = page.getByRole('textbox', { name: 'Timeout' })
  await timeout.focus()
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.type('2s')
  await page.keyboard.press('Enter')
  const stored = () =>
    page.evaluate(() => /** @type {any} */ (document.querySelector('strata-unit-input')).value)
  expect(await stored()).toBe(2000)
  await expect(timeout).toHaveValue('2,000')
  await expect(
    page.locator('strata-unit-input').first().getByText('ms', { exact: true })
  ).toBeVisible()
  // A bare number is in the field's unit; Up and Down step by one of it, Shift by ten.
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.type('250')
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Shift+ArrowUp')
  expect(await stored()).toBe(261)
  // What it cannot read is refused, and the value stays.
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.type('soon')
  await page.keyboard.press('Enter')
  await expect(timeout).toHaveAttribute('aria-invalid', 'true')
  expect(await stored()).toBe(261)
  expect(await changes(page)).toEqual([2000, 250, 251, 261])
})

test('a checkbox toggles with Space, not Enter, and a mixed one becomes checked', async ({
  page,
}) => {
  await open(page)
  expect(await show(page, 'strata-checkbox')).toEqual([])
  await recordChanges(page)
  await page.evaluate(() => {
    const w = /** @type {any} */ (window)
    w.shortcuts = 0
    document.addEventListener('keydown', () => w.shortcuts++)
  })
  const cache = page.getByRole('checkbox', { name: 'Cache responses' })
  await cache.focus()
  await page.keyboard.press('Space')
  await expect(cache).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.press('Enter')
  await expect(cache).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.press('Space')
  await expect(cache).toHaveAttribute('aria-checked', 'false')
  const mixed = page.getByRole('checkbox', { name: 'Encrypt (some selected)' })
  await expect(mixed).toHaveAttribute('aria-checked', 'mixed')
  await mixed.focus()
  await page.keyboard.press('Space')
  await expect(mixed).toHaveAttribute('aria-checked', 'true')
  const disabled = page.getByRole('checkbox', { name: 'Replicate' })
  await disabled.focus()
  await page.keyboard.press('Space')
  await expect(disabled).toHaveAttribute('aria-checked', 'false')
  expect(await changes(page)).toEqual([true, false, true])
  // The keys a control handles do not reach the app's shortcuts (design system §9).
  expect(await page.evaluate(() => /** @type {any} */ (window).shortcuts)).toBe(1)
})

test('a switch toggles with Space and Enter', async ({ page }) => {
  await open(page)
  expect(await show(page, 'strata-switch')).toEqual([])
  await recordChanges(page)
  const grid = page.getByRole('switch', { name: 'Show grid' })
  await grid.focus()
  await page.keyboard.press('Space')
  await expect(grid).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.press('Enter')
  await expect(grid).toHaveAttribute('aria-checked', 'false')
  const disabled = page.getByRole('switch', { name: 'Follow request' })
  await disabled.focus()
  await expect(disabled).toBeFocused()
  await page.keyboard.press('Space')
  await expect(disabled).toHaveAttribute('aria-checked', 'false')
  expect(await changes(page)).toEqual([true, false])
})

test('a segmented control is one tab stop whose arrows move and select', async ({ page }) => {
  await open(page)
  expect(await show(page, 'strata-segmented')).toEqual([])
  await recordChanges(page)
  const view = page.getByRole('radiogroup', { name: 'View' })
  await expect(view.getByRole('radio', { name: 'Logical' })).toHaveAttribute('aria-checked', 'true')
  await page.locator('body').focus()
  await page.keyboard.press('Tab')
  await expect(view.getByRole('radio', { name: 'Logical' })).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(view.getByRole('radio', { name: 'Deployment' })).toBeFocused()
  await expect(view.getByRole('radio', { name: 'Deployment' })).toHaveAttribute(
    'aria-checked',
    'true'
  )
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(view.getByRole('radio', { name: 'Data flow' })).toHaveAttribute(
    'aria-checked',
    'true'
  )
  // Tab leaves the group for the next one, at its selected segment.
  await page.keyboard.press('Tab')
  await expect(page.getByRole('radio', { name: '1×', exact: true })).toBeFocused()
  expect(await changes(page)).toEqual(['deployment', 'logical', 'data-flow'])
})

test('a slider moves by a step, by ten with Shift or Page keys, to its ends with Home and End, and pairs with its input', async ({
  page,
}) => {
  await open(page)
  expect(await show(page, 'strata-slider')).toEqual([])
  const slider = page.getByRole('slider', { name: 'Timeout' })
  await expect(slider).toHaveAttribute('aria-valuenow', '250')
  await expect(slider).toHaveAttribute('aria-valuetext', '250 ms')
  await slider.focus()
  const steps = [
    ['ArrowRight', '260'],
    ['ArrowUp', '270'],
    ['ArrowLeft', '260'],
    ['Shift+ArrowRight', '360'],
    ['PageDown', '260'],
    ['PageUp', '360'],
    ['End', '1000'],
    ['Home', '0'],
  ]
  for (const [key, value] of steps) {
    await page.keyboard.press(key)
    await expect(slider, key).toHaveAttribute('aria-valuenow', value)
  }
  // Its unit input sets an exact value.
  const exact = page.getByRole('textbox', { name: 'Timeout' })
  await exact.focus()
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.type('0.5s')
  await page.keyboard.press('Enter')
  await expect(slider).toHaveAttribute('aria-valuenow', '500')
  const stepped = page.getByRole('slider', { name: 'Replicas' })
  await stepped.focus()
  await page.keyboard.press('ArrowRight')
  await expect(stepped).toHaveAttribute('aria-valuenow', '4')
})
