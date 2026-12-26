// @ts-check
// The kit's controls at their edges (task 0503, ADR 0028): attributes set in any order or after
// the control is in the page, commits on blur and in other units, exact decimals, stepping, focus,
// IME and held keys, forced-colors mode, and the disabled look in every theme.
import { test, expect } from '../../../tools/testing/playwright.js'
import { THEMES, FIXTURES, open, recordChanges, changes, noErrors } from './kit-harness.js'

test.afterEach(noErrors)

/**
 * Mounts one element in the host, with attributes set after it is in the page when `late`.
 * @param {import('@playwright/test').Page} page
 * @param {string} tag @param {Record<string, string>} attrs @param {{ late?: boolean, text?: string }} [options]
 */
async function mount(page, tag, attrs, { late = false, text = '' } = {}) {
  await page.evaluate(
    async ({ fixtures, tag, attrs, late, text }) => {
      const f = await import(fixtures)
      const host = /** @type {HTMLElement} */ (document.getElementById('host'))
      const el = late ? f.make(tag, {}, text) : f.make(tag, attrs, text)
      host.append(el)
      if (late) for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value)
    },
    { fixtures: FIXTURES, tag, attrs, late, text }
  )
}

test('a slider given its settings after it is in the page uses them all', async ({ page }) => {
  await open(page)
  await recordChanges(page)
  await mount(
    page,
    'strata-slider',
    { label: 'Timeout', quantity: 'duration', unit: 'ms', min: '0', max: '5000', value: '2000' },
    { late: true }
  )
  const slider = page.getByRole('slider', { name: 'Timeout' })
  await expect(slider).toHaveAttribute('aria-valuetext', '2,000 ms')
  await slider.focus()
  await page.keyboard.press('ArrowRight')
  expect(await changes(page)).toEqual([2001])
  // Its exact field follows a later unit, range and label.
  await page.evaluate(() => {
    const slider = /** @type {HTMLElement} */ (document.querySelector('strata-slider'))
    slider.setAttribute('unit', 's')
    slider.setAttribute('max', '10000')
    slider.setAttribute('label', 'Deadline')
  })
  const exact = page.getByRole('textbox', { name: 'Deadline' })
  await expect(page.getByRole('slider', { name: 'Deadline' })).toHaveAttribute(
    'aria-valuetext',
    '2.001 s'
  )
  await exact.focus()
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.type('8')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('slider', { name: 'Deadline' })).toHaveAttribute(
    'aria-valuenow',
    '8000'
  )
})

test('a slider and a unit input keep their value within a range given in any order', async ({
  page,
}) => {
  await open(page)
  // The value comes before the range that admits it.
  await page.evaluate(async fixtures => {
    const f = await import(fixtures)
    const host = /** @type {HTMLElement} */ (document.getElementById('host'))
    for (const tag of ['strata-slider', 'strata-unit-input']) {
      const el = f.make(tag, { label: tag, quantity: 'duration', unit: 'ms' })
      el.setAttribute('value', '250')
      el.setAttribute('min', '0')
      el.setAttribute('max', '1000')
      host.append(el)
    }
  }, FIXTURES)
  const values = () =>
    page.evaluate(() =>
      ['strata-slider', 'strata-unit-input'].map(
        tag => /** @type {any} */ (document.querySelector(tag)).value
      )
    )
  expect(await values()).toEqual([250, 250])
  // A range that shrinks below the value takes the value with it.
  await page.evaluate(() => {
    for (const tag of ['strata-slider', 'strata-unit-input'])
      document.querySelector(tag)?.setAttribute('max', '100')
  })
  expect(await values()).toEqual([100, 100])
  await expect(page.getByRole('slider')).toHaveAttribute('aria-valuenow', '100')
})

test('a field commits on blur what it was given back, after an Enter', async ({ page }) => {
  await open(page)
  await recordChanges(page)
  await mount(page, 'strata-input', { label: 'Name', value: 'Orders API' })
  await mount(page, 'strata-unit-input', {
    label: 'Timeout',
    quantity: 'duration',
    unit: 'ms',
    value: '500',
  })
  // Tab moves to this button rather than out of the page, where Firefox blurs nothing.
  await mount(page, 'strata-button', {}, { text: 'Save' })
  for (const [name, first, back] of [
    ['Name', 'Checkout API', 'Orders API'],
    ['Timeout', '2s', '500'],
  ]) {
    const field = page.getByRole('textbox', { name })
    await field.focus()
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.type(first)
    await page.keyboard.press('Enter')
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.type(back)
    await page.keyboard.press('Tab')
  }
  expect(await changes(page)).toEqual(['Checkout API', 'Orders API', 2000, 500])
})

test('a unit input stores exactly what is typed, and an Enter that changes nothing stores nothing', async ({
  page,
}) => {
  await open(page)
  await recordChanges(page)
  await mount(page, 'strata-unit-input', {
    label: 'Wait',
    quantity: 'duration',
    unit: 'min',
    value: '1000',
  })
  await mount(page, 'strata-unit-input', { label: 'Share', quantity: 'percent', unit: '%' })
  await mount(page, 'strata-unit-input', { label: 'Payload', quantity: 'size', unit: 'KB' })
  await mount(page, 'strata-unit-input', { label: 'Delay', quantity: 'duration', unit: 'ms' })
  // 1000 ms shows as 0.016667 min; an Enter without an edit keeps 1000 exactly.
  await page.getByRole('textbox', { name: 'Wait' }).focus()
  await page.keyboard.press('Enter')
  for (const [name, typed] of [
    ['Share', '57'],
    ['Payload', '1.005'],
  ]) {
    await page.getByRole('textbox', { name }).focus()
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.type(typed)
    await page.keyboard.press('Enter')
  }
  // Steps are exact too, and a duration refuses to go below zero.
  await page.getByRole('textbox', { name: 'Share' }).focus()
  await page.keyboard.press('ArrowUp')
  const delay = page.getByRole('textbox', { name: 'Delay' })
  await delay.focus()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.type('-5')
  await page.keyboard.press('Enter')
  await expect(delay).toHaveAttribute('aria-invalid', 'true')
  expect(await changes(page)).toEqual([0.57, 1005, 0.58])
})

test('Up and Down step from what is typed but not yet committed', async ({ page }) => {
  await open(page)
  await recordChanges(page)
  await mount(page, 'strata-unit-input', {
    label: 'Timeout',
    quantity: 'duration',
    unit: 'ms',
    value: '500',
  })
  await page.getByRole('textbox', { name: 'Timeout' }).focus()
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.type('2s')
  await page.keyboard.press('ArrowUp')
  expect(await changes(page)).toEqual([2001])
})

test('a slider steps on its grid from any start, and its ticks count every step', async ({
  page,
}) => {
  await open(page)
  await mount(page, 'strata-slider', { label: 'Half', min: '0.5', max: '5', step: '1' })
  await mount(page, 'strata-slider', {
    label: 'Tiny',
    min: '0',
    max: '0.000001',
    step: '0.0000001',
  })
  await mount(page, 'strata-slider', {
    label: 'Tenths',
    min: '0',
    max: '0.3',
    step: '0.1',
    ticks: '',
  })
  const half = page.getByRole('slider', { name: 'Half' })
  await half.focus()
  await page.keyboard.press('ArrowRight')
  await expect(half).toHaveAttribute('aria-valuenow', '1.5')
  const tiny = page.getByRole('slider', { name: 'Tiny' })
  await tiny.focus()
  await page.keyboard.press('ArrowRight')
  await expect(tiny).toHaveAttribute('aria-valuenow', '1e-7')
  const ticks = await page.evaluate(
    () =>
      /** @type {ShadowRoot} */ (
        document.querySelectorAll('strata-slider')[2].shadowRoot
      ).querySelectorAll('.ticks span').length
  )
  expect(ticks).toBe(4)
})

test("a slider's exact field shows the value it settled on, and ignores an empty commit", async ({
  page,
}) => {
  await open(page)
  await recordChanges(page)
  await mount(page, 'strata-slider', { label: 'Replicas', min: '0', max: '10', value: '10' })
  const exact = page.getByRole('spinbutton', { name: 'Replicas' })
  await expect(exact).toHaveAttribute('min', '0')
  await expect(exact).toHaveAttribute('max', '10')
  await exact.focus()
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.type('15')
  await page.keyboard.press('Enter')
  await expect(exact).toHaveValue('10')
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.press('Backspace')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('slider', { name: 'Replicas' })).toHaveAttribute(
    'aria-valuenow',
    '10'
  )
  expect(await changes(page)).toEqual([])
})

test('clicking a slider’s track moves it and keeps the focus on its thumb', async ({ page }) => {
  await open(page)
  await mount(page, 'strata-slider', { label: 'Level', min: '0', max: '100', value: '0' })
  const track = page.locator('strata-slider').locator('.track')
  const box = /** @type {{ x: number, y: number, width: number, height: number }} */ (
    await track.boundingBox()
  )
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  const slider = page.getByRole('slider', { name: 'Level' })
  await expect(slider).toBeFocused()
  await expect(slider).toHaveAttribute('aria-valuenow', '50')
})

test('keys pressed while composing text, and a held toggle key, change nothing', async ({
  page,
}) => {
  await open(page)
  await recordChanges(page)
  await mount(page, 'strata-input', { label: 'City', value: '' })
  await mount(page, 'strata-checkbox', {}, { text: 'Cache' })
  await page.evaluate(() => {
    const input = /** @type {HTMLInputElement} */ (
      document.querySelector('strata-input')?.shadowRoot?.querySelector('input')
    )
    input.value = '東京'
    input.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        isComposing: true,
        bubbles: true,
        composed: true,
      })
    )
  })
  const box = page.getByRole('checkbox', { name: 'Cache' })
  await box.focus()
  await page.keyboard.down(' ')
  await page.keyboard.down(' ')
  await page.keyboard.up(' ')
  expect(await changes(page)).toEqual([true])
})

test('properties set before a control is defined reach it', async ({ page }) => {
  await open(page)
  const result = await page.evaluate(async fixtures => {
    const f = await import(fixtures)
    const kit = await import('/packages/ui/src/elements/kit/index.js')
    const host = /** @type {HTMLElement} */ (document.getElementById('host'))
    const box = /** @type {any} */ (f.make('test-late-checkbox', {}, 'Late'))
    box.checked = true
    box.disabled = true
    const field = /** @type {any} */ (f.make('test-late-field', { label: 'Late field' }))
    field.value = 'typed early'
    host.append(box, field)
    customElements.define('test-late-checkbox', class extends kit.StrataCheckbox {})
    customElements.define('test-late-field', class extends kit.StrataInput {})
    return {
      checked: box.getAttribute('aria-checked'),
      disabled: box.getAttribute('aria-disabled'),
      shadowed: ['checked', 'disabled'].filter(name => Object.hasOwn(box, name)),
      value: field.shadowRoot.querySelector('input').value,
    }
  }, FIXTURES)
  expect(result).toEqual({ checked: 'true', disabled: 'true', shadowed: [], value: 'typed early' })
})

test('a segmented control keeps its segments as it changes, and follows its options', async ({
  page,
}) => {
  await open(page)
  await page.evaluate(async fixtures => {
    const f = await import(fixtures)
    const host = /** @type {HTMLElement} */ (document.getElementById('host'))
    host.append(
      f.make(
        'strata-segmented',
        { label: 'View', value: 'a' },
        f.make('option', { value: 'a' }, 'Alpha'),
        f.make('option', { value: 'b' }, 'Beta')
      )
    )
  }, FIXTURES)
  const view = page.getByRole('radiogroup', { name: 'View' })
  const beta = view.getByRole('radio', { name: 'Beta' })
  const before = await beta.elementHandle()
  await view.getByRole('radio', { name: 'Alpha' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(beta).toBeFocused()
  expect(await beta.evaluate((el, old) => el === old, before)).toBe(true)
  // An option's value changed later shows at once.
  await page.evaluate(() => document.querySelectorAll('option')[1].setAttribute('value', 'c'))
  await expect.poll(() => beta.getAttribute('data-value')).toBe('c')
})

test('a control keeps a title the page gave it, and a mixed box that is also checked toggles to checked first', async ({
  page,
}) => {
  await open(page)
  await mount(
    page,
    'strata-checkbox',
    { title: 'Saved with the project', checked: '', mixed: '' },
    { text: 'Encrypt' }
  )
  const box = page.getByRole('checkbox', { name: 'Encrypt' })
  await expect(box).toHaveAttribute('title', 'Saved with the project')
  await box.focus()
  await page.keyboard.press('Space')
  await expect(box).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.press('Space')
  await expect(box).toHaveAttribute('aria-checked', 'false')
})

test('focusing a control focuses what takes its keys', async ({ page }) => {
  await open(page)
  await mount(page, 'strata-button', {}, { text: 'Run' })
  await mount(page, 'strata-input', { label: 'Name' })
  await mount(page, 'strata-slider', { label: 'Level', min: '0', max: '10', value: '3' })
  const focused = await page.evaluate(() =>
    ['strata-button', 'strata-input', 'strata-slider'].map(tag => {
      const el = /** @type {HTMLElement} */ (document.querySelector(tag))
      el.focus()
      const inner = /** @type {HTMLElement|null} */ (el.shadowRoot?.activeElement ?? null)
      return inner?.localName === 'strata-unit-input' || inner?.localName === 'strata-input'
        ? 'exact field'
        : (inner?.getAttribute('role') ?? inner?.localName ?? null)
    })
  )
  expect(focused).toEqual(['button', 'input', 'slider'])
})

test('a disabled slider gives its reason on its exact field too', async ({ page }) => {
  await open(page)
  await mount(page, 'strata-slider', {
    label: 'Level',
    min: '0',
    max: '10',
    value: '3',
    disabled: '',
    reason: 'Only while paused',
  })
  // As its tooltip and accessible description, not a title (ADR 0029).
  const field = page.getByRole('spinbutton', { name: 'Level' })
  await expect(field).toHaveAccessibleDescription('Only while paused')
  await expect(field).not.toHaveAttribute('title')
})

for (const theme of THEMES)
  test(`a switch's thumb stays inside its track in the ${theme.name} theme`, async ({ page }) => {
    await open(page, theme)
    await mount(page, 'strata-switch', { checked: '' }, { text: 'Snap' })
    const inside = await page.evaluate(() => {
      const root = /** @type {ShadowRoot} */ (document.querySelector('strata-switch')?.shadowRoot)
      const track = /** @type {HTMLElement} */ (root.querySelector('.track'))
      const thumb = /** @type {HTMLElement} */ (root.querySelector('.thumb'))
      const t = track.getBoundingClientRect()
      const b = thumb.getBoundingClientRect()
      const border = parseFloat(getComputedStyle(track).borderRightWidth)
      return b.right <= t.right - border + 0.01 && b.left >= t.left + border - 0.01
    })
    expect(inside).toBe(true)
  })

test('in forced-colors mode, a control’s state still shows', async ({ page }) => {
  await open(page, THEMES[0], { forcedColors: 'active' })
  await mount(page, 'strata-checkbox', {}, { text: 'Off' })
  await mount(page, 'strata-checkbox', { checked: '' }, { text: 'On' })
  await mount(page, 'strata-switch', {}, { text: 'Off switch' })
  await mount(page, 'strata-switch', { checked: '' }, { text: 'On switch' })
  await page.evaluate(async fixtures => {
    const f = await import(fixtures)
    document
      .getElementById('host')
      ?.append(
        f.make(
          'strata-segmented',
          { label: 'View', value: 'a' },
          f.make('option', { value: 'a' }, 'Alpha'),
          f.make('option', { value: 'b' }, 'Beta')
        )
      )
  }, FIXTURES)
  const looks = await page.evaluate(() => {
    const look = (/** @type {Element|null|undefined} */ el) =>
      el ? getComputedStyle(el).backgroundColor : null
    const part = (/** @type {Element} */ host, /** @type {string} */ selector) =>
      host.shadowRoot?.querySelector(selector)
    const [offBox, onBox] = document.querySelectorAll('strata-checkbox')
    const [offSwitch, onSwitch] = document.querySelectorAll('strata-switch')
    const segments =
      document.querySelector('strata-segmented')?.shadowRoot?.querySelectorAll('[role="radio"]') ??
      []
    return {
      forced: matchMedia('(forced-colors: active)').matches,
      checkbox: look(part(offBox, '.box')) !== look(part(onBox, '.box')),
      switch: look(part(offSwitch, '.track')) !== look(part(onSwitch, '.track')),
      segmented: look(segments[0]) !== look(segments[1]),
    }
  })
  expect(looks).toEqual({ forced: true, checkbox: true, switch: true, segmented: true })
})
