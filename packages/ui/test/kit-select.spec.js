// @ts-check
// The kit's choosers and icon-only button (tasks 0515a to 0515d, ADR 0031). 0515a: an icon button
// is named by its label, which its own tooltip shows with the shortcut; its description is the
// shortcut, or the reason and the shortcut when it is disabled; and a toggle reports `aria-pressed`.
// Tooltip timing runs on Playwright's clock.
import { test, expect } from '../../../tools/testing/playwright.js'
import { seriousViolations } from '../../../tools/testing/axe.js'
import { THEMES, open, noErrors, recordChanges, changes } from './kit-harness.js'

const SCENES = '/packages/ui/test/kit-select-fixtures.js'

/** A point on the page away from every scene, for moving the pointer off. */
const BLANK = { x: 600, y: 500 }

test.afterEach(noErrors)

/**
 * Shows one of kit-select-fixtures.js's scenes in the harness's host.
 * @param {import('@playwright/test').Page} page
 * @param {'iconButtons'|'iconButtonCases'} name
 */
async function scene(page, name) {
  await page.evaluate(async ({ scenes, name }) => (await import(scenes))[name](), {
    scenes: SCENES,
    name,
  })
}

/**
 * Stops the fake clock where it is: once installed, it flows with real time until paused, which
 * would let a slow run pass a tooltip's delays.
 * @param {import('@playwright/test').Page} page
 */
async function freeze(page) {
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
}

/**
 * The page region around some elements, for a clipped snapshot.
 * @param {import('@playwright/test').Locator[]} parts
 */
async function region(...parts) {
  const boxes = await Promise.all(
    parts.map(async part => {
      const found = await part.boundingBox()
      expect(found, `${part} has a box`).not.toBeNull()
      return /** @type {{ x: number, y: number, width: number, height: number }} */ (found)
    })
  )
  const x = Math.max(0, Math.floor(Math.min(...boxes.map(b => b.x)) - 8))
  const y = Math.max(0, Math.floor(Math.min(...boxes.map(b => b.y)) - 8))
  const right = Math.ceil(Math.max(...boxes.map(b => b.x + b.width)) + 8)
  const bottom = Math.ceil(Math.max(...boxes.map(b => b.y + b.height)) + 8)
  return { x, y, width: right - x, height: bottom - y }
}

/** The clicks the document has seen, by the host's id. @param {import('@playwright/test').Page} page */
const clicks = page =>
  page.evaluate(() => /** @type {string[]} */ (/** @type {any} */ (window).clicks))

test.describe('strata-icon-button', () => {
  test('an icon button has an accessible name, and its tooltip shows its shortcut', async ({
    page,
  }) => {
    await page.clock.install()
    await open(page)
    await freeze(page)
    await scene(page, 'iconButtonCases')

    // Named by its label; described by its shortcut alone, not by its label again.
    const search = page.getByRole('button', { name: 'Search', exact: true })
    await expect(search).toHaveAccessibleName('Search')
    await expect(search).toHaveAccessibleDescription('Ctrl+F')

    // Its own tooltip shows the label and the shortcut, and is hidden from assistive technology.
    const tip = page.locator('#search strata-tooltip')
    await search.hover()
    await page.clock.runFor(499)
    await expect(tip).toBeHidden()
    await page.clock.runFor(1)
    await expect(tip).toBeVisible()
    await expect(tip).toContainText('Search')
    await expect(tip.locator('kbd')).toHaveText('Ctrl+F')
    await expect(tip).toHaveAttribute('aria-hidden', 'true')
    await expect(page.getByRole('tooltip')).toHaveCount(0)
    await page.mouse.move(BLANK.x, BLANK.y)
    await page.clock.runFor(1000)
    await expect(tip).toBeHidden()

    // Disabled: the description is the reason and the shortcut, and the tooltip shows the reason
    // with the shortcut, with no second tooltip.
    const closer = page.getByRole('button', { name: 'Close panel' })
    await expect(closer).toHaveAccessibleName('Close panel')
    await expect(closer).toHaveAccessibleDescription('Nothing to close, Ctrl+Shift+E')
    await expect(page.locator('#closer strata-tooltip')).toHaveCount(1)
    await closer.hover()
    await page.clock.runFor(500)
    const reasonTip = page.locator('#closer strata-tooltip')
    await expect(reasonTip).toBeVisible()
    await expect(reasonTip).toContainText('Nothing to close')
    await expect(reasonTip.locator('kbd')).toHaveText('Ctrl+Shift+E')
    await page.mouse.move(BLANK.x, BLANK.y)
    await page.clock.runFor(1000)

    // A button with neither shortcut nor reason has no description.
    await expect(page.getByRole('button', { name: 'Pin' })).toHaveAccessibleDescription('')

    // A tooltip the page gave a button replaces its own, and is its description.
    const info = page.getByRole('button', { name: 'Details' })
    await expect(info).toHaveAccessibleName('Details')
    await expect(info).toHaveAccessibleDescription('Show the details panel')
    await expect(page.locator('#info strata-tooltip')).toHaveCount(0)
    // Taken away again, the button's own tooltip comes back.
    await page.locator('strata-tooltip[for="info"]').evaluate(el => el.remove())
    await expect(page.locator('#info strata-tooltip')).toHaveCount(1)
    await expect(info).toHaveAccessibleDescription('')
  })

  test('an icon button is fully keyboard-operable: Enter and Space activate it, a disabled one ignores them and gives its reason, a toggle flips aria-pressed and reports it, and a new icon or label keeps focus', async ({
    page,
  }) => {
    await page.clock.install()
    await open(page)
    await freeze(page)
    await scene(page, 'iconButtonCases')
    await recordChanges(page)

    await page.keyboard.press('Tab')
    const search = page.getByRole('button', { name: 'Search', exact: true })
    await expect(search).toBeFocused()
    // Keyboard focus shows its tooltip at once.
    await expect(page.locator('#search strata-tooltip')).toBeVisible()
    await page.keyboard.press('Enter')
    await page.keyboard.press(' ')
    expect(await clicks(page)).toEqual(['search', 'search'])

    // A toggle starts unpressed, flips on Space, Enter and a click, and reports each flip.
    await page.keyboard.press('Tab')
    const pin = page.getByRole('button', { name: 'Pin' })
    await expect(pin).toBeFocused()
    await expect(pin).toHaveAttribute('aria-pressed', 'false')
    await page.keyboard.press(' ')
    await expect(pin).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('#pin')).toHaveAttribute('pressed', '')
    await page.keyboard.press('Enter')
    await expect(pin).toHaveAttribute('aria-pressed', 'false')
    await expect(page.locator('#pin')).not.toHaveAttribute('pressed')
    await pin.click()
    await expect(pin).toHaveAttribute('aria-pressed', 'true')
    expect(await changes(page)).toEqual([true, false, true])
    // Setting the state from code reports nothing.
    await page.locator('#pin').evaluate(el => {
      ;/** @type {any} */ (el).pressed = false
    })
    await expect(pin).toHaveAttribute('aria-pressed', 'false')
    expect(await changes(page)).toEqual([true, false, true])

    // A new icon or label redraws the same button, so focus stays on it.
    await pin.focus()
    await page.locator('#pin').evaluate(el => {
      el.setAttribute('icon', 'close')
      el.setAttribute('label', 'Unpin')
    })
    const unpin = page.getByRole('button', { name: 'Unpin' })
    await expect(unpin).toBeFocused()
    await expect(page.locator('#pin strata-icon')).toHaveAttribute('name', 'close')

    // Disabled, it stays a tab stop, ignores Enter, Space and a click, and gives its reason.
    await page.keyboard.press('Tab')
    const closer = page.getByRole('button', { name: 'Close panel' })
    await expect(closer).toBeFocused()
    await expect(closer).toHaveAttribute('aria-disabled', 'true')
    const reasonTip = page.locator('#closer strata-tooltip')
    await expect(reasonTip).toBeVisible()
    await expect(reasonTip).toContainText('Nothing to close')
    await page.keyboard.press('Enter')
    await page.keyboard.press(' ')
    await closer.click({ force: true })
    // The toggle's Space, Enter and click reached the page; nothing on the disabled button did.
    expect(await clicks(page)).toEqual(['search', 'search', 'pin', 'pin', 'pin'])

    // A pressed toggle that is disabled stays pressed.
    await page.keyboard.press('Tab')
    const lock = page.getByRole('button', { name: 'Lock' })
    await expect(lock).toBeFocused()
    await page.keyboard.press(' ')
    await page.keyboard.press('Enter')
    await expect(lock).toHaveAttribute('aria-pressed', 'true')
    expect(await changes(page)).toEqual([true, false, true])
  })

  for (const theme of THEMES)
    test(`icon buttons pass axe in the ${theme.name} theme`, async ({ page }) => {
      await page.clock.install()
      await open(page, theme)
      // axe runs on timers, so the clock keeps flowing here; no delay is measured.
      await scene(page, 'iconButtons')
      expect(await seriousViolations(page)).toEqual([])
      await scene(page, 'iconButtonCases')
      expect(await seriousViolations(page)).toEqual([])
      await page.getByRole('button', { name: 'Search', exact: true }).hover()
      await page.clock.runFor(500)
      await expect(page.locator('#search strata-tooltip')).toBeVisible()
      expect(await seriousViolations(page), 'with a tooltip shown').toEqual([])
    })

  for (const theme of THEMES)
    test(
      `icon buttons match their visual snapshots in the ${theme.name} theme`,
      { tag: '@visual' },
      async ({ page }) => {
        await page.clock.install()
        await open(page, theme)
        await freeze(page)
        await scene(page, 'iconButtons')
        await page.locator('#search').hover()
        await page.clock.runFor(500)
        const tip = page.locator('#search strata-tooltip')
        await expect(tip).toBeVisible()
        await expect(page).toHaveScreenshot(`icon-buttons-${theme.name}.png`, {
          clip: await region(page.locator('#icon-buttons'), tip),
        })
      }
    )
})
