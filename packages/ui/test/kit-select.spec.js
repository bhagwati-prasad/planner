// @ts-check
// The kit's choosers and icon-only button (tasks 0515a to 0515d, ADR 0031). 0515a: an icon button
// is named by its label, which its own tooltip shows with the shortcut; its description is the
// shortcut, or the reason and the shortcut when it is disabled; and a toggle reports `aria-pressed`.
// 0515b: a select is the APG select-only combobox on the shared listbox, with focus kept on it,
// type-ahead, and nothing committed by accident. 0515c: a unit input's unit is a dropdown on the
// same listbox, which re-expresses the stored value and never changes it. Tooltip and type-ahead timing run on Playwright's
// clock.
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
 * @param {'iconButtons'|'iconButtonCases'|'triggersAndLabels'|'selects'|'selectInPopover'|'longSelect'|'unitInputs'} name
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

/**
 * Checks which option a select's combobox points at as its active descendant.
 * @param {import('@playwright/test').Page} page
 * @param {import('@playwright/test').Locator} combobox @param {string} name
 */
async function expectActive(page, combobox, name) {
  const option = page.getByRole('option', { name, exact: true })
  await expect(option).toBeVisible()
  const id = /** @type {string} */ (await option.getAttribute('id'))
  await expect(combobox).toHaveAttribute('aria-activedescendant', id)
}

/** What a scene has reported: each select's value changes, and the keys the page saw. @param {import('@playwright/test').Page} page */
const reported = page =>
  page.evaluate(() => {
    const w = /** @type {any} */ (window)
    return { log: w.log, keys: w.keysSeen }
  })

/** A select's value. @param {import('@playwright/test').Page} page @param {string} id */
const valueOf = (page, id) => page.locator(`#${id}`).evaluate(el => /** @type {any} */ (el).value)

test.describe('strata-select', () => {
  test('a closed select opens on Enter, Space, Down, Up or Alt+Down at its selected option, on Home and End at the ends, and on a typed key, never committing while closed', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'selects')
    const step = page.getByRole('combobox', { name: 'Step unit', exact: true })
    await expect(step).toHaveAttribute('aria-expanded', 'false')
    await expect(step).toHaveAttribute('aria-controls', /.+/)
    await expect(step).toHaveAttribute('aria-haspopup', 'listbox')
    await expect(step).toHaveText('Event')
    await step.focus()
    for (const key of ['Enter', ' ', 'ArrowDown', 'ArrowUp', 'Alt+ArrowDown']) {
      await page.keyboard.press(key)
      await expect(step, key).toHaveAttribute('aria-expanded', 'true')
      await expect(page.getByRole('listbox', { name: 'Step unit' })).toBeVisible()
      await expectActive(page, step, 'Event')
      await page.keyboard.press('Escape')
      await expect(step, key).toHaveAttribute('aria-expanded', 'false')
      await expect(step).not.toHaveAttribute('aria-activedescendant')
      await expect(step).toBeFocused()
    }
    await page.keyboard.press('End')
    await expectActive(page, step, 'Time')
    await page.keyboard.press('Escape')
    await page.keyboard.press('Home')
    await expectActive(page, step, 'Event')
    await page.keyboard.press('Escape')
    // A typed key opens the list and types ahead from the selected option, committing nothing.
    await page.keyboard.press('m')
    await expect(step).toHaveAttribute('aria-expanded', 'true')
    await expectActive(page, step, 'Method call')
    await page.keyboard.press('Escape')
    expect(await valueOf(page, 'step')).toBe('event')

    // With nothing selected, the list opens on the first option, and the placeholder shows.
    const empty = page.getByRole('combobox', { name: 'Kind', exact: true })
    await expect(empty).toHaveText('Mixed')
    await empty.focus()
    await page.keyboard.press('ArrowDown')
    await expectActive(page, empty, 'Constant, one value')
    await page.keyboard.press('Escape')
    expect((await reported(page)).log).toEqual([])
  })

  test('an open select moves by one, by ten and to the ends without wrapping, and commits on Enter, Space, Alt+Up or a click, reporting the value once the list has closed', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'selects')
    const step = page.getByRole('combobox', { name: 'Step unit', exact: true })
    await step.focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('ArrowUp')
    await expectActive(page, step, 'Event')
    await expect(page.getByRole('option', { name: 'Event', exact: true })).toHaveAttribute(
      'aria-selected',
      'true'
    )
    await page.keyboard.press('ArrowDown')
    await expectActive(page, step, 'Hop')
    // The active option is the selected one, as APG's select-only combobox has it.
    await expect(page.getByRole('option', { name: 'Hop', exact: true })).toHaveAttribute(
      'aria-selected',
      'true'
    )
    await expect(page.getByRole('option', { name: 'Event', exact: true })).not.toHaveAttribute(
      'aria-selected',
      'true'
    )
    // A disabled option is reached, and gives its reason in its name.
    await page.keyboard.press('ArrowDown')
    const followed = page.getByRole('option', { name: 'Followed hop, Follow a request first' })
    await expectActive(page, step, 'Followed hop, Follow a request first')
    await expect(followed).toHaveAttribute('aria-disabled', 'true')
    await page.keyboard.press('End')
    await page.keyboard.press('ArrowDown')
    await expectActive(page, step, 'Time')
    await page.keyboard.press('PageUp')
    await expectActive(page, step, 'Event')
    await page.keyboard.press('PageDown')
    await expectActive(page, step, 'Time')
    await page.keyboard.press('Home')
    await expectActive(page, step, 'Event')

    // Enter commits and closes; the change is reported once the list has closed.
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(step).toHaveAttribute('aria-expanded', 'false')
    await expect(step).toHaveText('Hop')
    await expect(page.locator('#step')).toHaveAttribute('value', 'hop')
    // Space, with no query being typed, commits as Enter does.
    await page.keyboard.press(' ')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press(' ')
    await expect(step).toHaveText('Method call')
    // Alt+Up commits and closes.
    await page.keyboard.press('Alt+ArrowDown')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Alt+ArrowUp')
    await expect(step).toHaveAttribute('aria-expanded', 'false')
    await expect(step).toHaveText('Time')
    // A press on the trigger opens the list, and a click on an option commits it; focus stays on
    // the trigger throughout.
    await step.click()
    await expect(step).toHaveAttribute('aria-expanded', 'true')
    await page.getByRole('option', { name: 'Hop', exact: true }).click()
    await expect(step).toHaveAttribute('aria-expanded', 'false')
    await expect(step).toBeFocused()
    await expect(step).toHaveText('Hop')
    // A second press on the trigger closes the list it opened.
    await step.click()
    await expect(step).toHaveAttribute('aria-expanded', 'true')
    await step.click()
    await expect(step).toHaveAttribute('aria-expanded', 'false')
    expect((await reported(page)).log).toEqual([
      { id: 'step', value: 'hop', open: false },
      { id: 'step', value: 'method', open: false },
      { id: 'step', value: 'time', open: false },
      { id: 'step', value: 'hop', open: false },
    ])
  })

  test('Tab commits only an option a key moved to, Escape and a press outside close without change, and a disabled option is reached but never chosen', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'selects')
    const step = page.getByRole('combobox', { name: 'Step unit', exact: true })
    const next = page.getByRole('combobox', { name: 'Kind', exact: true })
    await step.focus()
    // Opened and left with Tab, nothing a key moved to: no change, and focus moves on.
    await page.keyboard.press('Enter')
    await page.keyboard.press('Tab')
    await expect(next).toBeFocused()
    await expect(step).toHaveAttribute('aria-expanded', 'false')
    expect(await valueOf(page, 'step')).toBe('event')
    // The pointer resting on an option makes it active, but Tab still chooses nothing.
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Enter')
    await page.getByRole('option', { name: 'Time', exact: true }).hover()
    await expectActive(page, step, 'Time')
    await page.keyboard.press('Tab')
    await expect(next).toBeFocused()
    expect(await valueOf(page, 'step')).toBe('event')
    // A key moved the active option: Tab commits it.
    await page.keyboard.press('Shift+Tab')
    await expect(step).toBeFocused()
    await page.keyboard.press('Enter')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Tab')
    await expect(next).toBeFocused()
    expect(await valueOf(page, 'step')).toBe('hop')

    // A disabled option is never chosen, by Enter, Space, a click or Tab, and the list stays open.
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await expectActive(page, step, 'Followed hop, Follow a request first')
    await page.keyboard.press('Enter')
    await page.keyboard.press(' ')
    await page
      .getByRole('option', { name: 'Followed hop, Follow a request first' })
      .click({ force: true })
    await expect(step).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('Shift+Tab')
    await expect(step).toHaveAttribute('aria-expanded', 'false')
    expect(await valueOf(page, 'step')).toBe('hop')

    // Escape closes without change and keeps focus; so does a press outside.
    await step.focus()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Escape')
    await expect(step).toHaveAttribute('aria-expanded', 'false')
    await expect(step).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await page.mouse.click(BLANK.x, BLANK.y)
    await expect(step).toHaveAttribute('aria-expanded', 'false')
    expect(await valueOf(page, 'step')).toBe('hop')
    expect((await reported(page)).log).toEqual([{ id: 'step', value: 'hop', open: false }])
  })

  test('a multiple select toggles options on Enter, Space and a click and stays open, marking each with aria-checked', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'selects')
    const tags = page.getByRole('combobox', { name: 'Tags', exact: true })
    // The chosen labels show in option order, whatever order the value was given in.
    await expect(tags).toHaveText('API, Database')
    await tags.focus()
    await page.keyboard.press('Enter')
    const list = page.getByRole('listbox', { name: 'Tags' })
    await expect(list).toHaveAttribute('aria-multiselectable', 'true')
    await expectActive(page, tags, 'API')
    for (const [name, checked] of [
      ['API', 'true'],
      ['Database', 'true'],
      ['Queue', 'false'],
      ['Cache, No caches yet', 'false'],
    ]) {
      const option = page.getByRole('option', { name, exact: true })
      await expect(option, name).toHaveAttribute('aria-checked', checked)
      await expect(option, name).not.toHaveAttribute('aria-selected')
    }
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('option', { name: 'Queue', exact: true })).toHaveAttribute(
      'aria-checked',
      'true'
    )
    await expect(tags).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press(' ')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await page.getByRole('option', { name: 'API', exact: true }).click()
    await expect(tags).toHaveAttribute('aria-expanded', 'true')
    await expect(tags).toBeFocused()
    await page.keyboard.press('Alt+ArrowUp')
    await expect(tags).toHaveAttribute('aria-expanded', 'false')
    await expect(tags).toHaveText('Database')
    expect(await valueOf(page, 'tags')).toEqual(['db'])
    expect((await reported(page)).log).toEqual([
      { id: 'tags', value: ['api', 'db', 'queue'], open: true },
      { id: 'tags', value: ['api', 'db'], open: true },
      { id: 'tags', value: ['db'], open: true },
    ])
  })

  test('type-ahead joins keys typed within 1000 ms, starts afresh after, and joins Space only to a query being typed', async ({
    page,
  }) => {
    await page.clock.install()
    await open(page)
    await freeze(page)
    await scene(page, 'selects')
    const step = page.getByRole('combobox', { name: 'Step unit', exact: true })
    await step.focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('f')
    await expectActive(page, step, 'Followed hop, Follow a request first')
    await page.clock.runFor(999)
    await page.keyboard.press('o')
    await page.clock.runFor(999)
    await page.keyboard.press('l')
    await expectActive(page, step, 'Followed hop, Follow a request first')
    await page.clock.runFor(1000)
    await page.keyboard.press('m')
    await expectActive(page, step, 'Method call')
    await page.clock.runFor(1000)
    await page.keyboard.press('t')
    await expectActive(page, step, 'Time')
    // Typed quickly, a Space joins the query, so it neither commits nor closes.
    await page.clock.runFor(1000)
    for (const key of ['m', 'e', 't', 'h', 'o', 'd', ' ', 'c']) await page.keyboard.press(key)
    await expectActive(page, step, 'Method call')
    await expect(step).toHaveAttribute('aria-expanded', 'true')
    expect(await valueOf(page, 'step')).toBe('event')
    // Once the query has lapsed, Space commits.
    await page.clock.runFor(1000)
    await page.keyboard.press(' ')
    await expect(step).toHaveAttribute('aria-expanded', 'false')
    expect(await valueOf(page, 'step')).toBe('method')
  })

  test('a select keeps typed keys, Backspace and Delete from the page, but not Escape or Tab while closed', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'selects')
    const step = page.getByRole('combobox', { name: 'Step unit', exact: true })
    await step.focus()
    await page.keyboard.press('v')
    await page.keyboard.press('Escape')
    await page.evaluate(() => {
      const w = /** @type {any} */ (window)
      w.keysSeen = []
    })
    for (const key of ['v', 'Backspace', 'Delete']) await page.keyboard.press(key)
    await page.keyboard.press('Escape')
    await expect(step).toHaveAttribute('aria-expanded', 'false')
    await page.keyboard.press('Backspace')
    await page.keyboard.press('Delete')
    await page.keyboard.press('Escape')
    await page.keyboard.press('Tab')
    expect((await reported(page)).keys).toEqual(['Escape', 'Tab'])
  })

  test('inside a popover, Escape closes only the list, and a press in the list keeps the popover open', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'selectInPopover')
    await page.getByRole('button', { name: 'Options' }).click()
    const popover = page.getByRole('dialog', { name: 'Run options' })
    await expect(popover).toBeVisible()
    const seed = page.getByRole('combobox', { name: 'Seed source', exact: true })
    await seed.click()
    await expect(seed).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('Escape')
    await expect(seed).toHaveAttribute('aria-expanded', 'false')
    await expect(popover).toBeVisible()
    await expect(seed).toBeFocused()
    await seed.click()
    await page.getByRole('option', { name: 'Random', exact: true }).click()
    await expect(seed).toHaveAttribute('aria-expanded', 'false')
    await expect(popover).toBeVisible()
    expect(await valueOf(page, 'inner')).toBe('random')
    // Closing the popover closes a list open inside it.
    await seed.click()
    await page.getByRole('button', { name: 'Options' }).click()
    await expect(popover).toBeHidden()
    // Hidden with the popover, the field is found by its part rather than its role.
    await expect(page.locator('#inner [part="trigger"]')).toHaveAttribute('aria-expanded', 'false')
    expect(await valueOf(page, 'inner')).toBe('random')
  })

  test('options set while the list is open keep its active option, a value set moves only the choice, and becoming disabled closes it', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'selects')
    const kind = page.getByRole('combobox', { name: 'Distribution kind', exact: true })
    await kind.focus()
    await page.keyboard.press('Enter')
    await expectActive(page, kind, 'Lognormal, median and p99')
    await page.keyboard.press('ArrowUp')
    await expectActive(page, kind, 'Normal, mean and spread')
    await page.locator('#kind').evaluate(async (el, fixtures) => {
      const { KINDS } = await import(fixtures)
      const kind = /** @type {any} */ (el)
      kind.options = [{ value: 'pareto', label: 'Pareto', group: 'Simple' }, ...KINDS]
    }, SCENES)
    await expect(page.getByRole('option', { name: 'Pareto', exact: true })).toBeVisible()
    await expectActive(page, kind, 'Normal, mean and spread')
    await expect(kind).toBeFocused()
    // A value set from code moves the choice, not the active option, and reports nothing.
    await page.locator('#kind').evaluate(el => {
      const kind = /** @type {any} */ (el)
      kind.value = 'uniform'
    })
    await expect(kind).toHaveText('Uniform')
    await expectActive(page, kind, 'Normal, mean and spread')
    await expect(
      page.getByRole('option', { name: 'Uniform, min to max', exact: true })
    ).toHaveAttribute('part', /\bselected\b/)
    await page.locator('#kind').evaluate(el => el.setAttribute('disabled', ''))
    await expect(kind).toHaveAttribute('aria-expanded', 'false')
    await expect(kind).toHaveAttribute('aria-disabled', 'true')
    // A value no option has is kept and shown as it is.
    await page.locator('#kind').evaluate(el => {
      const kind = /** @type {any} */ (el)
      kind.removeAttribute('disabled')
      kind.value = 'weibull'
    })
    await expect(kind).toHaveText('weibull')
    expect(await valueOf(page, 'kind')).toBe('weibull')
    expect((await reported(page)).log).toEqual([])
  })

  test("the layer writes an anchor's width for its overlay, and a long list is placed at its capped height", async ({
    page,
  }) => {
    await open(page)
    const followed = await page.evaluate(async () => {
      const { follow } = await import('/packages/ui/src/elements/kit/layer.js')
      const host = /** @type {HTMLElement} */ (document.getElementById('host'))
      const anchor = document.createElement('button')
      anchor.textContent = 'An anchor with some width'
      const surface = document.createElement('div')
      surface.popover = 'manual'
      surface.textContent = 'Overlay'
      host.replaceChildren(anchor, surface)
      surface.showPopover()
      /** @type {string[]} */
      const writes = []
      const sheet = /** @type {CSSStyleSheet} */ (
        /** @type {unknown} */ ({ replaceSync: (/** @type {string} */ text) => writes.push(text) })
      )
      const stop = follow(surface, anchor, { side: 'bottom' }, sheet, () => {})
      stop()
      return { writes, width: anchor.getBoundingClientRect().width }
    })
    expect(followed.writes).toHaveLength(2)
    for (const write of followed.writes)
      expect(write).toContain(`--st-overlay-anchor-width: ${followed.width}px`)

    await scene(page, 'longSelect')
    const long = page.getByRole('combobox', { name: 'Component', exact: true })
    await long.click()
    const list = page.getByRole('listbox', { name: 'Component' })
    await expect(list).toBeVisible()
    const placed = await page.evaluate(() => {
      const select = /** @type {Element} */ (document.getElementById('long'))
      const root = /** @type {ShadowRoot} */ (select.shadowRoot)
      const trigger = /** @type {Element} */ (root.querySelector('[role="combobox"]'))
      const listbox = /** @type {HTMLElement} */ (root.querySelector('[role="listbox"]'))
      const row = /** @type {Element} */ (root.querySelector('[role="option"]'))
      const t = trigger.getBoundingClientRect()
      const l = listbox.getBoundingClientRect()
      return {
        roomAbove: t.top,
        roomBelow: document.documentElement.clientHeight - t.bottom,
        below: l.top >= t.bottom,
        rows: l.height / row.getBoundingClientRect().height,
        scrolls: listbox.scrollHeight > listbox.clientHeight,
      }
    })
    // Laid out so that the full list would flip above; the capped one fits below.
    expect(placed.roomAbove).toBeGreaterThan(placed.roomBelow)
    expect(placed).toMatchObject({ below: true, scrolls: true })
    expect(placed.rows).toBeGreaterThan(10.4)
    expect(placed.rows).toBeLessThan(11)
  })

  test('type-ahead starts afresh each time the list opens, however it last closed', async ({
    page,
  }) => {
    await page.clock.install()
    await open(page)
    await freeze(page)
    await scene(page, 'selects')
    const step = page.getByRole('combobox', { name: 'Step unit', exact: true })
    await step.focus()
    await page.keyboard.press('h')
    await expectActive(page, step, 'Hop')
    await page.keyboard.press('Enter')
    await page.clock.runFor(300)
    await page.keyboard.press('m')
    await expectActive(page, step, 'Method call')
    await page.keyboard.press('Escape')
    await page.keyboard.press('t')
    await page.getByRole('option', { name: 'Event', exact: true }).click()
    await page.clock.runFor(200)
    await page.keyboard.press('h')
    await expectActive(page, step, 'Hop')
  })

  test('a press anywhere in the list keeps focus on the field, and focus the list takes goes back to it', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'selects')
    const kind = page.getByRole('combobox', { name: 'Distribution kind', exact: true })
    await kind.click()
    const shaped = page.locator('#kind [role="group"]').nth(1)
    const band = await shaped.boundingBox()
    expect(band).not.toBeNull()
    const { x, y, width } = /** @type {{ x: number, y: number, width: number }} */ (band)
    // Between the two groups: the hairline's padding, outside every option and heading. Focus
    // never even leaves the field.
    await page.locator('#kind').evaluate(el => {
      const w = /** @type {any} */ (window)
      w.focusLeft = 0
      // Focus moving between two parts of one shadow tree is seen only inside it.
      el.shadowRoot?.addEventListener('focusout', () => w.focusLeft++)
    })
    await page.mouse.click(x + width / 2, y + 2)
    await expect(kind).toBeFocused()
    expect(await page.evaluate(() => /** @type {any} */ (window).focusLeft)).toBe(0)
    await expect(kind).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('ArrowDown')
    await expectActive(page, kind, 'Empirical, Import samples first')
    // A press on the list's scrollbar can focus the list in some engines: focus goes straight back.
    await page
      .locator('#kind [role="listbox"]')
      .evaluate(el => /** @type {HTMLElement} */ (el).focus())
    await expect(kind).toBeFocused()
    await expect(kind).toHaveAttribute('aria-expanded', 'true')
  })

  test('held keys act once, Alt+Down on an open list moves nothing, and Alt+Up on a closed one goes no further', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'selects')
    const tags = page.getByRole('combobox', { name: 'Tags', exact: true })
    await tags.focus()
    for (const key of ['Enter', 'Enter', 'Enter']) await page.keyboard.down(key)
    await page.keyboard.up('Enter')
    await expect(tags).toHaveAttribute('aria-expanded', 'true')
    for (const key of [' ', ' ', ' ']) await page.keyboard.down(key)
    await page.keyboard.up(' ')
    expect((await reported(page)).log).toEqual([{ id: 'tags', value: ['db'], open: true }])
    await page.keyboard.press('Escape')

    const step = page.getByRole('combobox', { name: 'Step unit', exact: true })
    await step.click()
    await page.getByRole('option', { name: 'Time', exact: true }).hover()
    await page.keyboard.press('Alt+ArrowDown')
    await page.keyboard.press('Tab')
    expect(await valueOf(page, 'step')).toBe('event')

    await step.focus()
    await page.evaluate(() => {
      const w = /** @type {any} */ (window)
      w.keysSeen = []
    })
    await page.keyboard.press('Alt+ArrowUp')
    // The page sees the Alt key's own keydown, as for any modifier, but never the arrow.
    expect(
      (await reported(page)).keys.filter((/** @type {string} */ key) => key !== 'Alt')
    ).toEqual([])
  })

  test('a list closes when focus leaves its field, as when another select opens from a shortcut', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'selects')
    const step = page.getByRole('combobox', { name: 'Step unit', exact: true })
    const kind = page.getByRole('combobox', { name: 'Distribution kind', exact: true })
    await step.focus()
    await page.keyboard.press('ArrowDown')
    await page.locator('#kind').evaluate(el => /** @type {any} */ (el).show())
    await expect(kind).toBeFocused()
    await expect(kind).toHaveAttribute('aria-expanded', 'true')
    await expect(step).toHaveAttribute('aria-expanded', 'false')
    await page.locator('#after').evaluate(el => /** @type {HTMLElement} */ (el).focus())
    await expect(kind).toHaveAttribute('aria-expanded', 'false')
    expect(await valueOf(page, 'step')).toBe('event')
    expect(await valueOf(page, 'kind')).toBe('lognormal')
  })

  test('a tooltip a list opened over stays hidden while its field has focus, so one Escape closes the list', async ({
    page,
  }) => {
    await page.clock.install()
    await open(page)
    await freeze(page)
    await scene(page, 'selects')
    await page.evaluate(async fixtures => {
      const { make } = await import(fixtures)
      const sheet = /** @type {HTMLElement} */ (document.getElementById('selects'))
      sheet.append(make('strata-tooltip', { for: 'step' }, 'How far a step goes'))
    }, '/packages/ui/test/kit-fixtures.js')
    const step = page.getByRole('combobox', { name: 'Step unit', exact: true })
    // Given to a kit control, it describes a part in another tree by text, so it is found by its
    // element rather than its role.
    const tip = page.locator('strata-tooltip[for="step"]')
    await step.hover()
    await page.clock.runFor(600)
    await expect(tip).toBeVisible()
    await step.click()
    await expect(step).toHaveAttribute('aria-expanded', 'true')
    await expect(tip).toBeHidden()
    await page.mouse.move(BLANK.x, BLANK.y)
    await page.clock.runFor(200)
    await step.hover()
    await page.clock.runFor(600)
    await expect(tip).toBeHidden()
    await page.keyboard.press('Escape')
    await expect(step).toHaveAttribute('aria-expanded', 'false')
  })

  test('properties and children given before a select is defined reach it', async ({ page }) => {
    await open(page)
    const result = await page.evaluate(async () => {
      const { make } = await import('/packages/ui/test/kit-fixtures.js')
      const kit = await import('/packages/ui/src/elements/kit/index.js')
      const host = /** @type {HTMLElement} */ (document.getElementById('host'))
      const single = /** @type {any} */ (make('test-late-select', { label: 'Late' }))
      single.options = [
        { value: 'a', label: 'Alpha' },
        { value: 'b', label: 'Beta' },
      ]
      single.value = 'b'
      single.disabled = true
      const several = /** @type {any} */ (
        make('test-late-select', { label: 'Several', multiple: '' })
      )
      several.options = [
        { value: 'a', label: 'Alpha' },
        { value: 'b', label: 'Beta' },
      ]
      several.value = ['b', 'a']
      const marked = make(
        'test-late-select',
        { label: 'Marked', value: 'y' },
        make('option', { value: 'x' }, 'Ex'),
        make('option', { value: 'y' }, 'Why')
      )
      host.replaceChildren(single, several, marked)
      customElements.define('test-late-select', class extends kit.StrataSelect {})
      const trigger = (/** @type {Element} */ el) =>
        /** @type {Element} */ (el.shadowRoot?.querySelector('[role="combobox"]'))
      return {
        single: [trigger(single).textContent, trigger(single).getAttribute('aria-disabled')],
        several: trigger(several).textContent,
        marked: trigger(marked).textContent,
        shadowed: ['options', 'value', 'disabled'].filter(name => Object.hasOwn(single, name)),
      }
    })
    expect(result).toEqual({
      single: ['Beta', 'true'],
      several: 'Alpha, Beta',
      marked: 'Why',
      shadowed: [],
    })
  })

  test('options edited in place and set again are drawn again, and so is a list switched between single and multiple', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'selects')
    const kind = page.getByRole('combobox', { name: 'Distribution kind', exact: true })
    await kind.click()
    await page.keyboard.press('Escape')
    await page.locator('#kind').evaluate(el => {
      const select = /** @type {any} */ (el)
      const options = select.options
      options[0].label = 'Fixed'
      select.options = options
    })
    await kind.click()
    await expect(page.getByRole('option', { name: 'Fixed, one value', exact: true })).toBeVisible()
    await page.keyboard.press('Escape')

    const step = page.getByRole('combobox', { name: 'Step unit', exact: true })
    await step.focus()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await expectActive(page, step, 'Hop')
    await page.locator('#step').evaluate(el => el.setAttribute('multiple', ''))
    await expect(page.getByRole('option', { name: 'Hop', exact: true })).toHaveClass(/\bactive\b/)
    await page.locator('#step').evaluate(el => el.removeAttribute('multiple'))
    await expectActive(page, step, 'Hop')
    await expect(page.getByRole('option', { name: 'Hop', exact: true })).toHaveAttribute(
      'aria-selected',
      'true'
    )
  })

  test("a select moved to another document while open leaves the page's overlay layer", async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'selects')
    const step = page.getByRole('combobox', { name: 'Step unit', exact: true })
    await step.focus()
    await page.keyboard.press('ArrowDown')
    await expect(step).toHaveAttribute('aria-expanded', 'true')
    const expanded = await page.locator('#step').evaluate(el => {
      // A document of the same window, so the element keeps its class in every engine: one in
      // a frame takes the frame's prototypes in Firefox.
      const other = document.implementation.createHTMLDocument('elsewhere')
      other.body.append(el)
      const trigger = /** @type {Element} */ (el.shadowRoot?.querySelector('[role="combobox"]'))
      return trigger.getAttribute('aria-expanded')
    })
    expect(expanded).toBe('false')
    await page.evaluate(() => {
      const w = /** @type {any} */ (window)
      w.keysSeen = []
    })
    await page.locator('#after').focus()
    await page.keyboard.press('Escape')
    expect((await reported(page)).keys).toEqual(['Escape'])
  })

  test('an overlay moved to another document while open still closes out of the page layer', async ({
    page,
  }) => {
    await open(page)
    const states = await page.evaluate(async () => {
      const { open, close, isOpen } = await import('/packages/ui/src/elements/kit/layer.js')
      const host = /** @type {HTMLElement} */ (document.getElementById('host'))
      const anchor = document.createElement('button')
      anchor.textContent = 'Anchor'
      const surface = document.createElement('div')
      surface.popover = 'manual'
      surface.textContent = 'Overlay'
      host.replaceChildren(anchor, surface)
      /** @type {import('../src/elements/kit/layer.js').Overlay} */
      const overlay = { surface, anchor: () => anchor, dismiss: () => close(overlay) }
      open(overlay)
      // Moved while open, it is still open in the page it opened in, and closing it leaves that page.
      document.implementation.createHTMLDocument('elsewhere').body.append(surface)
      const moved = isOpen(overlay)
      close(overlay)
      const w = /** @type {any} */ (window)
      w.keysSeen = []
      document.addEventListener('keydown', event => w.keysSeen.push(event.key))
      return { moved, closed: isOpen(overlay) }
    })
    expect(states).toEqual({ moved: true, closed: false })
    await page.keyboard.press('Escape')
    expect(await page.evaluate(() => /** @type {any} */ (window).keysSeen)).toEqual(['Escape'])
  })

  test('Page Up and Page Down move ten options and stop at the ends', async ({ page }) => {
    await open(page)
    await scene(page, 'longSelect')
    const long = page.getByRole('combobox', { name: 'Component', exact: true })
    await long.focus()
    await page.keyboard.press('Enter')
    await expectActive(page, long, 'Component 1')
    for (const [key, name] of [
      ['PageDown', 'Component 11'],
      ['PageDown', 'Component 21'],
      ['PageUp', 'Component 11'],
      ['End', 'Component 30'],
      ['PageDown', 'Component 30'],
      ['PageUp', 'Component 20'],
      ['Home', 'Component 1'],
      ['PageUp', 'Component 1'],
    ]) {
      await page.keyboard.press(key)
      await expectActive(page, long, name)
    }
  })

  test('a list is as wide as its field, but never wider than the room it has', async ({ page }) => {
    await open(page)
    await scene(page, 'longSelect')
    await page.evaluate(() => {
      const sheet = new CSSStyleSheet()
      sheet.replaceSync('#long { width: 3000px; }')
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
    })
    await page.getByRole('combobox', { name: 'Component', exact: true }).focus()
    await page.keyboard.press('Enter')
    const popup = page.locator('#long [part="popup"]')
    await expect(popup).toBeVisible()
    const box = /** @type {{ x: number, width: number }} */ (await popup.boundingBox())
    const viewport = await page.evaluate(() => document.documentElement.clientWidth)
    expect(box.x).toBeGreaterThanOrEqual(8)
    expect(box.x + box.width).toBeLessThanOrEqual(viewport - 8)
  })

  test('the status says "No options" only while an empty list is open', async ({ page }) => {
    await open(page)
    await page.evaluate(async scenes => (await import(scenes)).customSelect([]), SCENES)
    const custom = page.getByRole('combobox', { name: 'Custom', exact: true })
    const status = page.locator('#custom [role="status"]')
    await expect(status).toHaveText('')
    await custom.focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('#custom [part="status"]')).toHaveText('No options')
    await expect(status).toHaveText('No options')
    await page.keyboard.press('Escape')
    await expect(status).toHaveText('')
  })

  test('an active option that is also chosen is still highlighted, and an ungrouped option after a group is set apart', async ({
    page,
  }) => {
    await open(page)
    await page.evaluate(
      async scenes =>
        (await import(scenes)).customSelect(
          [
            { value: 'a', label: 'Alpha', group: 'Letters' },
            { value: 'b', label: 'Beta', group: 'Letters' },
            { value: 'n', label: 'None' },
          ],
          { value: 'b' }
        ),
      SCENES
    )
    const custom = page.getByRole('combobox', { name: 'Custom', exact: true })
    await custom.focus()
    await page.keyboard.press('Enter')
    const looks = await page.evaluate(() => {
      const root = /** @type {ShadowRoot} */ (document.getElementById('custom')?.shadowRoot)
      const rows = [...root.querySelectorAll('[role="option"]')]
      for (const row of rows) for (const animation of row.getAnimations()) animation.finish()
      const probe = document.createElement('div')
      const sheet = new CSSStyleSheet()
      sheet.replaceSync('.subtle-probe { background: var(--st-color-bg-subtle); }')
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
      probe.className = 'subtle-probe'
      document.body.append(probe)
      return {
        subtle: getComputedStyle(probe).backgroundColor,
        chosenActive: getComputedStyle(rows[1]).backgroundColor,
        apart: getComputedStyle(/** @type {Element} */ (root.querySelector('[role="group"]')))
          .borderBottomWidth,
      }
    })
    expect(looks.chosenActive).toBe(looks.subtle)
    expect(looks.apart).toBe('1px')
  })

  test('in forced-colors mode, the keyboard ring shows on a chosen option, and disabled options are GrayText', async ({
    page,
  }) => {
    await open(page, THEMES[0], { forcedColors: 'active' })
    await scene(page, 'selects')
    await page.locator('#tags').evaluate(el => {
      const tags = /** @type {any} */ (el)
      tags.value = ['api', 'cache']
    })
    /**
     * Reads system colours, and the computed looks of parts of a select's rows, each named by its
     * row's index and a selector inside it, or none for the row itself.
     * @param {string} id @param {Record<string, [number, string|null]>} picks
     */
    const looks = (id, picks) =>
      page.evaluate(
        ({ id, picks }) => {
          const sheet = new CSSStyleSheet()
          sheet.replaceSync(
            '.system-probe { forced-color-adjust: none; background: Highlight; color: HighlightText; border: 1px solid GrayText; outline: 1px solid Canvas; }'
          )
          document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
          const probe = document.createElement('div')
          probe.className = 'system-probe'
          document.body.append(probe)
          const p = getComputedStyle(probe)
          const system = {
            Highlight: p.backgroundColor,
            HighlightText: p.color,
            GrayText: p.borderTopColor,
            Canvas: p.outlineColor,
          }
          const root = /** @type {ShadowRoot} */ (document.getElementById(id)?.shadowRoot)
          const rows = [...root.querySelectorAll('[role="option"]')]
          /** @type {Record<string, Record<string, string>>} */
          const read = {}
          for (const [name, [index, selector]] of Object.entries(picks)) {
            const row = rows[index]
            const el = /** @type {Element} */ (selector ? row.querySelector(selector) : row)
            const style = getComputedStyle(el)
            read[name] = {
              fill: style.backgroundColor,
              text: style.color,
              border: style.borderTopColor,
              ring: style.outlineColor,
            }
          }
          return { system, read }
        },
        { id, picks }
      )
    const kind = page.getByRole('combobox', { name: 'Distribution kind', exact: true })
    await kind.focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('ArrowDown')
    const single = await looks('kind', {
      chosen: [3, null],
      disabled: [4, null],
      disabledIcon: [4, '.option-icon'],
      disabledReason: [4, '.description'],
    })
    const { system } = single
    // The keyboard ring on a chosen, Highlight row is HighlightText, so it shows.
    expect(single.read.chosen.fill).toBe(system.Highlight)
    expect(single.read.chosen.ring).toBe(system.HighlightText)
    for (const part of ['disabled', 'disabledIcon', 'disabledReason'])
      expect(single.read[part].text, part).toBe(system.GrayText)
    await page.keyboard.press('Escape')

    const tags = page.getByRole('combobox', { name: 'Tags', exact: true })
    await tags.focus()
    await page.keyboard.press('Enter')
    const several = await looks('tags', {
      chosenDisabled: [3, null],
      chosenDisabledBox: [3, '.mark'],
    })
    // A chosen option that is disabled is GrayText, as a disabled checked box is.
    expect(several.read.chosenDisabled.fill).toBe(system.GrayText)
    expect(several.read.chosenDisabled.text).toBe(system.Canvas)
    expect(several.read.chosenDisabledBox.fill).toBe(system.Canvas)
    expect(several.read.chosenDisabledBox.border).toBe(system.Canvas)
  })

  for (const theme of THEMES)
    test(`selects pass axe, closed and open, in the ${theme.name} theme`, async ({ page }) => {
      await open(page, theme)
      await scene(page, 'selects')
      expect(await seriousViolations(page), 'closed').toEqual([])
      for (const name of ['Distribution kind', 'Tags']) {
        const select = page.getByRole('combobox', { name, exact: true })
        await select.focus()
        await page.keyboard.press('Enter')
        await expect(select).toHaveAttribute('aria-expanded', 'true')
        expect(await seriousViolations(page), `${name} open`).toEqual([])
        await page.keyboard.press('Escape')
      }
    })

  for (const theme of THEMES) {
    test(
      `closed selects match their visual snapshot in the ${theme.name} theme`,
      { tag: '@visual' },
      async ({ page }) => {
        await open(page, theme)
        await scene(page, 'selects')
        await page.mouse.move(BLANK.x, BLANK.y)
        await expect(page.locator('#selects')).toHaveScreenshot(`selects-${theme.name}.png`)
      }
    )

    test(
      `an open select matches its visual snapshot in the ${theme.name} theme`,
      { tag: '@visual' },
      async ({ page }) => {
        await open(page, theme)
        await scene(page, 'selects')
        await page.mouse.move(BLANK.x, BLANK.y)
        const kind = page.getByRole('combobox', { name: 'Distribution kind', exact: true })
        await kind.focus()
        await page.keyboard.press('Enter')
        await page.keyboard.press('ArrowUp')
        const list = page.getByRole('listbox', { name: 'Distribution kind' })
        await expect(list).toBeVisible()
        await expect(page).toHaveScreenshot(`select-open-${theme.name}.png`, {
          clip: await region(kind, list),
        })
      }
    )

    test(
      `an open multiple select matches its visual snapshot in the ${theme.name} theme`,
      { tag: '@visual' },
      async ({ page }) => {
        await open(page, theme)
        await scene(page, 'selects')
        await page.mouse.move(BLANK.x, BLANK.y)
        const tags = page.getByRole('combobox', { name: 'Tags', exact: true })
        await tags.focus()
        await page.keyboard.press('Enter')
        const list = page.getByRole('listbox', { name: 'Tags' })
        await expect(list).toBeVisible()
        await expect(page).toHaveScreenshot(`select-multiple-${theme.name}.png`, {
          clip: await region(tags, list),
        })
      }
    )
  }
})

/** What a unit scene has reported. @param {import('@playwright/test').Page} page */
const unitReports = page =>
  page.evaluate(() => {
    const w = /** @type {any} */ (window)
    return { units: w.units, values: w.values }
  })

/** A unit input's value and unit. @param {import('@playwright/test').Page} page @param {string} id */
const fieldOf = (page, id) =>
  page.locator(`#${id}`).evaluate(el => [/** @type {any} */ (el).value, el.getAttribute('unit')])

test.describe('the unit dropdown', () => {
  test('stepping a field shown in a coarser unit moves whole display units in canonical units, and a small value never shows as 0', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'unitInputs')
    await page.locator('#timeout').evaluate(el => el.setAttribute('unit', 'min'))
    const timeout = page.getByRole('textbox', { name: 'Timeout' })
    await expect(timeout).toHaveValue('0.033333')
    await timeout.focus()
    await page.keyboard.press('ArrowUp')
    expect(await fieldOf(page, 'timeout')).toEqual([62_000, 'min'])
    await page.keyboard.press('ArrowDown')
    expect(await fieldOf(page, 'timeout')).toEqual([2000, 'min'])
    // 1 ms in hours keeps three significant digits rather than rounding to 0.
    await page.locator('#timeout').evaluate(el => {
      el.setAttribute('unit', 'h')
      const field = /** @type {any} */ (el)
      field.value = 1
    })
    await expect(timeout).toHaveValue('0.000000278')
  })

  test('choosing another unit in a millisecond unit input\u2019s dropdown keeps the stored value in milliseconds', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'unitInputs')
    const timeout = page.getByRole('textbox', { name: 'Timeout' })
    await expect(timeout).toHaveValue('2,000')
    const unit = page.getByRole('combobox', { name: 'Timeout unit', exact: true })
    await expect(unit).toHaveText('ms')
    await unit.focus()
    await page.keyboard.press('Enter')
    // Each unit shows the value in that unit.
    await expect(page.getByRole('option', { name: 's, 2', exact: true })).toBeVisible()
    await expect(page.getByRole('option', { name: 'min, 0.033333', exact: true })).toBeVisible()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(unit).toHaveAttribute('aria-expanded', 'false')
    await expect(timeout).toHaveValue('2')
    await expect(unit).toHaveText('s')
    expect(await fieldOf(page, 'timeout')).toEqual([2000, 's'])
    expect(await unitReports(page)).toEqual({ units: [['Timeout', 's']], values: [] })
    // A bare number typed next is read in the new unit.
    await timeout.fill('3')
    await page.keyboard.press('Enter')
    expect(await fieldOf(page, 'timeout')).toEqual([3000, 's'])
    expect(await unitReports(page)).toEqual({
      units: [['Timeout', 's']],
      values: [['Timeout', 3000]],
    })
  })

  test('the unit is the field\u2019s second tab stop, fully keyboard-operable with type-ahead, with one ring at a time', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'unitInputs')
    const timeout = page.getByRole('textbox', { name: 'Timeout' })
    const unit = page.getByRole('combobox', { name: 'Timeout unit', exact: true })
    await timeout.focus()
    await page.keyboard.press('Tab')
    await expect(unit).toBeFocused()
    await expect(unit).toHaveAttribute('aria-haspopup', 'listbox')
    /** Which of the field and its unit draw a focus ring. */
    const rings = () =>
      page.locator('#timeout').evaluate(el => {
        const root = /** @type {ShadowRoot} */ (el.shadowRoot)
        const style = (/** @type {string} */ s) =>
          getComputedStyle(/** @type {Element} */ (root.querySelector(s))).outlineStyle
        return { field: style('.field'), unit: style('[part="unit-trigger"]') }
      })
    expect(await rings()).toEqual({ field: 'none', unit: 'solid' })
    await page.keyboard.press('Shift+Tab')
    await expect(timeout).toBeFocused()
    expect(await rings()).toEqual({ field: 'solid', unit: 'none' })
    // Type-ahead on the closed unit opens the list and cycles the units starting with "m".
    await unit.focus()
    await page.keyboard.press('m')
    await expect(unit).toHaveAttribute('aria-expanded', 'true')
    await expectActive(page, unit, 'min, 0.033333')
    await page.keyboard.press('m')
    await expectActive(page, unit, 'ms, 2,000')
    await page.keyboard.press('Escape')
    await expect(unit).toHaveAttribute('aria-expanded', 'false')
    await expect(unit).toBeFocused()
    expect(await fieldOf(page, 'timeout')).toEqual([2000, 'ms'])

    // An edit not yet committed commits in the old unit when focus moves to the unit.
    await timeout.fill('3')
    await page.keyboard.press('Tab')
    expect(await fieldOf(page, 'timeout')).toEqual([3, 'ms'])
    // Refused text and its message stay when the unit changes.
    await timeout.fill('soon')
    await page.keyboard.press('Tab')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(timeout).toHaveValue('soon')
    await expect(timeout).toHaveAttribute('aria-invalid', 'true')
    expect(await fieldOf(page, 'timeout')).toEqual([3, 's'])

    // A rate's units carry its noun; a field limited by `units` offers those.
    const rate = page.getByRole('combobox', { name: 'Arrivals unit', exact: true })
    await rate.focus()
    await page.keyboard.press('Enter')
    for (const name of ['req/s, 850', 'req/min, 51,000', 'req/h, 3,060,000'])
      await expect(page.getByRole('option', { name, exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    const windowUnit = page.getByRole('combobox', { name: 'Window unit', exact: true })
    await windowUnit.focus()
    await page.keyboard.press('Enter')
    await expect(
      page.getByRole('listbox', { name: 'Window unit' }).getByRole('option')
    ).toHaveCount(2)
    await page.keyboard.press('Escape')

    // No alternatives, disabled, or the slider's exact field: the unit is plain text.
    for (const label of ['Share', 'Latency', 'Delay'])
      await expect(page.getByRole('combobox', { name: `${label} unit`, exact: true })).toHaveCount(
        0
      )
    await expect(page.locator('#latency').getByText('ms', { exact: true })).toBeVisible()
    expect((await unitReports(page)).units).toEqual([['Timeout', 's']])
  })

  test('stepping in a unit whose factor is not a whole number adds exactly one, and a long value keeps every digit', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'unitInputs')
    await page.locator('#rate').evaluate(el => el.setAttribute('unit', 'req/h'))
    const arrivals = page.getByRole('textbox', { name: 'Arrivals' })
    await expect(arrivals).toHaveValue('3,060,000')
    await arrivals.focus()
    await page.keyboard.press('ArrowUp')
    await expect(arrivals).toHaveValue('3,060,001')
    await page.keyboard.press('Shift+ArrowUp')
    await expect(arrivals).toHaveValue('3,060,011')
    await page.locator('#payload').evaluate(el => {
      el.setAttribute('unit', 'B')
      const field = /** @type {any} */ (el)
      field.value = 1_234_567_890_123
    })
    await page.getByRole('textbox', { name: 'Payload' }).focus()
    await page.keyboard.press('ArrowUp')
    expect(await fieldOf(page, 'payload')).toEqual([1_234_567_890_124, 'B'])
  })

  test('a unit that stops being a dropdown while it has focus hands focus to the number', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'unitInputs')
    const timeout = page.getByRole('textbox', { name: 'Timeout' })
    const unit = page.getByRole('combobox', { name: 'Timeout unit', exact: true })
    await unit.focus()
    await page.locator('#timeout').evaluate(el => el.setAttribute('disabled', ''))
    await expect(timeout).toBeFocused()
    await page.locator('#timeout').evaluate(el => el.removeAttribute('disabled'))
    await unit.focus()
    await page.keyboard.press('Enter')
    await expect(unit).toHaveAttribute('aria-expanded', 'true')
    await page.locator('#timeout').evaluate(el => el.setAttribute('units', ''))
    await expect(timeout).toBeFocused()
    await expect(page.getByRole('listbox', { name: 'Timeout unit' })).toHaveCount(0)
  })

  test('a unit input with no unit leaves no room for one', async ({ page }) => {
    await open(page)
    await scene(page, 'unitInputs')
    const display = await page.evaluate(async () => {
      const { make } = await import('/packages/ui/test/kit-fixtures.js')
      const field = make('strata-unit-input', { label: 'Retries', value: '5' })
      document.getElementById('units')?.append(field)
      const trigger = /** @type {Element} */ (
        field.shadowRoot?.querySelector('[part="unit-trigger"]')
      )
      return getComputedStyle(trigger).display
    })
    expect(display).toBe('none')
  })

  for (const theme of THEMES)
    test(`unit inputs pass axe, closed and open, in the ${theme.name} theme`, async ({ page }) => {
      await open(page, theme)
      await scene(page, 'unitInputs')
      expect(await seriousViolations(page), 'closed').toEqual([])
      const unit = page.getByRole('combobox', { name: 'Timeout unit', exact: true })
      await unit.focus()
      await page.keyboard.press('Enter')
      await expect(unit).toHaveAttribute('aria-expanded', 'true')
      expect(await seriousViolations(page), 'open').toEqual([])
    })

  for (const theme of THEMES)
    test(
      `an open unit list matches its visual snapshot in the ${theme.name} theme`,
      { tag: '@visual' },
      async ({ page }) => {
        await open(page, theme)
        await scene(page, 'unitInputs')
        await page.mouse.move(BLANK.x, BLANK.y)
        const unit = page.getByRole('combobox', { name: 'Timeout unit', exact: true })
        await unit.focus()
        await page.keyboard.press('Enter')
        await page.keyboard.press('ArrowDown')
        const list = page.getByRole('listbox', { name: 'Timeout unit' })
        await expect(list).toBeVisible()
        await expect(page).toHaveScreenshot(`unit-list-${theme.name}.png`, {
          clip: await region(page.locator('#timeout'), list),
        })
      }
    )
})
