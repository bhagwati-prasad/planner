// @ts-check
// The kit's overlays (task 0504a, ADR 0029): popovers and tooltips in the top layer, placed
// against their anchors, with one stack deciding Escape, outside clicks and where focus goes.
// Tooltip timing runs on Playwright's clock.
import { test, expect } from '../../../tools/testing/playwright.js'
import { seriousViolations } from '../../../tools/testing/axe.js'
import { THEMES, open, noErrors } from './kit-harness.js'

const SCENES = '/packages/ui/test/kit-overlay-fixtures.js'

test.afterEach(noErrors)

/**
 * Shows one of kit-overlay-fixtures.js's scenes in the harness's host.
 * @param {import('@playwright/test').Page} page
 * @param {'popover'|'panel'|'scroller'|'tooltips'|'tall'} name @param {object} [options]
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

/** Checks two lengths agree to a pixel, as rounded placement gives. @param {number} a @param {number} b */
const near = (a, b) =>
  expect(Math.abs(a - b), `${a} is within a pixel of ${b}`).toBeLessThanOrEqual(1)

/**
 * The page region around some elements, for a clipped snapshot.
 * @param {import('@playwright/test').Locator[]} parts
 */
async function region(...parts) {
  const boxes = await Promise.all(parts.map(box))
  const x = Math.floor(Math.min(...boxes.map(b => b.x)) - 8)
  const y = Math.floor(Math.min(...boxes.map(b => b.y)) - 8)
  const right = Math.ceil(Math.max(...boxes.map(b => b.x + b.width)) + 8)
  const bottom = Math.ceil(Math.max(...boxes.map(b => b.y + b.height)) + 8)
  return {
    x: Math.max(0, x),
    y: Math.max(0, y),
    width: right - Math.max(0, x),
    height: bottom - Math.max(0, y),
  }
}

/**
 * Stops the fake clock where it is: once installed, it flows with real time until paused, which
 * would let a slow run pass a tooltip's delays.
 * @param {import('@playwright/test').Page} page
 */
async function freeze(page) {
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
}

/** A blank point of the page, away from every scene. */
const BLANK = { x: 900, y: 600 }

test.describe('strata-popover', () => {
  test('opens below its trigger, and above it near the bottom of the viewport', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'popover')
    const trigger = page.getByRole('button', { name: 'Options' })
    const popover = page.getByRole('dialog', { name: 'Run options' })
    await expect(trigger).toHaveAttribute('aria-haspopup', 'dialog')
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(popover).toBeHidden()
    await trigger.click()
    await expect(popover).toBeVisible()
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    let t = await box(page.locator('#options'))
    let p = await box(popover)
    near(p.y, t.y + t.height + 4)
    near(p.x, t.x)

    await scene(page, 'popover', { low: true })
    await trigger.click()
    await expect(popover).toBeVisible()
    t = await box(page.locator('#options'))
    p = await box(popover)
    near(p.y + p.height, t.y - 4)
    near(p.x, t.x)
  })

  test('takes focus, stays open on a click inside, and closes on Escape or a pointer-down outside, giving focus back to its trigger', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'popover')
    const trigger = page.getByRole('button', { name: 'Options' })
    const popover = page.getByRole('dialog', { name: 'Run options' })
    const seed = page.getByRole('textbox', { name: 'Seed' })
    await trigger.focus()
    await page.keyboard.press('Enter')
    await expect(seed).toBeFocused()
    await popover.getByText('Runs replay').click()
    await seed.click()
    await expect(popover).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(popover).toBeHidden()
    await expect(trigger).toBeFocused()
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')

    await page.keyboard.press('Enter')
    await expect(seed).toBeFocused()
    await page.mouse.click(BLANK.x, BLANK.y)
    await expect(popover).toBeHidden()
    await expect(trigger).toBeFocused()
  })

  test('closes when Tab leaves it, going on to what follows its trigger, and Shift+Tab goes back to its trigger', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'popover')
    const trigger = page.getByRole('button', { name: 'Options' })
    const popover = page.getByRole('dialog', { name: 'Run options' })
    await trigger.focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Tab')
    await expect(page.getByRole('button', { name: 'More' })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(page.getByRole('button', { name: 'After' })).toBeFocused()
    await expect(popover).toBeHidden()

    await trigger.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('textbox', { name: 'Seed' })).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(trigger).toBeFocused()
    await expect(popover).toBeHidden()
  })

  test('a nested popover closes alone on Escape, and on a pointer-down in its parent', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'popover')
    const outer = page.getByRole('dialog', { name: 'Run options' })
    const inner = page.getByRole('dialog', { name: 'More options' })
    const more = page.getByRole('button', { name: 'More' })
    await page.getByRole('button', { name: 'Options' }).click()
    await more.click()
    await expect(inner).toBeVisible()
    await page.getByRole('checkbox', { name: 'Record traces' }).click()
    await expect(inner).toBeVisible()
    await expect(outer).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(inner).toBeHidden()
    await expect(outer).toBeVisible()
    await expect(more).toBeFocused()

    await more.click()
    await expect(inner).toBeVisible()
    await outer.getByText('Runs replay').click()
    await expect(inner).toBeHidden()
    await expect(outer).toBeVisible()
  })

  test('opened from a clipping, transformed panel, it is neither clipped nor painted under the layer below', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'panel')
    const trigger = page.getByRole('button', { name: 'Options' })
    const popover = page.getByRole('dialog', { name: 'Panel options' })
    await trigger.click()
    await expect(popover).toBeVisible()
    // The trigger and the popover share a tree, so the trigger names what it controls.
    await expect(trigger).toHaveAttribute(
      'aria-controls',
      /** @type {string} */ (await popover.getAttribute('id'))
    )
    const p = await box(popover)
    const panel = await box(page.locator('.panel'))
    expect(p.y + p.height).toBeGreaterThan(panel.y + panel.height + 8)
    const hits = await page.evaluate(
      points =>
        points.map(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('strata-popover')),
      [
        { x: p.x + p.width / 2, y: p.y + 6 },
        { x: p.x + p.width / 2, y: p.y + p.height - 6 },
      ]
    )
    expect(hits).toEqual([true, true])
  })

  test('follows its trigger when a panel in another shadow root scrolls', async ({ page }) => {
    await open(page)
    await scene(page, 'scroller')
    const popover = page.getByRole('dialog', { name: 'Run options' })
    await page.getByRole('button', { name: 'Options' }).click()
    const before = await box(popover)
    await page.evaluate(() => {
      const root = /** @type {ShadowRoot} */ (document.getElementById('scroller')?.shadowRoot)
      const scroll = /** @type {HTMLElement} */ (root.querySelector('.scroll'))
      scroll.scrollTop = 40
    })
    await expect
      .poll(async () => Math.round((await box(popover)).y))
      .toBe(Math.round(before.y - 40))
  })

  test('closes when its trigger stops rendering', async ({ page }) => {
    await open(page)
    await scene(page, 'popover')
    const popover = page.getByRole('dialog', { name: 'Run options' })
    await page.getByRole('button', { name: 'Options' }).click()
    await expect(popover).toBeVisible()
    await page.evaluate(() => document.getElementById('options')?.classList.add('gone'))
    await expect(popover).toBeHidden()
  })
  test('a clamped popover scrolls, and keeps its scroll when it is placed again', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'tall')
    const popover = page.getByRole('dialog', { name: 'Run log' })
    await page.getByRole('button', { name: 'Options' }).click()
    const scrolled = () =>
      popover.evaluate(
        el =>
          new Promise(done =>
            requestAnimationFrame(() => requestAnimationFrame(() => done(el.scrollTop)))
          )
      )
    expect(await popover.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true)
    await popover.evaluate(el => (el.scrollTop = 150))
    expect(await scrolled()).toBe(150)
    await page.setViewportSize({ width: 1200, height: 700 })
    await expect.poll(scrolled).toBe(150)
  })

  test('content that grows until the popover flips raises no ResizeObserver error', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'tall', { lines: 5, mid: true })
    await page.evaluate(() => {
      const w = /** @type {any} */ (window)
      w.errors = []
      window.addEventListener('error', e => w.errors.push(e.message))
    })
    const popover = page.getByRole('dialog', { name: 'Run log' })
    await page.getByRole('button', { name: 'Options' }).click()
    await popover.evaluate(el => {
      for (let i = 0; i < 16; i++)
        el.append(Object.assign(document.createElement('p'), { textContent: 'More' }))
    })
    const t = await box(page.locator('#options'))
    await expect
      .poll(async () => Math.round((await box(popover)).y + (await box(popover)).height))
      .toBe(Math.round(t.y - 4))
    await popover.evaluate(
      () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
    )
    expect(await page.evaluate(() => /** @type {any} */ (window).errors)).toEqual([])
  })

  test('shows the focus ring when it takes focus itself', async ({ page }) => {
    await open(page)
    await scene(page, 'panel')
    const popover = page.getByRole('dialog', { name: 'Panel options' })
    await page.getByRole('button', { name: 'Options' }).focus()
    await page.keyboard.press('Enter')
    await expect(popover).toBeFocused()
    expect(await popover.evaluate(el => getComputedStyle(el).outlineStyle)).toBe('solid')
  })

  test('a press on the trigger that turns into a pan leaves Shift+Tab closing it', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'popover')
    const trigger = page.getByRole('button', { name: 'Options' })
    const popover = page.getByRole('dialog', { name: 'Run options' })
    await trigger.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('textbox', { name: 'Seed' })).toBeFocused()
    await trigger.dispatchEvent('pointerdown', { pointerType: 'touch' })
    await trigger.dispatchEvent('pointercancel', { pointerType: 'touch' })
    await page.keyboard.press('Shift+Tab')
    await expect(trigger).toBeFocused()
    await expect(popover).toBeHidden()
  })

  test('after an outside press closes it, a later pointer leaves focus alone', async ({ page }) => {
    await open(page)
    await scene(page, 'popover')
    const trigger = page.getByRole('button', { name: 'Options' })
    await trigger.click()
    await page.mouse.click(BLANK.x, BLANK.y)
    await expect(trigger).toBeFocused()
    await page.mouse.click(BLANK.x, BLANK.y)
    await expect(trigger).not.toBeFocused()
    await page.locator('body').dispatchEvent('pointercancel')
    await expect(trigger).not.toBeFocused()
  })

  test('opens from a trigger that replaces the one it was given', async ({ page }) => {
    await open(page)
    await scene(page, 'popover')
    await page.evaluate(() => {
      const old = /** @type {HTMLElement} */ (document.getElementById('options'))
      const fresh = document.createElement('strata-button')
      fresh.id = 'options'
      fresh.textContent = 'Options'
      old.replaceWith(fresh)
    })
    const trigger = page.getByRole('button', { name: 'Options' })
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await trigger.click()
    await expect(page.getByRole('dialog', { name: 'Run options' })).toBeVisible()
  })
  test("scrolling a popover's own content does not place it again", async ({ page }) => {
    await open(page)
    await scene(page, 'tall')
    const popover = page.getByRole('dialog', { name: 'Run log' })
    await page.getByRole('button', { name: 'Options' }).click()
    // The first placing after the observer reports the popover's size comes a frame later.
    await popover.evaluate(
      () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
    )
    await page.evaluate(() => {
      const w = /** @type {any} */ (window)
      const replace = CSSStyleSheet.prototype.replaceSync
      w.placings = 0
      CSSStyleSheet.prototype.replaceSync = function (text) {
        if (text.includes('--st-overlay-x')) w.placings++
        return replace.call(this, text)
      }
    })
    const p = await box(popover)
    await page.mouse.move(p.x + p.width / 2, p.y + p.height / 2)
    for (let i = 0; i < 5; i++) await page.mouse.wheel(0, 100)
    await expect.poll(() => popover.evaluate(el => el.scrollTop)).toBeGreaterThan(0)
    await popover.evaluate(
      () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
    )
    expect(await page.evaluate(() => /** @type {any} */ (window).placings)).toBe(0)
  })
})

test.describe('strata-tooltip', () => {
  test('shows 500 ms after the pointer rests on its anchor, above it, and at once on keyboard focus', async ({
    page,
  }) => {
    await page.clock.install()
    await open(page)
    await freeze(page)
    await scene(page, 'tooltips')
    const fit = page.getByRole('button', { name: 'Fit' })
    const tip = page.locator('strata-tooltip[for="fit"]')
    await fit.hover()
    await page.clock.runFor(499)
    await expect(tip).toBeHidden()
    await page.clock.runFor(1)
    await expect(page.getByRole('tooltip', { name: 'Fit to view' })).toBeVisible()
    const t = await box(tip)
    const f = await box(fit)
    near(t.y + t.height, f.y - 4)
    near(t.x + t.width / 2, f.x + f.width / 2)

    await page.mouse.move(BLANK.x, BLANK.y)
    await page.clock.runFor(1000)
    await expect(tip).toBeHidden()
    await fit.focus()
    await page.keyboard.press('Tab')
    await expect(page.getByRole('tooltip', { name: 'Save to file' })).toBeVisible()
  })

  test('stays while the pointer is on it or its anchor, and hides 100 ms after it leaves both', async ({
    page,
  }) => {
    await page.clock.install()
    await open(page)
    await freeze(page)
    await scene(page, 'tooltips')
    const tip = page.locator('strata-tooltip[for="fit"]')
    await page.getByRole('button', { name: 'Fit' }).hover()
    await page.clock.runFor(500)
    const t = await box(tip)
    await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2)
    await page.clock.runFor(1000)
    await expect(tip).toBeVisible()
    await page.mouse.move(BLANK.x, BLANK.y)
    await page.clock.runFor(99)
    await expect(tip).toBeVisible()
    await page.clock.runFor(1)
    await expect(tip).toBeHidden()
  })

  test('hides on blur, and on Escape without moving focus, before an open popover sees the next Escape', async ({
    page,
  }) => {
    await page.clock.install()
    await open(page)
    await freeze(page)
    await scene(page, 'tooltips')
    const save = page.getByRole('button', { name: 'Save' })
    const saveTip = page.locator('strata-tooltip[for="save"]')
    await page.getByRole('button', { name: 'Fit' }).focus()
    await page.keyboard.press('Tab')
    await expect(saveTip).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(saveTip).toBeHidden()
    await expect(save).toBeFocused()

    await page.keyboard.press('Tab')
    const zoomTip = page.locator('strata-tooltip[for="zoom"]')
    await expect(zoomTip).toBeVisible()
    await page.evaluate(() => /** @type {HTMLElement} */ (document.activeElement).blur())
    await expect(zoomTip).toBeHidden()

    const options = page.getByRole('button', { name: 'Options' })
    const popover = page.getByRole('dialog', { name: 'Options' })
    const resetTip = page.locator('strata-tooltip[for="reset"]')
    await options.click()
    await page.getByRole('button', { name: 'Reset' }).hover()
    await page.clock.runFor(500)
    await expect(resetTip).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(resetTip).toBeHidden()
    await expect(popover).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(popover).toBeHidden()
    await expect(options).toBeFocused()
  })

  test("is its anchor's accessible description, shortcut included, shown or not", async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'tooltips')
    const save = page.getByRole('button', { name: 'Save' })
    await expect(save).toHaveAccessibleDescription('Save to file Ctrl+S')
    await page.getByRole('button', { name: 'Fit' }).focus()
    await page.keyboard.press('Tab')
    const tip = page.getByRole('tooltip', { name: 'Save to file Ctrl+S' })
    await expect(tip).toBeVisible()
    await expect(tip.locator('kbd')).toHaveText('Ctrl+S')
    await expect(save).toHaveAccessibleDescription('Save to file Ctrl+S')
  })

  test('shows at once on a neighbouring anchor, and within 300 ms of one hiding', async ({
    page,
  }) => {
    await page.clock.install()
    await open(page)
    await freeze(page)
    await scene(page, 'tooltips')
    const fit = page.getByRole('button', { name: 'Fit' })
    const zoom = page.getByRole('button', { name: 'Zoom' })
    const fitTip = page.locator('strata-tooltip[for="fit"]')
    const zoomTip = page.locator('strata-tooltip[for="zoom"]')
    await fit.hover()
    await page.clock.runFor(500)
    await zoom.hover()
    await expect(zoomTip).toBeVisible()
    await expect(fitTip).toBeHidden()

    await page.mouse.move(BLANK.x, BLANK.y)
    await page.clock.runFor(100)
    await expect(zoomTip).toBeHidden()
    await page.clock.runFor(200)
    await fit.hover()
    await expect(fitTip).toBeVisible()

    await page.mouse.move(BLANK.x, BLANK.y)
    await page.clock.runFor(100)
    await page.clock.runFor(300)
    await zoom.hover()
    await page.clock.runFor(499)
    await expect(zoomTip).toBeHidden()
    await page.clock.runFor(1)
    await expect(zoomTip).toBeVisible()
  })

  test("shows nothing for touch on an enabled anchor, and a disabled control's reason on a tap", async ({
    page,
  }) => {
    await page.clock.install()
    await open(page)
    await freeze(page)
    await scene(page, 'tooltips')
    const fit = page.getByRole('button', { name: 'Fit' })
    await fit.dispatchEvent('pointerenter', { pointerType: 'touch' })
    await fit.dispatchEvent('pointerdown', { pointerType: 'touch' })
    await page.clock.runFor(1000)
    await expect(page.locator('strata-tooltip[for="fit"]')).toBeHidden()

    await page
      .getByRole('button', { name: 'Run' })
      .dispatchEvent('pointerdown', { pointerType: 'touch' })
    const reason = page.getByRole('tooltip', { name: 'Nothing to run yet' })
    await expect(reason).toBeVisible()
    await page.mouse.click(BLANK.x, BLANK.y)
    await expect(reason).toBeHidden()
  })

  test("a disabled control's reason is its tooltip and description, never a title", async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'tooltips')
    const run = page.getByRole('button', { name: 'Run' })
    await expect(run).toHaveAccessibleDescription('Nothing to run yet')
    await expect(run).not.toHaveAttribute('title')
    await page.getByRole('button', { name: 'Zoom' }).focus()
    await page.keyboard.press('Tab')
    await expect(run).toBeFocused()
    const reason = page.getByRole('tooltip', { name: 'Nothing to run yet' })
    await expect(reason).toBeVisible()
    // Pressing the disabled button keeps its reason, and a press on the reason goes nowhere.
    await page.evaluate(() => {
      const w = /** @type {any} */ (window)
      w.runs = 0
      document.querySelector('strata-button[disabled]')?.addEventListener('click', () => w.runs++)
    })
    await run.click({ force: true })
    await expect(reason).toBeVisible()
    await reason.click()
    expect(await page.evaluate(() => /** @type {any} */ (window).runs)).toBe(0)

    // A checkbox takes focus on its host, so its tooltip stays out of its name.
    const snap = page.getByRole('checkbox', { name: 'Snap', exact: true })
    await expect(snap).toHaveAccessibleDescription('Only while paused')
    await expect(snap).not.toHaveAttribute('title')
    await page.keyboard.press('Tab')
    await expect(snap).toBeFocused()
    await expect(page.locator('strata-checkbox strata-tooltip')).toBeVisible()
    await expect(snap).toHaveAccessibleName('Snap')

    // A title the page gives later with the same text stands for the reason, until it goes.
    const runHost = page.locator('strata-button[variant="primary"]')
    await runHost.evaluate(el => el.setAttribute('title', 'Nothing to run yet'))
    await expect(runHost.locator('strata-tooltip')).toHaveCount(0)
    await runHost.evaluate(el => el.removeAttribute('title'))
    await expect(runHost.locator('strata-tooltip')).toHaveCount(1)

    // Enabled again, the reason goes; and a page's title with the same text stands for it.
    await runHost.evaluate(el => el.removeAttribute('disabled'))
    await expect(run).toHaveAccessibleDescription('')
    await expect(runHost.locator('strata-tooltip')).toHaveCount(0)
    await page.evaluate(() => {
      const box = document.createElement('strata-checkbox')
      box.setAttribute('disabled', '')
      box.setAttribute('reason', 'Saved with the project')
      box.setAttribute('title', 'Saved with the project')
      box.textContent = 'Shared'
      document.getElementById('scene')?.append(box)
    })
    await expect(page.getByRole('checkbox', { name: 'Shared' })).toBeVisible()
    await expect(page.locator('strata-checkbox[title] strata-tooltip')).toHaveCount(0)
  })
  test('a press outside an open popover closes it, even on an anchor whose tooltip shows', async ({
    page,
  }) => {
    await page.clock.install()
    await open(page)
    await freeze(page)
    await scene(page, 'tooltips')
    const options = page.getByRole('button', { name: 'Options' })
    const popover = page.getByRole('dialog', { name: 'Options' })
    await options.click()
    await expect(popover).toBeVisible()
    const saved = page.getByText('Saved locally')
    await saved.hover()
    await page.clock.runFor(500)
    await expect(page.getByRole('tooltip', { name: 'Saved 2 minutes ago' })).toBeVisible()
    await saved.click()
    await expect(popover).toBeHidden()
    await expect(options).toBeFocused()
  })

  test('a disabled segmented control shows its reason on keyboard focus', async ({ page }) => {
    await open(page)
    await scene(page, 'tooltips')
    await page.getByText('Saved locally').click()
    await page.getByRole('button', { name: 'Options' }).focus()
    await page.keyboard.press('Tab')
    await expect(page.getByRole('radio', { name: 'Design' })).toBeFocused()
    await expect(page.locator('strata-segmented strata-tooltip')).toBeVisible()
    await expect(page.getByRole('radiogroup', { name: 'Mode' })).toHaveAccessibleDescription(
      'Only while running'
    )
  })

  test("a page's tooltip for a kit control describes its button and shows on keyboard focus", async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'tooltips')
    const center = page.getByRole('button', { name: 'Center' })
    await expect(center).toHaveAccessibleDescription('Center the view Ctrl+0')
    await page.locator('strata-segmented').getByRole('radio', { name: 'Design' }).focus()
    await page.keyboard.press('Tab')
    await expect(center).toBeFocused()
    await expect(page.locator('strata-tooltip[for="center"]')).toBeVisible()
  })

  test("a disabled kit control with a page's tooltip shows its reason with the tooltip's shortcut", async ({
    page,
  }) => {
    await page.clock.install()
    await open(page)
    await freeze(page)
    await scene(page, 'tooltips')
    const back = page.getByRole('button', { name: 'Back' })
    await expect(back).toHaveAccessibleDescription('Step back needs a paused run Alt+B')
    await back.hover()
    await page.clock.runFor(500)
    const shown = page.locator('strata-tooltip:popover-open')
    await expect(shown).toHaveCount(1)
    await expect(shown).toHaveText(/Step back needs a paused run\s*Alt\+B/)
    await page.locator('#back').evaluate(el => el.removeAttribute('disabled'))
    await expect(back).toHaveAccessibleDescription('Step back Alt+B')
    await page.mouse.move(BLANK.x, BLANK.y)
    await page.clock.runFor(1000)
    await back.hover()
    await page.clock.runFor(500)
    await expect(page.locator('strata-tooltip:popover-open')).toHaveText(/^Step back\s*Alt\+B$/)
  })

  test('pressing a field hides its tooltip until the pointer leaves, and a touch on it shows none', async ({
    page,
  }) => {
    await page.clock.install()
    await open(page)
    await freeze(page)
    await scene(page, 'tooltips')
    const name = page.getByRole('textbox', { name: 'Name' })
    const tip = page.locator('strata-tooltip[for="name"]')
    await name.hover()
    await page.clock.runFor(500)
    await expect(tip).toBeVisible()
    await page.mouse.down()
    await page.clock.runFor(300)
    await expect(tip).toBeHidden()
    await page.mouse.up()
    await page.clock.runFor(300)
    await expect(tip).toBeHidden()

    await page.mouse.move(BLANK.x, BLANK.y)
    await name.evaluate(el => /** @type {HTMLElement} */ (el).blur())
    await page.clock.runFor(1000)
    await name.dispatchEvent('pointerdown', { pointerType: 'touch' })
    await name.focus()
    await page.clock.runFor(1000)
    await expect(tip).toBeHidden()
  })

  test('a tooltip given another anchor hides from the first', async ({ page }) => {
    await page.clock.install()
    await open(page)
    await freeze(page)
    await scene(page, 'tooltips')
    // Found by its text, which stays when its `for` changes.
    const tip = page.locator('strata-tooltip', { hasText: 'Fit to view' })
    await page.getByRole('button', { name: 'Fit' }).hover()
    await page.clock.runFor(500)
    await expect(tip).toBeVisible()
    await tip.evaluate(el => el.setAttribute('for', 'zoom'))
    await page.mouse.move(BLANK.x, BLANK.y)
    await page.clock.runFor(1000)
    await expect(tip).toBeHidden()
  })

  test('a tooltip describes and shows for an anchor that replaces the one it was given', async ({
    page,
  }) => {
    await page.clock.install()
    await open(page)
    await freeze(page)
    await scene(page, 'tooltips')
    await page.evaluate(() => {
      const fresh = Object.assign(document.createElement('button'), {
        id: 'fit',
        type: 'button',
        textContent: 'Fit',
      })
      document.getElementById('fit')?.replaceWith(fresh)
    })
    const fit = page.getByRole('button', { name: 'Fit' })
    await expect(fit).toHaveAccessibleDescription('Fit to view')
    await fit.hover()
    await page.clock.runFor(500)
    await expect(page.getByRole('tooltip', { name: 'Fit to view' })).toBeVisible()
  })
  test('a tooltip that leaves a disabled control shows its own text again', async ({ page }) => {
    await page.clock.install()
    await open(page)
    await freeze(page)
    await scene(page, 'tooltips')
    await page.evaluate(() => {
      const fresh = Object.assign(document.createElement('strata-button'), {
        id: 'back',
        textContent: 'Back',
      })
      document.getElementById('back')?.replaceWith(fresh)
    })
    const back = page.getByRole('button', { name: 'Back' })
    await expect(back).toHaveAccessibleDescription('Step back Alt+B')
    await back.hover()
    await page.clock.runFor(500)
    const shown = page.locator('strata-tooltip:popover-open')
    await expect(shown.locator('.text')).toBeVisible()
    await expect(shown.locator('.reason')).toBeHidden()
  })

  test('a kit control keeps its description when a new tooltip for it comes before the old one goes', async ({
    page,
  }) => {
    await open(page)
    await scene(page, 'tooltips')
    await page.evaluate(() => {
      const old = /** @type {HTMLElement} */ (
        document.querySelector('strata-tooltip[for="center"]')
      )
      const fresh = Object.assign(document.createElement('strata-tooltip'), {
        textContent: 'Center the view',
      })
      fresh.setAttribute('for', 'center')
      fresh.setAttribute('shortcut', 'Ctrl+0')
      old.before(fresh)
      old.remove()
    })
    await expect(page.getByRole('button', { name: 'Center' })).toHaveAccessibleDescription(
      'Center the view Ctrl+0'
    )
  })

  test('a tooltip finds an anchor given its id later', async ({ page }) => {
    await page.clock.install()
    await open(page)
    await freeze(page)
    await page.evaluate(() => {
      const host = /** @type {HTMLElement} */ (document.getElementById('host'))
      host.innerHTML =
        '<div class="scene"><button type="button">Export</button><strata-tooltip for="export">Export a report</strata-tooltip></div>'
      const button = /** @type {HTMLElement} */ (host.querySelector('button'))
      button.id = 'export'
    })
    const button = page.getByRole('button', { name: 'Export' })
    await expect(button).toHaveAccessibleDescription('Export a report')
    await button.hover()
    await page.clock.runFor(500)
    await expect(page.getByRole('tooltip', { name: 'Export a report' })).toBeVisible()
  })
})

test.describe('kit controls and the overlays that anchor to them', () => {
  test("a page's tooltip and popover written before their kit controls use the controls' buttons", async ({
    page,
  }) => {
    await open(page)
    await page.evaluate(() => {
      const host = /** @type {HTMLElement} */ (document.getElementById('host'))
      host.innerHTML = `<div class="scene"><strata-tooltip for="back" shortcut="Alt+B">Step back</strata-tooltip><strata-popover for="options" label="Options"><p>Seed 42</p></strata-popover><strata-button id="back" disabled reason="Needs a paused run">Back</strata-button><strata-button id="options">Options</strata-button></div>`
    })
    const back = page.getByRole('button', { name: 'Back' })
    await expect(back).toHaveAccessibleDescription('Needs a paused run Alt+B')
    await expect(page.locator('#back')).not.toHaveAttribute('aria-describedby')
    await expect(page.locator('#back strata-tooltip')).toHaveCount(0)
    const options = page.getByRole('button', { name: 'Options' })
    await expect(options).toHaveAttribute('aria-haspopup', 'dialog')
    await expect(options).toHaveAttribute('aria-expanded', 'false')
    for (const name of ['aria-haspopup', 'aria-expanded', 'aria-controls'])
      await expect(page.locator('#options')).not.toHaveAttribute(name)
  })

  test("a page's tooltip on a control focused on its host gives the reason by text", async ({
    page,
  }) => {
    await open(page)
    await page.evaluate(() => {
      const host = /** @type {HTMLElement} */ (document.getElementById('host'))
      host.innerHTML = `<div class="scene"><strata-checkbox id="snap" disabled reason="Only while paused">Snap</strata-checkbox><strata-tooltip for="snap" shortcut="Alt+G">Snap to grid</strata-tooltip></div>`
    })
    const snap = page.getByRole('checkbox', { name: 'Snap' })
    await expect(snap).toHaveAccessibleDescription('Only while paused Alt+G')
    await expect(snap).not.toHaveAttribute('aria-describedby')
  })

  test('a disabled control keeps its reason when its tooltip moves away as the reason changes', async ({
    page,
  }) => {
    await open(page)
    await page.evaluate(() => {
      const host = /** @type {HTMLElement} */ (document.getElementById('host'))
      host.innerHTML = `<div class="scene"><strata-button id="x" disabled reason="Needs a run">First</strata-button><strata-button id="y">Second</strata-button><strata-tooltip for="x">Run it</strata-tooltip></div>`
    })
    await expect(page.getByRole('button', { name: 'First' })).toHaveAccessibleDescription(
      'Needs a run'
    )
    await page.evaluate(() => {
      const [first, second] = /** @type {HTMLElement[]} */ ([
        ...document.querySelectorAll('strata-button'),
      ])
      first.removeAttribute('id')
      second.id = 'x'
      first.setAttribute('reason', 'Needs a paused run')
    })
    const first = page.getByRole('button', { name: 'First' })
    await expect(first).toHaveAccessibleDescription('Needs a paused run')
    await expect(page.locator('strata-button:not([id]) strata-tooltip')).toHaveCount(1)
  })

  test('every control notices a title the page gives later, which stands for its reason', async ({
    page,
  }) => {
    await open(page)
    const tags = [
      'strata-checkbox',
      'strata-switch',
      'strata-segmented',
      'strata-input',
      'strata-unit-input',
      'strata-slider',
    ]
    await page.evaluate(tags => {
      const host = /** @type {HTMLElement} */ (document.getElementById('host'))
      host.replaceChildren(
        ...tags.map(tag => {
          const el = document.createElement(tag)
          el.setAttribute('label', 'Level')
          el.setAttribute('disabled', '')
          el.setAttribute('reason', 'Only while paused')
          el.textContent = 'Level'
          return el
        })
      )
    }, tags)
    // The tooltips each control keeps in its own shadow root: a slider's exact field has its own.
    const own = () =>
      page.evaluate(
        tags =>
          tags.map(
            tag =>
              [...(document.querySelector(tag)?.shadowRoot?.children ?? [])].filter(
                el => el.localName === 'strata-tooltip'
              ).length
          ),
        tags
      )
    expect(await own()).toEqual(tags.map(() => 1))
    await page.evaluate(tags => {
      for (const tag of tags)
        document.querySelector(tag)?.setAttribute('title', 'Only while paused')
    }, tags)
    expect(await own()).toEqual(tags.map(() => 0))
  })

  test('a title given while someone types keeps what they typed', async ({ page }) => {
    await open(page)
    await page.evaluate(() => {
      const host = /** @type {HTMLElement} */ (document.getElementById('host'))
      host.innerHTML =
        '<strata-unit-input label="Timeout" quantity="duration" unit="ms" value="2000"></strata-unit-input>'
    })
    const field = page.getByRole('textbox', { name: 'Timeout' })
    await field.fill('35')
    await page
      .locator('strata-unit-input')
      .evaluate(el => el.setAttribute('title', 'Applies to new runs'))
    await expect(field).toHaveValue('35')
  })
})

for (const theme of THEMES)
  test(`open popovers and shown tooltips pass axe in the ${theme.name} theme`, async ({ page }) => {
    await page.clock.install()
    await open(page, theme)
    // axe runs on timers, so the clock keeps flowing here; no delay is measured.
    await scene(page, 'popover')
    await page.getByRole('button', { name: 'Options' }).click()
    await page.getByRole('button', { name: 'More' }).click()
    await expect(page.getByRole('dialog', { name: 'More options' })).toBeVisible()
    expect(await seriousViolations(page)).toEqual([])

    await scene(page, 'tooltips')
    for (const [name, text] of [
      ['Fit', 'Fit to view'],
      ['Save', 'Save to file Ctrl+S'],
      ['Run', 'Nothing to run yet'],
    ]) {
      await page.getByRole('button', { name, exact: true }).hover()
      await page.clock.runFor(500)
      await expect(page.getByRole('tooltip', { name: text })).toBeVisible()
      expect(await seriousViolations(page), `with the ${name} tooltip`).toEqual([])
      await page.mouse.move(BLANK.x, BLANK.y)
      await page.clock.runFor(1000)
    }
  })

for (const theme of THEMES) {
  test(
    `an open popover matches its visual snapshot in the ${theme.name} theme`,
    { tag: '@visual' },
    async ({ page }) => {
      await open(page, theme)
      await scene(page, 'popover')
      await page.getByRole('button', { name: 'Options' }).click()
      const popover = page.getByRole('dialog', { name: 'Run options' })
      await expect(popover).toBeVisible()
      await expect(page).toHaveScreenshot(`popover-${theme.name}.png`, {
        clip: await region(page.locator('#options'), popover),
      })
    }
  )

  test(
    `a shown tooltip matches its visual snapshot in the ${theme.name} theme`,
    { tag: '@visual' },
    async ({ page }) => {
      await page.clock.install()
      await open(page, theme)
      await freeze(page)
      await scene(page, 'tooltips')
      const save = page.getByRole('button', { name: 'Save' })
      await save.hover()
      await page.clock.runFor(500)
      const tip = page.getByRole('tooltip', { name: 'Save to file Ctrl+S' })
      await expect(tip).toBeVisible()
      await expect(page).toHaveScreenshot(`tooltip-${theme.name}.png`, {
        clip: await region(save, tip),
      })
    }
  )
}
