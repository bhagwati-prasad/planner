// @ts-check
/**
 * The kit's overlay layer (task 0504a, ADR 0029). Every overlay stays in the tree where its owner
 * put it and renders in the browser's top layer, shown with `showPopover()`; this keeps one stack
 * of the open ones in each document. Escape closes the topmost; a pointer-down closes those above
 * the innermost one it falls in, an overlay's anchor counting as inside it; and focus goes back
 * where the overlay says when it was inside. `follow` keeps an overlay placed against its anchor
 * while the page scrolls or resizes.
 */
import { place } from './place.js'

/**
 * @typedef {'escape'|'outside'|'parent'|'modal'} Dismissal  why the layer closes an overlay:
 *   Escape, a pointer-down outside it, the overlay it was opened in closing, or a modal dialog
 *   opening (ADR 0030)
 * @typedef {object} Overlay
 * @property {HTMLElement} surface  the element with `popover="manual"`, or the `<dialog>` of a
 *   modal overlay
 * @property {boolean} [modal]  shown with `showModal()`, closing the non-modal overlays open
 *   when it opens
 * @property {() => Element|null} anchor  what it is opened from, which counts as inside it
 * @property {(why: Dismissal) => void} dismiss  closes it, through `close`, when the layer asks
 * @property {() => HTMLElement|null} [returnTo]  where focus goes when Escape or a pointer-down
 *   closes it while focus is inside it; without one, focus stays where it is
 */

/** @type {WeakMap<Document, Overlay[]>} */
const stacks = new WeakMap()
/**
 * The document each open overlay opened in, which it stays in even if its element moves to another
 * document, so closing it there still leaves the first.
 * @type {WeakMap<Overlay, Document>}
 */
const opened = new WeakMap()

/** @param {Overlay} overlay */
const docOf = overlay => opened.get(overlay) ?? overlay.surface.ownerDocument
/** @type {WeakMap<Document, AbortController>} */
const listening = new WeakMap()

/** @param {Document} doc */
const stackOf = doc => stacks.get(doc) ?? []

/**
 * Whether `node` is `container` or inside it in the flat tree: through slots and shadow roots.
 * @param {Node|null} node @param {Node} container
 * @returns {boolean}
 * @example within(event.composedPath()[0], popover) // focus moved inside the popover
 */
export function within(node, container) {
  for (let n = node; n;) {
    if (n === container) return true
    const at = /** @type {any} */ (n)
    n = at.assignedSlot ?? at.parentNode ?? at.host ?? null
  }
  return false
}

/**
 * The element that has focus, inside shadow roots too, or null when nothing does.
 * @param {Document} doc
 * @returns {Element|null}
 * @example const back = deepActive(document) // the field focused inside a kit control
 */
export function deepActive(doc) {
  let el = doc.activeElement
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement
  return el === doc.body ? null : el
}

/**
 * Whether an overlay is open.
 * @param {Overlay} overlay
 * @returns {boolean}
 * @example if (isOpen(this.#overlay)) close(this.#overlay)
 */
export const isOpen = overlay => stackOf(docOf(overlay)).includes(overlay)

/**
 * Shows an overlay in the top layer, above every overlay already open, and makes Escape and
 * pointer-downs close it. A modal one first dismisses every non-modal overlay open, topmost first.
 * @param {Overlay} overlay
 * @returns {Overlay[]} the overlays a modal one dismissed, so it can give focus where they would
 * @example
 * open({ surface: this, anchor: () => this.anchor, dismiss: () => this.hide(), returnTo: () => this.anchor })
 */
export function open(overlay) {
  const doc = overlay.surface.ownerDocument
  // Overlays holding the modal, such as a popover it sits in, stay: it would vanish with them.
  const dismissed = overlay.modal
    ? stackOf(doc)
        .filter(o => !o.modal && !within(overlay.anchor(), o.surface))
        .reverse()
    : []
  for (const o of dismissed) if (isOpen(o)) o.dismiss('modal')
  const stack = stackOf(doc).filter(o => o !== overlay)
  const surface = /** @type {HTMLDialogElement} */ (overlay.surface)
  if (overlay.modal) {
    if (!surface.open) surface.showModal()
  } else if (!surface.matches(':popover-open')) surface.showPopover()
  stacks.set(doc, [...stack, overlay])
  opened.set(overlay, doc)
  listen(doc)
  return dismissed
}

/**
 * Hides an overlay, and first the overlays opened inside it, asking each to dismiss itself.
 * @param {Overlay} overlay
 * @returns {void}
 * @example close(this.#overlay) // from the overlay's own hide()
 */
export function close(overlay) {
  const doc = docOf(overlay)
  const stack = stackOf(doc)
  const at = stack.indexOf(overlay)
  if (at < 0) return
  for (const inner of stack.slice(at + 1).reverse())
    if (isOpen(inner) && within(inner.anchor(), overlay.surface)) inner.dismiss('parent')
  const surface = /** @type {HTMLDialogElement} */ (overlay.surface)
  if (overlay.modal) {
    if (surface.open) surface.close()
  } else if (surface.matches(':popover-open')) surface.hidePopover()
  const left = stackOf(doc).filter(o => o !== overlay)
  stacks.set(doc, left)
  opened.delete(overlay)
  if (!left.length) {
    listening.get(doc)?.abort()
    listening.delete(doc)
  }
}

/** Whether an event's path falls in an overlay or its anchor. @param {EventTarget[]} path @param {Overlay} overlay */
const holds = (path, overlay) => {
  const anchor = overlay.anchor()
  return path.includes(overlay.surface) || (!!anchor && path.includes(anchor))
}

/**
 * Listens for Escape and pointer-downs while any overlay is open in the document.
 * @param {Document} doc
 */
function listen(doc) {
  if (listening.has(doc)) return
  const abort = new AbortController()
  listening.set(doc, abort)
  const options = { capture: true, signal: abort.signal }
  doc.addEventListener('keydown', event => escape(doc, event), options)
  doc.addEventListener('pointerdown', event => outside(doc, event), options)
}

/**
 * Escape closes the topmost overlay and goes no further, so the app's shortcuts and the browser's
 * close requests never see it. A key that confirms text being composed is left to the composition.
 * @param {Document} doc @param {KeyboardEvent} event
 */
function escape(doc, event) {
  if (event.key !== 'Escape' || event.isComposing || event.keyCode === 229) return
  const top = stackOf(doc).at(-1)
  if (!top) return
  event.preventDefault()
  event.stopPropagation()
  const focus = deepActive(doc)
  const inside = !focus || within(focus, top.surface)
  top.dismiss('escape')
  // An overlay may decline, as a dialog asking about unsaved work does: then focus stays.
  if (inside && !isOpen(top)) top.returnTo?.()?.focus()
}

/**
 * The overlays a press keeps open: each one it falls in, and each one those were opened inside.
 * Stack order is not nesting: a tooltip shown over a popover for an anchor outside it does not
 * keep the popover open.
 * @param {Overlay[]} stack @param {EventTarget[]} path
 * @returns {Set<Overlay>}
 */
function kept(stack, path) {
  /** @type {Set<Overlay>} */
  const keep = new Set()
  /** @param {Overlay} overlay */
  const nest = overlay => {
    if (keep.has(overlay)) return
    keep.add(overlay)
    for (const outer of stack)
      if (outer !== overlay && within(overlay.anchor(), outer.surface)) nest(outer)
  }
  for (const overlay of stack) if (holds(path, overlay)) nest(overlay)
  return keep
}

/**
 * A pointer-down closes the open overlays it is outside of, above the topmost modal. When focus was
 * in one of them, it goes back where the lowest says, unless the press puts it somewhere else.
 * @param {Document} doc @param {PointerEvent} event
 */
function outside(doc, event) {
  const stack = stackOf(doc)
  const keep = kept(stack, event.composedPath())
  // A press never closes a modal, or anything beneath the topmost one.
  let floor = stack.length - 1
  while (floor >= 0 && !stack[floor].modal) floor--
  const closing = stack.filter((o, i) => i > floor && !keep.has(o))
  if (!closing.length) return
  const focus = deepActive(doc)
  const back = closing.find(o => !focus || within(focus, o.surface))?.returnTo?.() ?? null
  for (const overlay of [...closing].reverse()) if (isOpen(overlay)) overlay.dismiss('outside')
  if (!back) return
  back.focus({ preventScroll: true })
  // Pressing something that cannot take focus moves focus to the page; it comes back once this
  // press ends, however it ends.
  const ended = new AbortController()
  const settle = () => {
    ended.abort()
    const now = deepActive(doc)
    if (!now || closing.some(o => within(now, o.surface))) back.focus({ preventScroll: true })
  }
  const options = { capture: true, signal: ended.signal }
  doc.addEventListener('pointerup', settle, options)
  doc.addEventListener('pointercancel', settle, options)
}

/**
 * The roots an anchor's scroll containers can be in: each shadow root on its way up the flat tree,
 * and the document. Scroll events do not leave a shadow root, so each is listened to.
 * @param {Node} node
 * @returns {Set<Document|ShadowRoot>}
 */
function rootsOf(node) {
  /** @type {Set<Document|ShadowRoot>} */
  const roots = new Set()
  for (let n = /** @type {any} */ (node); n;) {
    if (n.nodeType === n.DOCUMENT_NODE) {
      roots.add(n)
      break
    }
    if (n.nodeType === n.DOCUMENT_FRAGMENT_NODE && n.host) {
      roots.add(n)
      n = n.host
    } else n = n.assignedSlot ?? n.parentNode
  }
  return roots
}

/**
 * Places an open overlay against its anchor and keeps it there as the viewport resizes, the anchor
 * or the overlay changes size, or anything holding the anchor scrolls; the overlay's own scrolling
 * moves nothing, and placing it again keeps its scroll. Positions go in the overlay's own
 * stylesheet as `--st-overlay-x`, `--st-overlay-y`, `--st-overlay-max-width` and
 * `--st-overlay-max-height`, which OVERLAY_CSS reads, with the anchor's width as
 * `--st-overlay-anchor-width` for a list as wide as its field (ADR 0031).
 * @param {HTMLElement} surface @param {Element} anchor
 * @param {{ side?: import('./place.js').Side, align?: import('./place.js').Align, gap?: number, margin?: number }} options
 * @param {CSSStyleSheet} sheet  the overlay's own stylesheet
 * @param {() => void} lost  called when the anchor leaves the page or stops rendering
 * @returns {() => void} stops following
 * @example
 * open(overlay)
 * const unfollow = follow(this, trigger, { side: 'bottom', align: 'start', gap: 4 }, this.sheet, () => this.hide())
 */
export function follow(surface, anchor, options, sheet, lost) {
  const doc = surface.ownerDocument
  const view = /** @type {Window & typeof globalThis} */ (doc.defaultView)
  const margin = options.margin ?? 8
  const abort = new AbortController()
  /**
   * @param {number} x @param {number} y @param {string} width @param {string} height
   * @param {number} anchorWidth
   */
  const write = (x, y, width, height, anchorWidth) =>
    sheet.replaceSync(
      `:host { --st-overlay-x: ${x}px; --st-overlay-y: ${y}px; --st-overlay-max-width: ${width}; --st-overlay-max-height: ${height}; --st-overlay-anchor-width: ${anchorWidth}px; }`
    )
  const update = () => {
    if (abort.signal.aborted) return
    if (!anchor.isConnected || !anchor.getClientRects().length) return lost()
    const viewport = {
      width: doc.documentElement.clientWidth,
      height: doc.documentElement.clientHeight,
    }
    const { scrollTop, scrollLeft } = surface
    const box = anchor.getBoundingClientRect()
    // Measured at its own size first, then placed with the room it has.
    write(0, 0, `${viewport.width - 2 * margin}px`, 'none', box.width)
    const { width, height } = surface.getBoundingClientRect()
    const at = place({ ...options, anchor: box, size: { width, height }, viewport })
    write(at.x, at.y, `${at.maxWidth}px`, `${at.maxHeight}px`, box.width)
    surface.scrollTop = scrollTop
    surface.scrollLeft = scrollLeft
  }
  update()
  const listen = { capture: true, passive: true, signal: abort.signal }
  view.addEventListener('resize', update, listen)
  /** @param {Event} event */
  const scrolled = event => {
    if (!within(/** @type {Node} */ (event.target), surface)) update()
  }
  for (const root of rootsOf(anchor)) root.addEventListener('scroll', scrolled, listen)
  // Placing again can resize the overlay, which would report a loop if done in the same delivery;
  // it waits a frame instead.
  let frame = 0
  const observer = new view.ResizeObserver(() => {
    view.cancelAnimationFrame(frame)
    frame = view.requestAnimationFrame(update)
  })
  observer.observe(anchor)
  observer.observe(surface)
  return () => {
    abort.abort()
    observer.disconnect()
    view.cancelAnimationFrame(frame)
  }
}
