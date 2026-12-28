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
 * @param {'iconButtons'|'iconButtonCases'|'triggersAndLabels'} name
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
    // Taken away again, the button's own tooltip and description come back.
    await page.locator('strata-tooltip[for="info"]').evaluate(el => el.remove())
    await expect(page.locator('#info strata-tooltip')).toHaveCount(1)
    await expect(info).toHaveAccessibleDescription('Ctrl+I')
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

  test('a press on an icon button’s own tooltip goes no further than the button', async ({
    page,
  }) => {
    await page.clock.install()
    await open(page)
    await freeze(page)
    await scene(page, 'iconButtonCases')
    await recordChanges(page)
    for (const id of ['search', 'pin']) {
      await page.locator(`#${id}`).hover()
      await page.clock.runFor(500)
      const tip = page.locator(`#${id} strata-tooltip`)
      await expect(tip).toBeVisible()
      await tip.click()
    }
    expect(await clicks(page)).toEqual([])
    expect(await changes(page)).toEqual([])
    await expect(page.getByRole('button', { name: 'Pin' })).toHaveAttribute('aria-pressed', 'false')
  })

  test('a disabled control a page gave a label tooltip still gives its reason as its description', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'triggersAndLabels')
    await expect(page.getByRole('button', { name: 'Run' })).toHaveAccessibleDescription(
      'Nothing to run yet F5'
    )
    await expect(page.getByRole('button', { name: 'Undo' })).toHaveAccessibleDescription(
      'Nothing to undo, Ctrl+Z'
    )
  })

  test('an icon button is a 24, 28 or 32 px square, and its pressed mark sits 4 px in from the sides and 2 px above the bottom edge', async ({
    page,
  }) => {
    for (const theme of [THEMES[0], THEMES[2]]) {
      await open(page, theme)
      await scene(page, 'iconButtons')
      const measured = await page.evaluate(() => {
        const hosts = [...document.querySelectorAll('#icon-buttons strata-icon-button')]
        const sizes = hosts.map(host => {
          const box = host.getBoundingClientRect()
          return `${host.getAttribute('size') ?? 'md'} ${box.width}x${box.height}`
        })
        const marks = hosts
          .filter(host => host.hasAttribute('pressed'))
          .map(host => {
            const button = /** @type {Element} */ (host.shadowRoot?.querySelector('button'))
            const own = getComputedStyle(button)
            const mark = getComputedStyle(button, '::after')
            return {
              side: parseFloat(mark.left) + parseFloat(own.borderLeftWidth),
              bottom: parseFloat(mark.bottom) + parseFloat(own.borderBottomWidth),
              height: parseFloat(mark.borderBottomWidth),
            }
          })
        return { sizes: [...new Set(sizes)].sort(), marks }
      })
      expect(measured.sizes, theme.name).toEqual(['lg 32x32', 'md 28x28', 'sm 24x24'])
      expect(measured.marks.length, theme.name).toBe(4)
      for (const mark of measured.marks)
        expect(mark, theme.name).toEqual({ side: 4, bottom: 2, height: 2 })
    }
  })

  test('a disabled ghost icon button whose popover is open shows no fill, however ghost is spelled', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'triggersAndLabels')
    const fills = await page.evaluate(() =>
      ['explicit', 'implicit'].map(id => {
        const popover = /** @type {any} */ (document.querySelector(`strata-popover[for="${id}"]`))
        popover.show()
        const host = /** @type {HTMLElement} */ (document.getElementById(id))
        host.toggleAttribute('disabled', true)
        const button = /** @type {Element} */ (host.shadowRoot?.querySelector('button'))
        // The fill fades over a short transition, which is finished before it is read.
        for (const animation of button.getAnimations()) animation.finish()
        const fill = [
          button.getAttribute('aria-expanded'),
          getComputedStyle(button).backgroundColor,
        ]
        popover.hide()
        return fill
      })
    )
    expect(fills).toEqual([
      ['true', 'rgba(0, 0, 0, 0)'],
      ['true', 'rgba(0, 0, 0, 0)'],
    ])
  })

  test('in forced-colors mode, a pressed icon button is Highlight with HighlightText, and a disabled one GrayText', async ({
    page,
  }) => {
    await open(page, THEMES[0], { forcedColors: 'active' })
    await scene(page, 'iconButtons')
    const looks = await page.evaluate(() => {
      const sheet = new CSSStyleSheet()
      sheet.replaceSync(
        '.probe { forced-color-adjust: none; background: Highlight; color: HighlightText; border: 1px solid GrayText; outline: 1px solid Canvas; }'
      )
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
      const probe = document.createElement('div')
      probe.className = 'probe'
      document.body.append(probe)
      const p = getComputedStyle(probe)
      // System colours may share a value (HighlightText and Canvas often do), so each is kept raw.
      const system = {
        Highlight: p.backgroundColor,
        HighlightText: p.color,
        GrayText: p.borderTopColor,
        Canvas: p.outlineColor,
      }
      const rows = document.querySelectorAll('#icon-buttons .row')
      const look = (/** @type {number} */ row, /** @type {string} */ selector) => {
        const host = /** @type {Element} */ (rows[row].querySelector(selector))
        const button = /** @type {Element} */ (host.shadowRoot?.querySelector('button'))
        const own = getComputedStyle(button)
        return {
          fill: own.backgroundColor,
          icon: own.color,
          mark: getComputedStyle(button, '::after').borderBottomColor,
        }
      }
      const disabled = /** @type {Element} */ (rows[0].querySelector('[disabled]:not([toggle])'))
      const disabledButton = /** @type {Element} */ (disabled.shadowRoot?.querySelector('button'))
      return {
        system,
        forced: matchMedia('(forced-colors: active)').matches,
        ghostPressed: look(0, '[pressed]:not([disabled])'),
        secondaryPressed: look(1, '[pressed]:not([disabled])'),
        ghostPressedDisabled: look(0, '[pressed][disabled]'),
        secondaryPressedDisabled: look(1, '[pressed][disabled]'),
        disabled: [
          getComputedStyle(disabledButton).color,
          getComputedStyle(disabledButton).borderTopColor,
        ],
      }
    })
    const { system } = looks
    const pressed = {
      fill: system.Highlight,
      icon: system.HighlightText,
      mark: system.HighlightText,
    }
    const pressedDisabled = { fill: system.Canvas, icon: system.GrayText, mark: system.GrayText }
    expect(looks).toEqual({
      system,
      forced: true,
      ghostPressed: pressed,
      secondaryPressed: pressed,
      ghostPressedDisabled: pressedDisabled,
      secondaryPressedDisabled: pressedDisabled,
      disabled: [system.GrayText, system.GrayText],
    })
    // Pressed differs from the page around it, so the state still shows.
    expect(system.Highlight).not.toBe(system.Canvas)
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
