// @ts-check
// Accessibility checks with axe-core (eng §16, eng §18: no serious violations; ADR 0027). axe is
// added to the page as an init script, before the page loads, so it runs under the page's own
// strict CSP without a script tag (eng §16). It walks open shadow roots, which every shell element
// has (eng §11).
//
//   await page.addInitScript({ path: AXE_SCRIPT })
//   expect(await seriousViolations(page, '#host')).toEqual([])
import { fileURLToPath } from 'node:url'

/** axe-core's browser build, for `page.addInitScript({ path })`. */
export const AXE_SCRIPT = fileURLToPath(
  new URL('../../node_modules/axe-core/axe.min.js', import.meta.url)
)

/** The WCAG rules eng §18 holds the UI to: 2.0, 2.1 and 2.2, levels A and AA. */
export const WCAG_TAGS = Object.freeze(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])

/**
 * The serious and critical axe violations under an element, each as its rule id and the elements
 * it found, so a failing test names what to fix.
 * @param {import('@playwright/test').Page} page
 * @param {string} [selector]  the element to check, the harness's host by default
 * @returns {Promise<string[]>}
 * @example expect(await seriousViolations(page)).toEqual([])
 */
export async function seriousViolations(page, selector = '#host') {
  return page.evaluate(
    async ({ selector, tags }) => {
      const axe = /** @type {any} */ (window).axe
      if (!axe) throw new Error('axe is not in the page: add AXE_SCRIPT as an init script')
      const result = await axe.run(document.querySelector(selector), {
        runOnly: { type: 'tag', values: tags },
        resultTypes: ['violations'],
      })
      return result.violations
        .filter((/** @type {any} */ v) => v.impact === 'serious' || v.impact === 'critical')
        .map(
          (/** @type {any} */ v) =>
            `${v.id}: ${v.nodes.map((/** @type {any} */ n) => n.target.join(' ')).join(', ')}`
        )
    },
    { selector, tags: [...WCAG_TAGS] }
  )
}
