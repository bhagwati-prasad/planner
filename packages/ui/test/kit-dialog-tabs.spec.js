// @ts-check
// The kit's dialog, tabs and count badge (task 0504b, ADR 0030): a modal dialog on the overlay
// layer that keeps focus and keys inside it and never loses unsaved work to Escape, underline
// tabs on the shared roving tab stop, and a neutral count badge.
import { test, expect } from '../../../tools/testing/playwright.js'
import { seriousViolations } from '../../../tools/testing/axe.js'
import { THEMES, open, noErrors, recordChanges, changes } from './kit-harness.js'

const SCENES = '/packages/ui/test/kit-dialog-tabs-fixtures.js'

test.afterEach(noErrors)

/**
 * Shows one of kit-dialog-tabs-fixtures.js's scenes in the harness's host.
 * @param {import('@playwright/test').Page} page
 * @param {'dialog'|'nested'|'hidden'|'dock'|'modes'|'narrow'|'badges'} name @param {object} [options]
 */
async function scene(page, name, options = {}) {
  await page.evaluate(async ({ scenes, name, options }) => (await import(scenes))[name](options), {
    scenes: SCENES,
    name,
    options,
  })
}

/** A located element's box, which must be on the page. @param {import('@playwright/test').Locator} at */
async function box(at) {
  const found = await at.boundingBox()
  expect(found, `${at} has a box`).not.toBeNull()
  return /** @type {{ x: number, y: number, width: number, height: number }} */ (found)
}

/**
 * The page region around some elements, for a clipped snapshot.
 * @param {import('@playwright/test').Locator[]} parts
 */
async function region(...parts) {
  const boxes = await Promise.all(parts.map(box))
  const x = Math.max(0, Math.floor(Math.min(...boxes.map(b => b.x)) - 8))
  const y = Math.max(0, Math.floor(Math.min(...boxes.map(b => b.y)) - 8))
  const right = Math.ceil(Math.max(...boxes.map(b => b.x + b.width)) + 8)
  const bottom = Math.ceil(Math.max(...boxes.map(b => b.y + b.height)) + 8)
  return { x, y, width: right - x, height: bottom - y }
}

/** Whether the dialog named "Rename system" is open. @param {import('@playwright/test').Page} page */
const rename = page => page.getByRole('dialog', { name: 'Rename system' })

test.describe('strata-dialog', () => {
  test('opened from a button, it focuses its first field, keeps Tab and Shift+Tab inside it, and gives focus back to its opener', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'dialog')
    const opener = page.getByRole('button', { name: 'Edit name' })
    await opener.focus()
    await page.keyboard.press('Enter')
    await expect(rename(page)).toBeVisible()
    const name = page.getByRole('textbox', { name: 'Name' })
    await expect(name).toBeFocused()
    const order = [
      page.getByRole('radio', { name: 'Service' }),
      page.getByRole('checkbox', { name: 'Keep history' }),
      page.getByRole('button', { name: 'Cancel' }),
      page.getByRole('button', { name: 'Save' }),
      name,
    ]
    for (const next of order) {
      await page.keyboard.press('Tab')
      await expect(next).toBeFocused()
    }
    await page.keyboard.press('Shift+Tab')
    await expect(page.getByRole('button', { name: 'Save' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(rename(page)).toBeHidden()
    await expect(opener).toBeFocused()
  })

  test('nothing behind an open dialog can be focused or clicked, and its keys never reach the page', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'dialog')
    await page.evaluate(() => {
      const w = /** @type {any} */ (window)
      w.behind = 0
      w.keys = []
      document.getElementById('behind')?.addEventListener('click', () => w.behind++)
      document.addEventListener('keydown', e => w.keys.push(e.key))
    })
    const behind = page.locator('#behind')
    const b = await box(behind)
    await page.getByRole('button', { name: 'Edit name' }).click()
    await expect(rename(page)).toBeVisible()
    await behind.evaluate(el => /** @type {HTMLElement} */ (el).focus())
    await expect(page.getByRole('textbox', { name: 'Name' })).toBeFocused()
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
    await page.keyboard.press('Delete')
    await page.keyboard.press('v')
    expect(await page.evaluate(() => /** @type {any} */ (window).behind)).toBe(0)
    expect(await page.evaluate(() => /** @type {any} */ (window).keys)).toEqual([])
    await expect(rename(page)).toBeVisible()
  })

  test('Escape closes it, but with unsaved changes asks first, never discards, and holds over repeated Escapes', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'dialog', { unsaved: true })
    await page.evaluate(() => {
      const w = /** @type {any} */ (window)
      w.cancels = 0
      const host = document.getElementById('rename')
      host?.shadowRoot?.querySelector('dialog')?.addEventListener('cancel', () => w.cancels++)
    })
    const opener = page.getByRole('button', { name: 'Edit name' })
    await opener.click()
    const name = page.getByRole('textbox', { name: 'Name' })
    await name.fill('Orders API')
    const ask = page.getByText('Discard unsaved changes?')
    const keep = page.getByRole('button', { name: 'Keep editing' })
    for (const asking of [true, false, true]) {
      await page.keyboard.press('Escape')
      await expect(rename(page)).toBeVisible()
      if (asking) {
        await expect(ask).toBeVisible()
        await expect(keep).toBeFocused()
      } else {
        await expect(ask).toBeHidden()
        await expect(name).toBeFocused()
      }
    }
    expect(await page.evaluate(() => /** @type {any} */ (window).cancels)).toBe(0)
    await page.getByRole('button', { name: 'Discard' }).click()
    await expect(rename(page)).toBeHidden()
    await expect(opener).toBeFocused()
  })

  test('each size is 480, 640 or 800 px, shrinks to fit a narrow viewport, and puts its primary action rightmost', async ({
    page,
  }) => {
    await open(page)
    for (const [size, width] of /** @type {const} */ ([
      ['sm', 480],
      ['md', 640],
      ['lg', 800],
    ])) {
      await scene(page, 'dialog', { size })
      await page.getByRole('button', { name: 'Edit name' }).click()
      expect(Math.round((await box(rename(page))).width), size).toBe(width)
      const save = await box(page.getByRole('button', { name: 'Save' }))
      const cancel = await box(page.getByRole('button', { name: 'Cancel' }))
      expect(save.x).toBeGreaterThan(cancel.x)
      await page.keyboard.press('Escape')
    }
    await page.setViewportSize({ width: 420, height: 500 })
    await scene(page, 'dialog', { size: 'lg' })
    await page.getByRole('button', { name: 'Edit name' }).click()
    const d = await box(rename(page))
    expect(Math.round(d.width)).toBe(420 - 48)
    expect(d.height).toBeLessThanOrEqual(500 - 48)
  })

  test('a popover inside it stacks above it and closes first, and opening it closes the overlays outside it', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'nested')
    const actions = page.getByRole('button', { name: 'Actions' })
    await actions.click()
    await page.getByRole('button', { name: 'Edit name' }).click()
    await expect(rename(page)).toBeVisible()
    await expect(page.getByRole('dialog', { name: 'Actions' })).toBeHidden()
    const more = page.getByRole('button', { name: 'More' })
    await more.click()
    const inner = page.getByRole('dialog', { name: 'More options' })
    await expect(inner).toBeVisible()
    await inner.getByText('Seed 42').click()
    await expect(inner).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(inner).toBeHidden()
    await expect(rename(page)).toBeVisible()
    await expect(more).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(rename(page)).toBeHidden()
    // The button it was opened from went with its popover, so focus goes where the popover would
    // have given it.
    await expect(actions).toBeFocused()
  })

  test('opening it dismisses a tooltip shown outside it, even one only hovered', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'nested')
    await page.getByRole('button', { name: 'Hint' }).hover()
    await expect(page.getByRole('tooltip', { name: 'What the hint says' })).toBeVisible()
    // Checked in the same task that opens the dialog, before the pointer could hide the tooltip.
    const shownAfter = await page.evaluate(() => {
      const dialog = /** @type {any} */ (document.querySelector('strata-dialog'))
      dialog.show()
      return document.querySelector('strata-tooltip[for="hint"]')?.matches(':popover-open')
    })
    expect(shownAfter).toBe(false)
    await expect(rename(page)).toBeVisible()
  })

  test('a long body with nothing to focus in it is reached with Tab and scrolls', async ({
    page,
  }) => {
    await open(page)
    await page.setViewportSize({ width: 1000, height: 500 })
    await scene(page, 'dialog', { long: true, size: 'sm' })
    await page.getByRole('button', { name: 'Edit name' }).click()
    const body = page.locator('#rename').locator('.body')
    expect(await body.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true)
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Shift+Tab')
    await expect(body).toBeFocused()
    await page.keyboard.press('PageDown')
    await expect.poll(() => body.evaluate(el => el.scrollTop)).toBeGreaterThan(0)
  })

  test('a dialog whose owner renders nothing does not open, so the page stays usable', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'hidden')
    await page.getByRole('button', { name: 'Edit name' }).click()
    expect(
      await page.locator('#host strata-dialog').evaluate(el => /** @type {any} */ (el).open)
    ).toBe(false)
    await page.locator('#behind').focus()
    await expect(page.locator('#behind')).toBeFocused()
    // show() throws, so the page knows; the scene records what it caught.
    expect(await page.evaluate(() => /** @type {any} */ (window).dialogErrors)).toEqual([
      expect.stringMatching(/renders nothing/),
    ])
  })
})

test.describe('strata-tabs', () => {
  test('tabs are one tab stop entered at the selected tab; arrows move, wrap and select, Home and End reach the ends, and only the selected panel shows', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'dock')
    await recordChanges(page)
    await page.locator('#before').focus()
    await page.keyboard.press('Tab')
    const console_ = page.getByRole('tab', { name: 'Console' })
    await expect(console_).toBeFocused()
    await expect(console_).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('ArrowRight')
    const problems = page.getByRole('tab', { name: 'Problems, 3' })
    await expect(problems).toBeFocused()
    await expect(problems).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await expect(page.getByRole('tab', { name: 'Runs' })).toBeFocused()
    await page.keyboard.press('End')
    await expect(page.getByRole('tab', { name: 'Tests, 120' })).toBeFocused()
    await page.keyboard.press('Home')
    await expect(page.getByRole('tab', { name: 'Runs' })).toBeFocused()
    expect(await changes(page)).toEqual(['problems', 'tests', 'runs', 'tests', 'runs'])
    await expect(page.getByText('No runs yet')).toBeVisible()
    for (const text of ['Console output', 'Three problems', 'All tests'])
      await expect(page.getByText(text)).toBeHidden()
    const linked = await page.locator('strata-tabs').evaluate(el => {
      const root = /** @type {ShadowRoot} */ (el.shadowRoot)
      const tab = /** @type {HTMLElement} */ (
        root.querySelector('[role="tab"][aria-selected="true"]')
      )
      const panel = root.getElementById(tab.getAttribute('aria-controls') ?? '')
      return panel?.getAttribute('aria-labelledby') === tab.id && !panel.hidden
    })
    expect(linked).toBe(true)
    // A panel with nothing to focus in it takes the next stop itself, so its text can be reached.
    const runs = page.getByRole('tabpanel', { name: 'Runs' })
    await expect(runs).toBeVisible()
    await page.keyboard.press('Tab')
    await expect(runs).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(page.locator('#after')).toBeFocused()
  })

  test('a tab with a count is named with it, and a count over the cap shows 99+ with the full count in its name', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'dock')
    await expect(page.getByRole('tab', { name: 'Problems, 3' })).toBeVisible()
    const tests = page.getByRole('tab', { name: 'Tests, 120' })
    await expect(tests).toBeVisible()
    await expect(tests.locator('strata-badge')).toHaveText(/99\+/)
    await expect(page.getByRole('tab', { name: 'Runs', exact: true })).toBeVisible()
    await expect(
      page.getByRole('tab', { name: 'Runs', exact: true }).locator('strata-badge')
    ).toBeHidden()
  })

  test('tabs without panels select only on Enter or Space, and a disabled one is reachable, gives its reason and is never selected', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'modes')
    await recordChanges(page)
    await page.locator('#before').focus()
    await page.keyboard.press('Tab')
    const design = page.getByRole('tab', { name: 'Design' })
    await expect(design).toBeFocused()
    await expect(design).not.toHaveAttribute('aria-controls')
    await page.keyboard.press('ArrowRight')
    const simulate = page.getByRole('tab', { name: 'Simulate' })
    await expect(simulate).toBeFocused()
    await expect(design).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('Enter')
    await expect(simulate).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('ArrowRight')
    const docs = page.getByRole('tab', { name: 'Docs' })
    await expect(docs).toBeFocused()
    await expect(docs).toHaveAttribute('aria-disabled', 'true')
    await expect(docs).toHaveAccessibleDescription('Arrives in R1')
    await page.keyboard.press(' ')
    await expect(docs).toHaveAttribute('aria-selected', 'false')
    expect(await changes(page)).toEqual(['simulate'])
    expect(await page.getByRole('tabpanel').count()).toBe(0)
  })

  test('a strip too narrow for its tabs scrolls sideways and keeps the focused tab in view', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'narrow')
    const strip = page.locator('strata-tabs').locator('[role="tablist"]')
    expect(await strip.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true)
    await page.getByRole('tab', { name: 'Properties' }).focus()
    await page.keyboard.press('End')
    const links = page.getByRole('tab', { name: 'Links' })
    await expect(links).toBeFocused()
    await expect
      .poll(async () => {
        const s = await box(strip)
        const l = await box(links)
        return l.x >= s.x - 1 && l.x + l.width <= s.x + s.width + 1
      })
      .toBe(true)
    await expect(strip).not.toHaveAttribute('data-more')
    await page.keyboard.press('Home')
    await expect.poll(() => strip.evaluate(el => el.scrollLeft)).toBe(0)
    // While more lies beyond, the end fades, and a vertical wheel scrolls the strip sideways.
    await expect(strip).toHaveAttribute('data-more', '')
    const s = await box(strip)
    await page.mouse.move(s.x + s.width / 2, s.y + s.height / 2)
    await page.mouse.wheel(0, 120)
    await expect.poll(() => strip.evaluate(el => el.scrollLeft)).toBeGreaterThan(0)
  })
})

test.describe('strata-badge', () => {
  test('shows its count, 99+ over the cap, and nothing at zero', async ({ page }) => {
    await open(page)
    await scene(page, 'badges')
    await expect(page.locator('#badge-1')).toHaveText('1')
    await expect(page.locator('#badge-12')).toHaveText('12')
    await expect(page.locator('#badge-120')).toHaveText(/^99\+\s*120$/)
    await expect(page.locator('#badge-120')).toBeVisible()
    await expect(page.locator('#badge-0')).toBeHidden()
    expect((await box(page.locator('#badge-1'))).height).toBe(16)
    expect((await box(page.locator('#badge-1'))).width).toBe(16)
  })
})

for (const theme of THEMES)
  test(`dialogs, tabs and badges pass axe in the ${theme.name} theme`, async ({ page }) => {
    await open(page, theme)
    for (const size of ['sm', 'md', 'lg']) {
      await scene(page, 'dialog', { size, unsaved: size === 'lg' })
      await page.getByRole('button', { name: 'Edit name' }).click()
      if (size === 'lg') await page.keyboard.press('Escape')
      expect(await seriousViolations(page), size).toEqual([])
      await page.keyboard.press('Escape')
      await page.keyboard.press('Escape')
    }
    await scene(page, 'dialog', { long: true, size: 'sm' })
    await page.getByRole('button', { name: 'Edit name' }).click()
    expect(await seriousViolations(page), 'long').toEqual([])
    await page.keyboard.press('Escape')
    await scene(page, 'dock')
    await page.getByRole('tab', { name: 'Runs' }).hover()
    await page.locator('#before').focus()
    await page.keyboard.press('Tab')
    expect(await seriousViolations(page), 'tabs').toEqual([])
    await scene(page, 'modes')
    expect(await seriousViolations(page), 'modes').toEqual([])
    await scene(page, 'badges')
    expect(await seriousViolations(page), 'badges').toEqual([])
  })

for (const theme of THEMES) {
  test(
    `a dialog matches its visual snapshot in the ${theme.name} theme`,
    { tag: '@visual' },
    async ({ page }) => {
      await open(page, theme)
      await scene(page, 'dialog')
      await page.getByRole('button', { name: 'Edit name' }).click()
      await expect(page).toHaveScreenshot(`dialog-${theme.name}.png`, {
        clip: await region(rename(page)),
      })
    }
  )

  test(
    `tabs at rest, hovered, focused and selected match their visual snapshot in the ${theme.name} theme`,
    { tag: '@visual' },
    async ({ page }) => {
      await open(page, theme)
      await scene(page, 'dock')
      await page.locator('#before').focus()
      await page.keyboard.press('Tab')
      await page.getByRole('tab', { name: 'Runs' }).hover()
      await expect(page).toHaveScreenshot(`tabs-${theme.name}.png`, {
        clip: await region(page.locator('strata-tabs')),
      })
    }
  )

  test(
    `count badges match their visual snapshot in the ${theme.name} theme`,
    { tag: '@visual' },
    async ({ page }) => {
      await open(page, theme)
      await scene(page, 'badges')
      await expect(page).toHaveScreenshot(`badges-${theme.name}.png`, {
        clip: await region(page.locator('#badge-1'), page.locator('#badge-120')),
      })
    }
  )
}
