// @ts-check
/**
 * The elements Tab reaches inside a part of the page, in order, through shadow roots and slots
 * (task 0504b, ADR 0030): what a modal dialog wraps Tab between, and what tells a tab panel
 * whether it needs a stop of its own.
 */

/**
 * The children of a node in the flat tree: a slot's assigned elements (or its fallback), a host's
 * shadow root, or else its own children.
 * @param {Element|ShadowRoot} node
 * @returns {Element[]}
 */
function childrenOf(node) {
  if (node instanceof Element && node.localName === 'slot') {
    const assigned = /** @type {HTMLSlotElement} */ (node).assignedElements({ flatten: true })
    return assigned.length ? assigned : [...node.children]
  }
  const root = node instanceof Element ? node.shadowRoot : null
  return [...(root ?? node).children]
}

/** Links and image-map areas take focus only with an href. @param {Element} el */
const linkless = el => (el.localName === 'a' || el.localName === 'area') && !el.hasAttribute('href')

/**
 * Whether Tab stops on an element: it is in the tab order, enabled, shown (`visibility`
 * included), and not a host that passes its focus to a part inside it.
 * @param {Element} el
 */
function stops(el) {
  const h = /** @type {HTMLElement} */ (el)
  return (
    typeof h.tabIndex === 'number' &&
    h.tabIndex >= 0 &&
    !linkless(el) &&
    !el.matches(':disabled') &&
    !el.shadowRoot?.delegatesFocus &&
    el.checkVisibility({ visibilityProperty: true })
  )
}

/**
 * Whether an element draws no box of its own but its children do: a slot, or anything with
 * `display: contents`. It is never a stop, and its children are walked.
 * @param {Element} el
 */
const boxless = el =>
  el.localName === 'slot' ||
  /** @type {Window} */ (el.ownerDocument.defaultView).getComputedStyle(el).display === 'contents'

/**
 * The elements Tab stops on inside `root`, in order, skipping what is inert, not rendered or not
 * focusable. A scroll container is a stop only with a `tabindex`, as axe asks: engines differ on
 * whether one without is.
 * @param {Element|ShadowRoot} root
 * @returns {HTMLElement[]}
 * @example const [first] = tabbables(dialog)
 */
export function tabbables(root) {
  /** @type {HTMLElement[]} */
  const found = []
  /** @param {Element|ShadowRoot} node */
  const visit = node => {
    for (const el of childrenOf(node)) {
      const h = /** @type {HTMLElement} */ (el)
      if (h.inert) continue
      if (boxless(el)) {
        visit(el)
        continue
      }
      if (!el.checkVisibility()) continue
      if (stops(el)) found.push(h)
      visit(el)
    }
  }
  visit(root)
  return found
}
