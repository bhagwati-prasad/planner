// @ts-check
/**
 * <strata-icon> (task 0514, design system §13): an interface icon from the in-house sprite
 * (kit/icons.js), 16 px on a 16 px grid, or 20 px with `size="20"` for the top bar, drawn with a
 * 1.5 px round stroke in the current text colour; the 20 px variant scales the drawing and keeps
 * the stroke at 1.5 px. With a `label` it is an image of that name; without one it is decoration,
 * hidden from assistive technology, beside text that names its control. The shapes are drawn in
 * its own shadow root: an SVG `<use>` cannot reach a symbol in another tree, and a sprite file
 * cannot always be fetched from `file://`.
 *
 *   <strata-icon name="warning" label="Warning"></strata-icon>
 *   <button><strata-icon name="search"></strata-icon> Search</button>
 */
import { StrataElement, define } from '../base.js'
import { ICONS } from './icons.js'

const SVG = 'http://www.w3.org/2000/svg'

const ICON_CSS = `
:host { display: inline-block; flex: none; width: 16px; height: 16px; vertical-align: middle; }
:host([size="20"]) { width: 20px; height: 20px; }
:host([hidden]) { display: none; }
svg { display: block; width: 100%; height: 100%; overflow: visible; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
svg * { vector-effect: non-scaling-stroke; }
.dot { fill: currentColor; stroke: none; }
`

const ICON_TEMPLATE = document.createElement('template')
ICON_TEMPLATE.innerHTML =
  '<svg viewBox="0 0 16 16" part="svg" focusable="false" aria-hidden="true"></svg>'

export class StrataIcon extends StrataElement {
  static standalone = true
  /** Not the shell's base styles: an icon is inline, sized by its own rules. */
  static baseCss = ''
  static css = ICON_CSS
  static template = ICON_TEMPLATE
  static observedAttributes = ['name', 'label', 'size']

  /**
   * Draws again when the name, label or size changes, once the icon is in the page.
   * @param {string} [name] @param {string|null} [old] @param {string|null} [value]
   */
  attributeChangedCallback(name, old, value) {
    if (this.isConnected) this.update()
  }

  update() {
    const svg = /** @type {SVGSVGElement} */ (this.shadowRoot?.querySelector('svg'))
    // The sprite has no prototype, so only its own names draw.
    const shapes = ICONS[this.getAttribute('name') ?? ''] ?? []
    svg.replaceChildren(
      ...shapes.map(({ tag, ...attributes }) => {
        const shape = this.ownerDocument.createElementNS(SVG, tag)
        for (const [key, value] of Object.entries(attributes)) shape.setAttribute(key, value)
        return shape
      })
    )
    const label = this.getAttribute('label')
    if (label) {
      this.setAttribute('role', 'img')
      this.setAttribute('aria-label', label)
      this.removeAttribute('aria-hidden')
    } else {
      this.removeAttribute('role')
      this.removeAttribute('aria-label')
      this.setAttribute('aria-hidden', 'true')
    }
  }
}

define('strata-icon', StrataIcon)
