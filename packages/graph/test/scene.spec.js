// @ts-check
// The scene of strata-graph (task 0201): layers in eng §12 order, idempotent setData, zoomTo
// with and without motion, and the dot grid of design system §6.
import { test, expect } from '../../../tools/testing/playwright.js'
import { TRACK_RESOURCES } from '../../../tools/testing/resources.js'

const HARNESS = '/packages/graph/test/browser/harness.html'

/** @param {import('@playwright/test').Page} page */
async function open(page) {
  await page.goto(HARNESS)
  await page.waitForFunction(() => /** @type {any} */ (window).harnessReady === true)
  await page.evaluate(() => /** @type {any} */ (window).makeGraph())
}

/**
 * The minor and major grid dots at a zoom level: their opacity, and what draws them.
 * @param {import('@playwright/test').Page} page
 * @param {number} k
 */
const gridAt = (page, k) =>
  page.evaluate(scale => {
    const w = /** @type {any} */ (window)
    w.g.setTransform({ x: 0, y: 0, k: scale })
    const layer = document.querySelector('#host .sg-viewport > [data-layer="grid"]')
    /** @param {string} which */
    const dots = which => {
      const el = layer?.querySelector(`.sg-grid-${which}`)
      const style = el ? getComputedStyle(el) : null
      const pattern = el && document.querySelector(el.getAttribute('fill')?.slice(4, -1) ?? '')
      return {
        opacity: style?.visibility === 'hidden' ? 0 : Number(style?.opacity ?? 0),
        shape: pattern?.firstElementChild?.tagName ?? null,
      }
    }
    return { minor: dots('minor'), major: dots('major') }
  }, k)

test.describe('strata-graph scene', () => {
  test('layer groups exist in the order given in eng §12', async ({ page }) => {
    await open(page)
    const layers = await page.evaluate(() =>
      [...document.querySelectorAll('#host .sg-viewport > g')].map(g =>
        g.getAttribute('data-layer')
      )
    )
    expect(layers).toEqual([
      'grid',
      'frames',
      'edges',
      'nodes',
      'overlays',
      'annotations',
      'comment-pins',
      'handles',
    ])
  })

  test('calling setData twice with the same data causes no DOM mutations', async ({ page }) => {
    await open(page)
    const mutations = await page.evaluate(async () => {
      const w = /** @type {any} */ (window)
      w.g.select(['svc'])
      w.g.setData(w.sample())
      const records = []
      const observer = new MutationObserver(list => records.push(...list))
      observer.observe(document.getElementById('host'), {
        subtree: true,
        childList: true,
        attributes: true,
        characterData: true,
      })
      w.g.setData(w.sample())
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      records.push(...observer.takeRecords())
      observer.disconnect()
      return records.map(r =>
        [r.type, /** @type {Element} */ (r.target).getAttribute?.('class'), r.attributeName]
          .filter(Boolean)
          .join(' ')
      )
    })
    expect(mutations).toEqual([])
  })

  test('zoomTo(ids) frames those ids and skips animation under reduced motion', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await open(page)
    const framed = await page.evaluate(() => {
      const w = /** @type {any} */ (window)
      w.g.setTransform({ x: 0, y: 0, k: 0.5 })
      w.g.zoomTo(['db'], { animate: true })
      // Read synchronously: without an animation the view is already where it ends up. The
      // shape is the node's frame; the node's group also holds its ports, which stick out.
      const host = /** @type {Element} */ (document.getElementById('host')).getBoundingClientRect()
      const node = /** @type {Element} */ (
        document.querySelector('#host .sg-node[data-id="db"] .sg-shape')
      ).getBoundingClientRect()
      return {
        k: w.g.transform.k,
        dx: node.x + node.width / 2 - (host.x + host.width / 2),
        dy: node.y + node.height / 2 - (host.y + host.height / 2),
        inside:
          node.left >= host.left &&
          node.right <= host.right &&
          node.top >= host.top &&
          node.bottom <= host.bottom,
      }
    })
    expect(framed.k).toBeGreaterThan(1)
    expect(Math.abs(framed.dx)).toBeLessThan(2)
    expect(Math.abs(framed.dy)).toBeLessThan(2)
    expect(framed.inside).toBe(true)
  })

  test('an animated zoomTo(ids) ends framing those ids', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.clock.install()
    await open(page)
    const start = await page.evaluate(() => {
      const w = /** @type {any} */ (window)
      w.g.setTransform({ x: 0, y: 0, k: 0.5 })
      w.g.zoomTo(['db'], { animate: true })
      return w.g.transform.k
    })
    await page.clock.runFor(500)
    const framed = await page.evaluate(() => {
      const w = /** @type {any} */ (window)
      const host = /** @type {Element} */ (document.getElementById('host')).getBoundingClientRect()
      const node = /** @type {Element} */ (
        document.querySelector('#host .sg-node[data-id="db"] .sg-shape')
      ).getBoundingClientRect()
      return {
        k: w.g.transform.k,
        dx: node.x + node.width / 2 - (host.x + host.width / 2),
        dy: node.y + node.height / 2 - (host.y + host.height / 2),
      }
    })
    expect(start, 'it moves over time, not at once').toBe(0.5)
    expect(framed.k).toBeGreaterThan(1)
    expect(Math.abs(framed.dx)).toBeLessThan(2)
    expect(Math.abs(framed.dy)).toBeLessThan(2)
  })

  test('destroy() stops a zoom it is animating, so nothing of it outlives the graph', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.addInitScript(TRACK_RESOURCES)
    /** @type {string[]} */
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    await open(page)
    const held = await page.evaluate(async () => {
      const w = /** @type {any} */ (window)
      const host = document.getElementById('host')
      const pending = () => {
        const { frames, timers } = w.trackedResources(host)
        return frames + timers
      }
      w.g.zoomTo(['db'], { animate: true })
      const zooming = pending()
      w.g.destroy()
      const destroyed = pending()
      // Frames that would have run the zoom on, had it gone on, run now.
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      return { zooming, destroyed }
    })
    expect(held.zooming, 'the zoom is animating').toBeGreaterThan(0)
    expect(held.destroyed, 'destroyed, the graph holds no frame or timer').toBe(0)
    expect(errors).toEqual([])
  })

  test('restingTransform is where an animated zoom ends, and the transform when none runs', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.clock.install()
    await open(page)
    const started = await page.evaluate(() => {
      const w = /** @type {any} */ (window)
      w.g.setTransform({ x: 0, y: 0, k: 0.5 })
      const still = w.g.restingTransform
      w.g.zoomTo(['db'], { animate: true })
      return { still, now: w.g.transform, resting: w.g.restingTransform }
    })
    await page.clock.runFor(500)
    const ended = await page.evaluate(() => {
      const w = /** @type {any} */ (window)
      return { now: w.g.transform, resting: w.g.restingTransform }
    })
    expect(started.still).toEqual({ x: 0, y: 0, k: 0.5 })
    expect(started.now).toEqual({ x: 0, y: 0, k: 0.5 })
    expect(started.resting).toEqual(ended.now)
    expect(ended.resting).toEqual(ended.now)
  })

  test('a setTransform() while a zoom is animating stops it', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.clock.install()
    await open(page)
    await page.evaluate(() => {
      const w = /** @type {any} */ (window)
      w.g.setTransform({ x: 0, y: 0, k: 0.5 })
      w.g.zoomTo(['db'], { animate: true })
    })
    await page.clock.runFor(50)
    await page.evaluate(() => /** @type {any} */ (window).g.setTransform({ x: 5, y: 6, k: 0.7 }))
    await page.clock.runFor(500)
    const transform = await page.evaluate(() => /** @type {any} */ (window).g.transform)
    expect(transform).toEqual({ x: 5, y: 6, k: 0.7 })
  })

  test('a wheel the user turns stops an animated zoom where it is, as a pinch does', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.clock.install()
    await open(page)
    const box = /** @type {{ x: number, y: number, width: number, height: number }} */ (
      await page.locator('#host').boundingBox()
    )
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    for (const pinch of [false, true]) {
      const target = await page.evaluate(() => {
        const w = /** @type {any} */ (window)
        w.g.setTransform({ x: 0, y: 0, k: 0.5 })
        w.g.zoomTo(['db'], { animate: true })
        return w.g.restingTransform
      })
      await page.clock.runFor(100)
      // A plain wheel scrolls the view; with Ctrl, as a trackpad pinch sends it, it zooms.
      if (pinch) await page.keyboard.down('Control')
      await page.mouse.wheel(0, pinch ? -100 : 300)
      if (pinch) await page.keyboard.up('Control')
      const moved = await page.evaluate(() => /** @type {any} */ (window).g.transform)
      await page.clock.runFor(600)
      const after = await page.evaluate(() => /** @type {any} */ (window).g.transform)
      expect(after, pinch ? 'after a pinch' : 'after a wheel').toEqual(moved)
      expect(after, 'the zoom did not reach its end').not.toEqual(target)
    }
  })

  test('a transform listener that destroys the graph stops the zoom with it', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.addInitScript(TRACK_RESOURCES)
    /** @type {string[]} */
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    await open(page)
    const result = await page.evaluate(async () => {
      const w = /** @type {any} */ (window)
      let calls = 0
      w.g.on('transform', () => {
        calls++
        w.g.destroy()
      })
      w.g.zoomTo(['db'], { animate: true })
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      const { frames, timers } = w.trackedResources(document.getElementById('host'))
      return { calls, pending: frames + timers }
    })
    expect(result).toEqual({ calls: 1, pending: 0 })
    expect(errors).toEqual([])
  })

  test('destroy() ends a token on its way, so its frames go and its promise settles', async ({
    page,
  }) => {
    await page.addInitScript(TRACK_RESOURCES)
    /** @type {string[]} */
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    await open(page)
    const result = await page.evaluate(async () => {
      const w = /** @type {any} */ (window)
      const host = document.getElementById('host')
      const edge = /** @type {HTMLElement} */ (document.querySelector('#host g.sg-edge')).dataset.id
      let state = 'travelling'
      void w.g.animateToken(edge, { durationMs: 5000 }).then(() => (state = 'arrived'))
      await new Promise(resolve => requestAnimationFrame(resolve))
      const travelling = w.trackedResources(host).frames
      w.g.destroy()
      const destroyed = w.trackedResources(host).frames
      for (let i = 0; i < 10; i++) await null
      const again = await w.g.animateToken(edge).then(
        () => 'settled',
        () => 'refused'
      )
      return { travelling, destroyed, state, again, after: w.trackedResources(host).frames }
    })
    expect(result).toEqual({
      travelling: 1,
      destroyed: 0,
      state: 'arrived',
      again: 'settled',
      after: 0,
    })
    expect(errors).toEqual([])
  })

  test('minor grid dots fade out below 50% zoom', async ({ page }) => {
    await open(page)
    const full = await gridAt(page, 1)
    expect(full.minor.shape).toBe('circle')
    expect(full.major.shape).toBe('circle')
    expect(full.minor.opacity).toBe(1)
    expect((await gridAt(page, 0.5)).minor.opacity).toBe(1)
    const fading = (await gridAt(page, 0.4)).minor.opacity
    expect(fading).toBeGreaterThan(0)
    expect(fading).toBeLessThan(1)
    const far = await gridAt(page, 0.2)
    expect(far.minor.opacity).toBe(0)
    expect(far.major.opacity).toBe(1)
  })
})
