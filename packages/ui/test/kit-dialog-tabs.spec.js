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
 * @param {'dialog'|'nested'|'stacked'|'owned'|'deep'|'hidden'|'dock'|'modes'|'narrow'|'badges'} name @param {object} [options]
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

/**
 * Stops the fake clock where it is, so a tooltip's delay passes only when the test says.
 * @param {import('@playwright/test').Page} page
 */
async function freeze(page) {
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
}

/** Waits two frames in the page, so observers and frame callbacks have run. @param {import('@playwright/test').Page} page */
const frames = page =>
  page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))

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
    // A press on the backdrop keeps focus where it was.
    await expect(page.getByRole('textbox', { name: 'Name' })).toBeFocused()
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
        await expect(page.getByRole('group', { name: 'Discard unsaved changes?' })).toBeVisible()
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
    const room = await page.evaluate(() => ({
      width: document.documentElement.clientWidth,
      height: document.documentElement.clientHeight,
    }))
    expect(Math.round(d.width)).toBe(room.width - 48)
    expect(d.height).toBeLessThanOrEqual(room.height - 48)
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
    await page.clock.install()
    await open(page)
    await freeze(page)
    await scene(page, 'nested')
    await page.getByRole('button', { name: 'Hint' }).hover()
    await page.clock.runFor(500)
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
    await expect(body).toHaveAttribute('data-overflow', '')
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Shift+Tab')
    await expect(body).toBeFocused()
    expect(await body.evaluate(el => getComputedStyle(el).outlineOffset)).toBe('2px')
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
    await expect(page.getByRole('button', { name: 'Edit name' })).toBeFocused()
    await page.locator('#behind').focus()
    await expect(page.locator('#behind')).toBeFocused()
    // show() throws, so the page knows; the scene records what it caught.
    expect(await page.evaluate(() => /** @type {any} */ (window).dialogErrors)).toEqual([
      expect.stringMatching(/renders nothing/),
    ])
  })
  test('its Tab walk reaches fields in a display: contents wrapper and skips inert, hidden, disabled and unfocusable elements', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'dialog', { wrapped: true })
    await page.getByRole('button', { name: 'Edit name' }).click()
    const name = page.getByRole('textbox', { name: 'Name' })
    await expect(name).toBeFocused()
    for (const next of [
      page.getByRole('radio', { name: 'Service' }),
      page.getByRole('checkbox', { name: 'Keep history' }),
      page.getByRole('button', { name: 'Cancel' }),
      page.getByRole('button', { name: 'Save' }),
      name,
    ]) {
      await page.keyboard.press('Tab')
      await expect(next).toBeFocused()
    }
    await page.keyboard.press('Shift+Tab')
    await expect(page.getByRole('button', { name: 'Save' })).toBeFocused()
  })

  test('its title uses the title type, not the shell panel headings', async ({ page }) => {
    await open(page)
    await scene(page, 'dialog')
    await page.getByRole('button', { name: 'Edit name' }).click()
    const look = await page.locator('#rename').evaluate(el => {
      const root = /** @type {ShadowRoot} */ (el.shadowRoot)
      const title = getComputedStyle(/** @type {Element} */ (root.querySelector('h2')))
      const dialog = getComputedStyle(/** @type {Element} */ (root.querySelector('dialog')))
      return [
        title.textTransform,
        title.letterSpacing,
        title.color === dialog.color,
        title.fontSize,
      ]
    })
    expect(look).toEqual(['none', 'normal', true, '16px'])
  })

  test('a press inside a dialog opened over another leaves the one beneath open, unsaved work included', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'stacked')
    await page.getByRole('button', { name: 'Edit name' }).click()
    await page.getByRole('button', { name: 'Delete system' }).click()
    const confirm = page.getByRole('dialog', { name: 'Delete system?' })
    await expect(confirm).toBeVisible()
    // Slotted content is not inside the shadow <dialog> in the DOM, so it is found from the page.
    await page.getByText('This cannot be undone.').click()
    expect(
      await page.evaluate(() =>
        [...document.querySelectorAll('strata-dialog')].map(d => /** @type {any} */ (d).open)
      )
    ).toEqual([true, true])
    await page.keyboard.press('Escape')
    await expect(confirm).toBeHidden()
    await expect(page.getByRole('button', { name: 'Delete system' })).toBeFocused()
  })

  test('closed and shown again in one task, it stays open', async ({ page }) => {
    await open(page)
    await scene(page, 'dialog')
    await page.getByRole('button', { name: 'Edit name' }).click()
    await page.locator('#rename').evaluate(el => {
      const d = /** @type {any} */ (el)
      d.close()
      d.show()
    })
    await frames(page)
    await expect(rename(page)).toBeVisible()
    expect(await page.locator('#rename').evaluate(el => /** @type {any} */ (el).open)).toBe(true)
  })

  test('a dialog inside a popover opens there, leaving that popover open', async ({ page }) => {
    await open(page)
    await scene(page, 'owned')
    await page.getByRole('button', { name: 'Actions' }).click()
    await page.getByRole('button', { name: 'Edit name' }).click()
    await expect(rename(page)).toBeVisible()
    await expect(page.getByRole('dialog', { name: 'Actions' })).toBeVisible()
  })

  test('focus falls back to the outermost popover still shown when its opener went with nested popovers', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'deep')
    await page.getByRole('button', { name: 'Actions' }).click()
    await page.getByRole('button', { name: 'Export' }).click()
    await page.getByRole('button', { name: 'Edit name' }).click()
    await expect(rename(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Actions' })).toBeFocused()
  })

  test('code can say where focus goes back, and a dialog not in the page throws INVALID without closing other overlays', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'nested')
    await page.locator('strata-dialog').evaluate(el => {
      ;/** @type {any} */ (el).show({ returnTo: document.getElementById('hint') })
    })
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Hint' })).toBeFocused()
    await page.getByRole('button', { name: 'Actions' }).click()
    const thrown = await page.evaluate(() => {
      try {
        ;/** @type {any} */ (document.createElement('strata-dialog')).show()
        return 'nothing'
      } catch (err) {
        return `${/** @type {any} */ (err).code}`
      }
    })
    expect(thrown).toBe('INVALID')
    await expect(page.getByRole('dialog', { name: 'Actions' })).toBeVisible()
  })

  test('removed while asking about unsaved changes, it comes back with its own footer', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'dialog', { unsaved: true })
    await page.getByRole('button', { name: 'Edit name' }).click()
    await page.keyboard.press('Escape')
    await expect(page.getByText('Discard unsaved changes?')).toBeVisible()
    await page.locator('#rename').evaluate(el => {
      const parent = /** @type {HTMLElement} */ (el.parentElement)
      el.remove()
      parent.append(el)
    })
    await page.getByRole('button', { name: 'Edit name' }).click()
    await expect(rename(page)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Save' })).toBeVisible()
    await expect(page.getByText('Discard unsaved changes?')).toBeHidden()
  })

  test('its label and unsaved state follow their attributes, and a close request asks first', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'dialog', { unsaved: true })
    await page.getByRole('button', { name: 'Edit name' }).click()
    await page.locator('#rename').evaluate(el => el.setAttribute('label', 'Rename service'))
    await expect(page.getByRole('dialog', { name: 'Rename service' })).toBeVisible()
    await page.locator('#rename').evaluate(el => {
      const root = /** @type {ShadowRoot} */ (el.shadowRoot)
      const dialog = /** @type {any} */ (root.querySelector('dialog'))
      dialog.requestClose()
    })
    await expect(page.getByText('Discard unsaved changes?')).toBeVisible()
    await expect(page.getByRole('dialog', { name: 'Rename service' })).toBeVisible()
    await page.locator('#rename').evaluate(el => el.removeAttribute('unsaved'))
    await expect(page.getByText('Discard unsaved changes?')).toBeHidden()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog', { name: 'Rename service' })).toBeHidden()
  })

  test('in forced colours, a body that does not overflow draws no dividers', async ({ page }) => {
    await open(page, THEMES[0], { forcedColors: 'active' })
    await scene(page, 'dialog')
    await page.getByRole('button', { name: 'Edit name' }).click()
    const same = await page.locator('#rename').evaluate(el => {
      const root = /** @type {ShadowRoot} */ (el.shadowRoot)
      const body = getComputedStyle(/** @type {Element} */ (root.querySelector('.body')))
      const dialog = getComputedStyle(/** @type {Element} */ (root.querySelector('dialog')))
      return (
        body.borderTopColor === dialog.backgroundColor &&
        body.borderBottomColor === dialog.backgroundColor
      )
    })
    expect(same).toBe(true)
  })

  test('a focused body that stops overflowing passes focus to the dialog, which keeps keys and Tab inside', async ({
    page,
  }) => {
    await open(page)
    await page.setViewportSize({ width: 1000, height: 500 })
    await scene(page, 'dialog', { long: true, size: 'sm' })
    await page.evaluate(() => {
      const w = /** @type {any} */ (window)
      w.keys = []
      document.addEventListener('keydown', e => w.keys.push(e.key))
    })
    await page.getByRole('button', { name: 'Edit name' }).click()
    const body = page.locator('#rename').locator('.body')
    await expect(body).toBeFocused()
    await page.setViewportSize({ width: 1000, height: 2400 })
    await expect(body).not.toHaveAttribute('data-overflow')
    await expect(page.locator('#rename').locator('dialog')).toBeFocused()
    await page.keyboard.press('Delete')
    expect(await page.evaluate(() => /** @type {any} */ (window).keys)).toEqual([])
    await page.keyboard.press('Shift+Tab')
    await expect(page.getByRole('button', { name: 'Save' })).toBeFocused()
  })

  test('the layer gives focus back only when Escape closed the overlay', async ({ page }) => {
    await open(page)
    await scene(page, 'dialog')
    await page.evaluate(async () => {
      const layer = await import('/packages/ui/src/elements/kit/layer.js')
      const surface = document.createElement('div')
      surface.setAttribute('popover', 'manual')
      const inside = document.createElement('button')
      inside.type = 'button'
      inside.textContent = 'Inside'
      surface.append(inside)
      const behind = /** @type {HTMLElement} */ (document.getElementById('behind'))
      document.getElementById('scene')?.append(surface)
      // An overlay that declines to close on Escape, as a dialog asking about unsaved work does.
      layer.open({ surface, anchor: () => null, dismiss: () => {}, returnTo: () => behind })
      inside.focus()
    })
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Inside' })).toBeFocused()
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
    await page.keyboard.press('ArrowLeft')
    await expect(page.getByRole('tab', { name: 'Tests, 120' })).toBeFocused()
    await page.keyboard.press('ArrowLeft')
    await expect(page.getByRole('tab', { name: 'Problems, 3' })).toBeFocused()
    await page.keyboard.press('Home')
    expect(await changes(page)).toEqual([
      'problems',
      'tests',
      'runs',
      'tests',
      'runs',
      'tests',
      'problems',
      'runs',
    ])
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
    // One stop, even where an overflowing strip would be a stop of its own.
    await page.locator('#before').focus()
    await page.keyboard.press('Tab')
    await expect(page.getByRole('tab', { name: 'Properties' })).toBeFocused()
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
    // Ctrl with the wheel is the browser's zoom, which the strip leaves alone.
    const zoom = await strip.evaluate(el => {
      const event = new WheelEvent('wheel', {
        deltaY: 100,
        ctrlKey: true,
        cancelable: true,
        bubbles: true,
      })
      el.dispatchEvent(event)
      return event.defaultPrevented
    })
    expect(zoom).toBe(false)
  })

  test('a selection made by code or a click is brought into view, and the fade goes when the strip fits', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'narrow')
    const tabs = page.locator('strata-tabs')
    const strip = tabs.locator('[role="tablist"]')
    await tabs.evaluate(el => /** @type {any} */ (el.value = 'links'))
    const links = page.getByRole('tab', { name: 'Links' })
    await expect
      .poll(async () => {
        const s = await box(strip)
        const l = await box(links)
        return l.x >= s.x - 1 && l.x + l.width <= s.x + s.width + 1
      })
      .toBe(true)
    await tabs.evaluate(el => el.classList.remove('narrow'))
    await expect(strip).not.toHaveAttribute('data-more')
  })
  test('a press on panel text moves focus to no tab, and focusing the tabs enters at the selected one', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'dock')
    // A panel holding a control has no stop of its own, so a press on its text finds no focusable
    // ancestor before the tabs' host.
    await page.locator('strata-tab[value="console"]').evaluate(el => {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = 'Clear'
      el.append(button)
    })
    await expect(page.getByRole('tabpanel', { name: 'Console' })).not.toHaveAttribute('tabindex')
    await page.getByText('Console output').click()
    // An arrow pressed while reading the panel moves through its text, not to the next tab.
    await page.keyboard.press('ArrowRight')
    await expect(page.getByRole('tab', { name: 'Console' })).toHaveAttribute(
      'aria-selected',
      'true'
    )
    expect(
      await page
        .locator('strata-tabs')
        .evaluate(el => el.shadowRoot?.activeElement?.getAttribute('role') ?? null)
    ).not.toBe('tab')
    await page.locator('strata-tabs').evaluate(el => /** @type {HTMLElement} */ (el).focus())
    await expect(page.getByRole('tab', { name: 'Console' })).toBeFocused()
  })

  test('focus stays on its tab when tabs are added or removed around it, and a changed count renames it', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'dock')
    const problems = page.getByRole('tab', { name: 'Problems, 3' })
    await problems.click()
    await page.locator('strata-tabs').evaluate(el => {
      const tab = document.createElement('strata-tab')
      tab.setAttribute('value', 'trace')
      tab.setAttribute('label', 'Trace')
      el.prepend(tab)
    })
    await expect(problems).toBeFocused()
    await expect(problems).toHaveAttribute('aria-selected', 'true')
    await page.locator('strata-tab[value="runs"]').evaluate(el => el.remove())
    await expect(problems).toBeFocused()
    await page.locator('strata-tab[value="problems"]').evaluate(el => el.setAttribute('count', '5'))
    await expect(page.getByRole('tab', { name: 'Problems, 5' })).toBeFocused()
  })

  test('Enter and Space on a tab never reach the page', async ({ page }) => {
    await open(page)
    await scene(page, 'modes')
    await page.evaluate(() => {
      const w = /** @type {any} */ (window)
      w.keys = []
      document.addEventListener('keydown', e => w.keys.push(e.key))
    })
    await page.getByRole('tab', { name: 'Simulate' }).focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press(' ')
    expect(await page.evaluate(() => /** @type {any} */ (window).keys)).toEqual([])
  })

  test("a panel's own stop follows what it holds", async ({ page }) => {
    await open(page)
    await scene(page, 'dock')
    const runs = page.getByRole('tab', { name: 'Runs' })
    await runs.click()
    await page.locator('strata-tab[value="runs"]').evaluate(el => {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = 'Run 1'
      el.append(button)
    })
    await expect(page.getByRole('tabpanel', { name: 'Runs' })).not.toHaveAttribute('tabindex')
    await runs.focus()
    await page.keyboard.press('Tab')
    await expect(page.getByRole('button', { name: 'Run 1' })).toBeFocused()
    // A text-only panel takes the stop, with the ring drawn outside it.
    await page.getByRole('tab', { name: 'Console' }).click()
    await page.keyboard.press('Tab')
    const console_ = page.getByRole('tabpanel', { name: 'Console' })
    await expect(console_).toBeFocused()
    expect(await console_.evaluate(el => getComputedStyle(el).outlineOffset)).toBe('2px')
  })

  test('disabled as a whole, the tabs select nothing and give their reason', async ({ page }) => {
    await open(page)
    await scene(page, 'dock')
    await recordChanges(page)
    await page.locator('strata-tabs').evaluate(el => {
      el.setAttribute('reason', 'A run is in progress')
      el.setAttribute('disabled', '')
    })
    const problems = page.getByRole('tab', { name: 'Problems, 3' })
    await problems.click({ force: true })
    await expect(problems).toHaveAttribute('aria-selected', 'false')
    await expect(problems).toHaveAttribute('aria-disabled', 'true')
    await expect(problems).toHaveAccessibleDescription('A run is in progress')
    expect(await changes(page)).toEqual([])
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
