// @ts-check
// Interface icons (task 0514, design system §13): <strata-icon> draws from an in-house sprite
// inlined into the page, 16 px on a 16 px grid or 20 px in the top bar, with a 1.5 px round stroke
// in the current text colour inside 1 px of padding; named icons are images, the rest are hidden.
import { fileURLToPath, pathToFileURL } from 'node:url'
import { test, expect } from '../../../tools/testing/playwright.js'
import { THEMES, open, noErrors } from './kit-harness.js'
import { ICON_NAMES } from './icon-fixtures.js'

const ICON_FIXTURES = '/packages/ui/test/icon-fixtures.js'

test.afterEach(noErrors)

/** Every icon's name, from the fixtures, so the test and the gallery agree. */
const NAMES = [...ICON_NAMES]

/** The offline app, as a file:// URL, whichever way the project serves its pages. */
const OFFLINE = pathToFileURL(
  fileURLToPath(new URL('../../../dist/strata.html', import.meta.url))
).href

/** @param {import('@playwright/test').Page} page */
async function gallery(page) {
  await page.evaluate(async fixtures => (await import(fixtures)).gallery(), ICON_FIXTURES)
}

test('each icon is 16 px, or 20 px, drawn with a 1.5 px round stroke in the current colour inside 1 px of padding', async ({
  page,
}) => {
  await open(page)
  await gallery(page)
  const drawn = await page.evaluate(() => {
    const host = /** @type {HTMLElement} */ (document.getElementById('icons'))
    host.classList.add('tinted')
    const sheet = new CSSStyleSheet()
    sheet.replaceSync('.tinted strata-icon { color: rgb(200, 0, 0); }')
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
    return [...host.querySelectorAll('strata-icon')].map(icon => {
      const svg = /** @type {SVGSVGElement} */ (icon.shadowRoot?.querySelector('svg'))
      const shapes = /** @type {SVGGraphicsElement[]} */ ([
        ...svg.querySelectorAll('path, circle, polyline'),
      ])
      const stroked = shapes.filter(s => getComputedStyle(s).stroke !== 'none')
      const dots = shapes.filter(s => getComputedStyle(s).stroke === 'none')
      const box = icon.getBoundingClientRect()
      // The drawing's scale on screen: 1 at 16 px, 1.25 at 20 px.
      const scale = box.width / 16
      const drawnWidth = (/** @type {Element} */ s) => {
        const style = getComputedStyle(s)
        return (
          parseFloat(style.strokeWidth) * (style.vectorEffect === 'non-scaling-stroke' ? 1 : scale)
        )
      }
      const boxes = shapes.map(s => s.getBBox())
      const edge = (/** @type {(b: DOMRect) => number} */ f) => boxes.map(f)
      return {
        name: icon.getAttribute('name'),
        size: [box.width, box.height],
        shapes: shapes.length,
        strokes: [...new Set(stroked.map(s => getComputedStyle(s).strokeWidth))],
        caps: [
          ...new Set(
            stroked.map(
              s => getComputedStyle(s).strokeLinecap + ' ' + getComputedStyle(s).strokeLinejoin
            )
          ),
        ],
        colours: [...new Set(stroked.map(s => getComputedStyle(s).stroke))],
        drawn: [...new Set(stroked.map(drawnWidth))],
        dotColours: [...new Set(dots.map(s => getComputedStyle(s).fill))],
        // On screen, every painted edge stays 1 px inside the icon's box, at either size.
        padded: shapes.every(s => {
          const b = s.getBBox()
          const half = getComputedStyle(s).stroke === 'none' ? 0 : drawnWidth(s) / 2
          return (
            Math.min(b.x, b.y) * scale - half >= 1 - 0.01 &&
            Math.max(b.x + b.width, b.y + b.height) * scale + half <= box.width - 1 + 0.01
          )
        }),
        viewBox: svg.getAttribute('viewBox'),
        // In the 16-unit grid, 1 px of padding and half the stroke keep shapes in 1.75..14.25.
        inside:
          Math.min(...edge(b => b.x), ...edge(b => b.y)) >= 1.75 - 0.01 &&
          Math.max(...edge(b => b.x + b.width), ...edge(b => b.y + b.height)) <= 14.25 + 0.01,
      }
    })
  })
  expect(drawn.map(d => d.name)).toEqual([...NAMES, ...NAMES])
  drawn.forEach((icon, i) => {
    const px = i < NAMES.length ? 16 : 20
    expect(icon, `${icon.name} at ${px} px`).toEqual({
      name: icon.name,
      size: [px, px],
      shapes: icon.shapes,
      strokes: ['1.5px'],
      caps: ['round round'],
      colours: ['rgb(200, 0, 0)'],
      drawn: [1.5],
      dotColours: icon.dotColours.length ? ['rgb(200, 0, 0)'] : [],
      padded: true,
      viewBox: '0 0 16 16',
      inside: true,
    })
    expect(icon.shapes, `${icon.name} draws something`).toBeGreaterThan(0)
  })
})

test('an icon with a label is an image with that name, and one without is hidden from assistive technology', async ({
  page,
}) => {
  await open(page)
  await page.evaluate(() => {
    const host = /** @type {HTMLElement} */ (document.getElementById('host'))
    const labelled = document.createElement('strata-icon')
    labelled.setAttribute('name', 'warning')
    labelled.setAttribute('label', 'Warning')
    const plain = document.createElement('strata-icon')
    plain.setAttribute('name', 'check')
    plain.id = 'plain'
    const button = document.createElement('button')
    button.type = 'button'
    button.append(plain, 'Save')
    host.replaceChildren(labelled, button)
  })
  await expect(page.getByRole('img', { name: 'Warning' })).toBeVisible()
  await expect(page.getByRole('img')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeVisible()
  await expect(page.locator('#plain')).toHaveAttribute('aria-hidden', 'true')
  // A label taken away hides the icon again.
  await page.locator('strata-icon[label]').evaluate(el => el.removeAttribute('label'))
  await expect(page.getByRole('img')).toHaveCount(0)
})

test('icons draw in the offline app opened from file://, with no request for a sprite file', async ({
  page,
}) => {
  /** @type {string[]} */
  const requests = []
  page.on('request', request => requests.push(request.url()))
  await page.goto(OFFLINE)
  await page.waitForFunction(() => /** @type {any} */ (window).strataApp?.shell)
  const drawn = await page.evaluate(names => {
    const host = document.createElement('div')
    document.body.append(host)
    return names.map(name => {
      const icon = document.createElement('strata-icon')
      icon.setAttribute('name', name)
      host.append(icon)
      const svg = icon.shadowRoot?.querySelector('svg')
      const shape = /** @type {SVGGraphicsElement|null} */ (
        svg?.querySelector('path, circle') ?? null
      )
      const box = shape?.getBBox()
      return { protocol: location.protocol, drawn: !!box && box.width + box.height > 0 }
    })
  }, NAMES)
  expect(drawn).toEqual(NAMES.map(() => ({ protocol: 'file:', drawn: true })))
  expect(requests.filter(r => /\.svg(\?|#|$)|sprite/i.test(r))).toEqual([])
})

test('the points of "i" and "!" stand a pixel clear of their stems at 16 px', async ({ page }) => {
  await open(page)
  await gallery(page)
  const gaps = await page.evaluate(
    names => {
      const icons = [...document.querySelectorAll('#icons .icon-row:first-child strata-icon')]
      return names.map(name => {
        const icon = /** @type {Element} */ (icons.find(i => i.getAttribute('name') === name))
        const root = /** @type {ShadowRoot} */ (icon.shadowRoot)
        const dot = /** @type {SVGGraphicsElement} */ (root.querySelector('.dot')).getBBox()
        // The stem is the drawn line with no width: a vertical stroke, capped by half its width.
        const stem = /** @type {SVGGraphicsElement[]} */ ([...root.querySelectorAll('path')])
          .map(p => p.getBBox())
          .find(b => b.width === 0 && b.height > 0)
        if (!stem) return { name, gap: -1 }
        const cap = 0.75
        const gap =
          dot.y > stem.y
            ? dot.y - (stem.y + stem.height + cap)
            : stem.y - cap - (dot.y + dot.height)
        return { name, gap: Math.round(gap * 1000) / 1000 }
      })
    },
    ['info', 'warning', 'danger']
  )
  for (const { name, gap } of gaps) expect(gap, name).toBeGreaterThanOrEqual(1)
})

test('a hidden icon takes no room, and a name the sprite lacks, even one every object inherits, draws nothing and stays hidden', async ({
  page,
}) => {
  await open(page)
  const result = await page.evaluate(() => {
    const host = /** @type {HTMLElement} */ (document.getElementById('host'))
    const hidden = document.createElement('strata-icon')
    hidden.setAttribute('name', 'check')
    hidden.hidden = true
    host.replaceChildren(hidden)
    const room = hidden.getBoundingClientRect().width
    const names = ['constructor', 'toString', '__proto__', 'nope']
    const drawn = names.map(name => {
      const icon = document.createElement('strata-icon')
      icon.setAttribute('name', name)
      host.append(icon)
      return [
        icon.shadowRoot?.querySelector('svg')?.childElementCount,
        icon.getAttribute('aria-hidden'),
      ]
    })
    return { room, drawn }
  })
  expect(result).toEqual({ room: 0, drawn: Array(4).fill([0, 'true']) })
})

for (const theme of THEMES)
  test(
    `icons match their visual snapshots at 16 and 20 px in the ${theme.name} theme`,
    { tag: '@visual' },
    async ({ page }) => {
      await open(page, theme)
      await gallery(page)
      await expect(page.locator('#icons')).toHaveScreenshot(`icons-${theme.name}.png`)
    }
  )
