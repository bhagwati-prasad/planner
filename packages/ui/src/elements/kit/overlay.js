// @ts-check
/**
 * What the kit's overlays share (task 0504a, ADR 0029): each is a standalone element that is its
 * own `popover="manual"` surface in the top layer, anchored to an element in its own tree named by
 * `for`, or given as `anchor`, and placed by kit/layer.js through its own stylesheet. Like a
 * label's `for`, the name stays live: an anchor added or replaced later is the one it uses.
 */
import { StrataElement } from '../base.js'

/**
 * Overlays replace StrataElement's base styles: a closed popover must keep the browser's
 * `display: none`, and the browser's popover styles (centred, padded, bordered) give way to the
 * position the layer writes.
 */
export const OVERLAY_CSS = `
:host { position: fixed; inset: auto; left: var(--st-overlay-x, 0); top: var(--st-overlay-y, 0); margin: 0; box-sizing: border-box; max-height: var(--st-overlay-max-height, none); cursor: default; }
*, *::before, *::after { box-sizing: inherit; }
`

/** Ids for overlays without one, unique in the document. */
let made = 0

/**
 * The overlays in each tree, and one observer per tree that tells them when an anchor may have
 * come or gone.
 * @type {WeakMap<Node, { observer: MutationObserver, overlays: Set<KitOverlay> }>}
 */
const trees = new WeakMap()

/**
 * Tells an overlay when elements are added, removed or renamed in its tree, until it leaves.
 * @param {KitOverlay} overlay
 * @returns {() => void} stops telling it
 */
function watch(overlay) {
  const root = overlay.getRootNode()
  let tree = trees.get(root)
  if (!tree) {
    const View = /** @type {Window & typeof globalThis} */ (overlay.ownerDocument.defaultView)
    /** @type {Set<KitOverlay>} */
    const overlays = new Set()
    const observer = new View.MutationObserver(() => {
      for (const o of overlays) o.rewire()
    })
    observer.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['id'],
    })
    trees.set(root, (tree = { observer, overlays }))
  }
  const { observer, overlays } = tree
  overlays.add(overlay)
  return () => {
    overlays.delete(overlay)
    if (overlays.size) return
    observer.disconnect()
    trees.delete(root)
  }
}

/**
 * Tells the overlays anchored to an element, in its tree, that it has rendered, so they wire to
 * the part of it that takes focus. A kit control calls it once, on its first render.
 * @param {Element} element
 * @returns {void}
 * @example anchorReady(this)
 */
export function anchorReady(element) {
  for (const overlay of [...(trees.get(element.getRootNode())?.overlays ?? [])])
    if (overlay.anchor === element) overlay.reanchor()
}

/**
 * The base of the kit's overlays.
 * @example
 * class StrataPopover extends KitOverlay {
 *   static css = POPOVER_CSS
 * }
 */
export class KitOverlay extends StrataElement {
  static standalone = true
  static baseCss = OVERLAY_CSS
  /** @type {string[]} */
  static observedAttributes = ['for']
  static properties = ['anchor']

  /** @type {Element|null} */
  #anchor = null
  /** @type {Element|null} the anchor it last rendered against */
  #seen = null

  /**
   * What the overlay is anchored to: the element given, or else the one in its own tree whose id
   * is its `for`.
   * @returns {Element|null}
   */
  get anchor() {
    if (this.#anchor) return this.#anchor
    const id = this.getAttribute('for')
    const root = /** @type {Document|ShadowRoot} */ (this.getRootNode())
    return (id && root.getElementById?.(id)) || null
  }
  set anchor(element) {
    this.#anchor = element
    if (this.isConnected) this.update()
  }

  /**
   * Renders again when an observed attribute changes, once the overlay is in the page.
   * @param {string} [name] @param {string|null} [old] @param {string|null} [value]
   */
  attributeChangedCallback(name, old, value) {
    if (this.isConnected) this.update()
  }

  /** Wires to its anchor afresh, as when the anchor has just rendered; subclasses that wire extend it. */
  reanchor() {
    this.update()
  }

  /**
   * Renders again when its anchor is no longer the element it rendered against: one added,
   * replaced or renamed in its tree.
   */
  rewire() {
    const anchor = this.anchor
    if (anchor === this.#seen) return
    this.#seen = anchor
    this.update()
  }

  /**
   * Makes the element a manual popover with a role and an id, and keeps its anchor live, once it
   * is in the page; for a subclass's `subscribe()`.
   * @param {string} role @param {string} prefix
   * @example this.surface('tooltip', 'strata-tooltip')
   */
  surface(role, prefix) {
    if (!this.hasAttribute('popover')) this.setAttribute('popover', 'manual')
    if (!this.hasAttribute('role')) this.setAttribute('role', role)
    if (!this.id) this.id = `${prefix}-${++made}`
    this.#seen = this.anchor
    this.cleanup(watch(this))
  }
}
