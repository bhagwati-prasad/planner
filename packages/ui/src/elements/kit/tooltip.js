// @ts-check
/**
 * <strata-tooltip> (task 0504a, design system §7, ADR 0029): a short description of its anchor,
 * named by `for` in the same tree or given as `anchor`, with the shortcut after it. It shows above
 * its anchor in inverted colours, 500 ms after a mouse or pen rests on the anchor, at once on
 * keyboard focus, and at once when moving from a shown tooltip's anchor or within 300 ms of one
 * hiding. It stays while the anchor or the tooltip is hovered or the anchor focused, hides 100 ms
 * after, at once on blur, and on Escape, which takes the key without moving focus (WCAG 1.4.13).
 * Touch shows nothing but a disabled control's reason, on a tap. One tooltip shows at a time.
 *
 * It is always its anchor's accessible description, shown or not, on the part that takes focus: by
 * `aria-describedby` when they share a tree, and otherwise, hidden from assistive technology
 * itself, by `aria-description`. On a kit control that is disabled, its text gives way to the
 * control's reason and its shortcut stays (ADR 0029). With `type="label"` it is the visible label of
 * an icon-only control, whose name it already is: it describes nothing and is hidden from assistive
 * technology, and the control gives its own description (ADR 0031).
 *
 *   <button id="save">Save</button>
 *   <strata-tooltip for="save" shortcut="Ctrl+S">Save to file</strata-tooltip>
 */
import { define } from '../base.js'
import { displayShortcut } from '../actions.js'
import { KitOverlay } from './overlay.js'
import { open, close, isOpen, follow } from './layer.js'

/** How long a pointer rests on an anchor before its tooltip shows. */
export const SHOW_DELAY = 500
/** How long a tooltip stays once nothing holds it, so a pointer can cross to it. */
export const HIDE_DELAY = 100
/** How long after a tooltip hides another shows at once. */
export const WARM_TIME = 300

const TOOLTIP_CSS = `
:host { padding: var(--st-space-2) var(--st-space-4); border: 0; outline: var(--st-stroke-hairline) solid transparent; border-radius: var(--st-radius-sm); background: var(--st-color-bg-inverse); color: var(--st-color-text-inverse); font: var(--st-type-small); text-align: start; white-space: normal; box-shadow: var(--st-elevation-1); max-width: min(280px, var(--st-overlay-max-width, 280px)); overflow: visible; opacity: 1; transition: opacity var(--st-duration-fast) var(--st-ease-standard); }
:host(:popover-open) { display: flex; align-items: baseline; gap: var(--st-space-4); }
.text, .reason, kbd { display: inline-block; }
.text[hidden], .reason:empty { display: none; }
kbd { flex: none; font: inherit; color: var(--st-color-text-inverse-secondary); white-space: nowrap; }
kbd:empty { display: none; }
@starting-style { :host(:popover-open) { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { :host { transition: none; } }
`

const TOOLTIP_TEMPLATE = document.createElement('template')
TOOLTIP_TEMPLATE.innerHTML =
  '<span class="text"><slot></slot></span><span class="reason"></span><kbd part="shortcut"></kbd>'

/**
 * Each document's shown tooltip, and until when another shows at once, on its clock.
 * @type {WeakMap<Document, { shown: StrataTooltip|null, warmUntil: number }>}
 */
const tooltips = new WeakMap()

/** @param {Document} doc */
function stateOf(doc) {
  let state = tooltips.get(doc)
  if (!state) tooltips.set(doc, (state = { shown: null, warmUntil: -Infinity }))
  return state
}

/** @param {Document} doc */
const now = doc => /** @type {Window} */ (doc.defaultView).performance.now()

/** @type {WeakMap<Element, StrataTooltip>} the tooltip a page gave each anchor */
const given = new WeakMap()

/**
 * The tooltip a page wrote for an element, if any: a kit control gives it its disabled reason
 * rather than adding a tooltip of its own.
 * @param {Element} element
 * @returns {StrataTooltip|undefined}
 * @example tooltipFor(this)?.reason ?? ''
 */
export const tooltipFor = element => given.get(element)

/**
 * The part of an anchor that takes focus and carries its role: a kit control's focusable part, or
 * the anchor itself.
 * @param {Element} anchor
 * @returns {Element}
 */
const focusPart = anchor => /** @type {any} */ (anchor).focusPart ?? anchor

/**
 * Whether a tooltip was given to a kit control by the page, outside the control's own tree: the
 * control then renders its disabled reason in it.
 * @param {StrataTooltip} tooltip @param {Element|null} anchor
 * @returns {anchor is Element}
 */
const givenToControl = (tooltip, anchor) =>
  !!anchor && 'showDisabled' in anchor && anchor.shadowRoot !== tooltip.getRootNode()

/** Whether an element is disabled, natively or as the kit marks it. @param {Element} el */
const disabled = el => el.getAttribute('aria-disabled') === 'true' || el.matches(':disabled')

export class StrataTooltip extends KitOverlay {
  static css = TOOLTIP_CSS
  static template = TOOLTIP_TEMPLATE
  static observedAttributes = ['for', 'shortcut', 'type']

  /** @type {import('./layer.js').Overlay} */
  #overlay = { surface: this, anchor: () => this.anchor, dismiss: why => this.#dismiss(why) }
  /** @type {Element|null} the anchor it listens to */
  #wired = null
  /** @type {Element|null} the part it describes */
  #described = null
  /** A disabled kit control's reason, shown in place of its text. */
  #reason = ''
  /** @type {AbortController|null} */
  #wiring = null
  /** @type {(() => void)|null} */
  #unfollow = null
  /** @type {ReturnType<typeof setTimeout>|undefined} */
  #timer
  #overAnchor = false
  #overTip = false
  #focused = false
  /** The anchor has focus, from the keyboard or a press: an Escape's dismissal lasts while it does. */
  #hasFocus = false
  /** Escape hid it: it stays hidden until hover and focus have both ended. */
  #dismissed = false
  /** A press on the anchor hid it: it stays hidden until the pointer leaves. */
  #pressed = false
  /** A touch pressed an enabled anchor: the focus that follows shows nothing. */
  #touched = false

  reanchor() {
    this.#wire(null)
    this.update()
  }

  /** Whether the tooltip is shown. */
  get shown() {
    return isOpen(this.#overlay)
  }

  /**
   * Hides the tooltip as Escape does: it stays hidden until hover and focus on its anchor end, as
   * when a control opens a list over it (ADR 0031).
   * @example tooltipFor(this)?.dismiss()
   */
  dismiss() {
    this.#dismiss('escape')
  }

  /** The reason its anchor, a disabled kit control, gives; set by the control. */
  get reason() {
    return this.#reason
  }
  set reason(value) {
    this.#reason = value
    if (this.isConnected) this.update()
  }

  subscribe() {
    this.surface('tooltip', 'strata-tooltip')
    this.listen(this, 'pointerenter', (/** @type {PointerEvent} */ event) => {
      if (event.pointerType === 'touch') return
      this.#overTip = true
      this.#settle()
    })
    this.listen(this, 'pointerleave', () => {
      this.#overTip = false
      this.#settle()
    })
    this.cleanup(() => {
      this.#hide()
      this.#wire(null)
    })
    return []
  }

  update() {
    // Wired first: wiring resets the reason, or the anchor gives it again.
    this.#wire(this.anchor)
    const root = /** @type {ShadowRoot} */ (this.shadowRoot)
    const [text, reason, kbd] = /** @type {HTMLElement[]} */ ([
      ...root.querySelectorAll('.text, .reason, kbd'),
    ])
    const shortcut = this.getAttribute('shortcut')
    kbd.textContent = shortcut ? displayShortcut(shortcut) : ''
    reason.textContent = this.#reason
    text.hidden = !!this.#reason
    this.#describe()
  }

  /** The tooltip's text, or its anchor's reason, with its shortcut, as its anchor's description. */
  get #text() {
    const shortcut = this.getAttribute('shortcut')
    return [this.#reason || this.textContent?.trim(), shortcut && displayShortcut(shortcut)]
      .filter(Boolean)
      .join(' ')
  }

  /**
   * Listens to the anchor's pointer and focus, hiding from and no longer describing the one
   * before, and lets a kit control on either side know.
   * @param {Element|null} anchor
   */
  #wire(anchor) {
    const before = this.#wired
    if (anchor === before) return
    this.#hide()
    this.#wiring?.abort()
    this.#wiring = null
    this.#undescribe()
    if (before && given.get(before) === this) given.delete(before)
    // Another tooltip given to the same anchor describes it again, as leaving cleared it.
    const other = before && given.get(before)
    if (other && other !== this && other.isConnected) other.update()
    this.#wired = anchor
    this.#reason = ''
    this.#overAnchor = this.#focused = this.#pressed = this.#touched = this.#dismissed = false
    this.#hasFocus = false
    // A kit control left renders its own reason again; one joined gives this tooltip its reason.
    if (givenToControl(this, before) && before.isConnected) /** @type {any} */ (before).update()
    if (!anchor) return
    if (givenToControl(this, anchor)) given.set(anchor, this)
    this.#listenTo(anchor)
    if (givenToControl(this, anchor) && anchor.isConnected) /** @type {any} */ (anchor).update()
  }

  /** Listens to an anchor's pointer and focus until it is rewired. @param {Element} anchor */
  #listenTo(anchor) {
    this.#wiring = new AbortController()
    const options = { signal: this.#wiring.signal }
    /** @param {string} type @param {(event: any) => void} fn */
    const on = (type, fn) => anchor.addEventListener(type, fn, options)
    on('pointerenter', event => this.#enter(event))
    on('pointerleave', event => this.#leave(event))
    on('pointerdown', event => this.#press(event))
    on('focusin', event => this.#focus(event))
    on('focusout', () => this.#blur())
  }

  /**
   * Describes the anchor's focusable part: by id in the same tree, else by text, with the tooltip
   * hidden; a reason is always given by text, since the tooltip's own text is hidden then.
   */
  #describe() {
    const anchor = this.#wired
    if (!anchor) return
    // A label is its anchor's name already, so it describes nothing, unless it shows a disabled
    // control's reason, which is always its description.
    if (this.getAttribute('type') === 'label' && !this.#reason) {
      this.#undescribe()
      this.setAttribute('aria-hidden', 'true')
      return
    }
    const part = focusPart(anchor)
    if (part !== this.#described) this.#undescribe()
    this.#described = part
    if (part.getRootNode() === this.getRootNode() && !this.#reason) {
      part.removeAttribute('aria-description')
      const ids = (part.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean)
      if (!ids.includes(this.id)) part.setAttribute('aria-describedby', [...ids, this.id].join(' '))
      this.removeAttribute('aria-hidden')
    } else {
      this.#unlink(part)
      part.setAttribute('aria-description', this.#text)
      this.setAttribute('aria-hidden', 'true')
    }
  }

  /** Stops describing the part it described. */
  #undescribe() {
    const part = this.#described
    if (!part) return
    this.#unlink(part)
    if (this.getAttribute('aria-hidden') === 'true') part.removeAttribute('aria-description')
    this.#described = null
  }

  /** Takes this tooltip's id out of a part's `aria-describedby`. @param {Element} part */
  #unlink(part) {
    const ids = (part.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean)
    if (!ids.includes(this.id)) return
    const left = ids.filter(id => id !== this.id)
    if (left.length) part.setAttribute('aria-describedby', left.join(' '))
    else part.removeAttribute('aria-describedby')
  }

  /** @param {PointerEvent} event */
  #enter(event) {
    if (event.pointerType === 'touch') return
    this.#overAnchor = true
    this.#touched = false
    if (this.#dismissed || this.#pressed || this.shown) return this.#settle()
    const state = stateOf(this.ownerDocument)
    if (now(this.ownerDocument) < state.warmUntil || state.shown?.shown) return this.#show()
    this.#wait(SHOW_DELAY, () => this.#show())
  }

  /** @param {PointerEvent} event */
  #leave(event) {
    if (event.pointerType === 'touch') return
    this.#overAnchor = false
    this.#pressed = false
    this.#settle()
  }

  /** @param {PointerEvent} event */
  #press(event) {
    const part = focusPart(/** @type {Element} */ (this.#wired))
    if (event.pointerType === 'touch') {
      if (disabled(part)) this.#show()
      else this.#touched = true
      return
    }
    if (disabled(part)) return
    this.#pressed = true
    this.#hide()
  }

  /**
   * Shows the tooltip at once when the keyboard focuses the anchor or a part inside it, but not
   * for the focus a press brings.
   * @param {FocusEvent} event
   */
  #focus(event) {
    this.#hasFocus = true
    const focused = /** @type {Element} */ (event.composedPath()[0])
    if (!focused.matches(':focus-visible')) return
    this.#focused = true
    if (!this.#dismissed && !this.#pressed && !this.#touched) this.#show()
  }

  #blur() {
    this.#focused = false
    this.#hasFocus = false
    this.#touched = false
    if (this.#overAnchor || this.#overTip) return this.#settle()
    this.#dismissed = false
    this.#hide()
  }

  /** Keeps the tooltip while something holds it, and hides it shortly after nothing does. */
  #settle() {
    if (this.#overAnchor || this.#overTip || this.#focused) {
      if (this.shown) clearTimeout(this.#timer)
      return
    }
    if (!this.#hasFocus) this.#dismissed = false
    if (this.shown) this.#wait(HIDE_DELAY, () => this.#hide())
    else clearTimeout(this.#timer)
  }

  /** @param {number} ms @param {() => void} fn */
  #wait(ms, fn) {
    clearTimeout(this.#timer)
    this.#timer = this.later(fn, ms)
  }

  #show() {
    clearTimeout(this.#timer)
    const anchor = this.#wired
    if (this.shown || !anchor?.getClientRects().length || !this.#text) return
    const state = stateOf(this.ownerDocument)
    if (state.shown && state.shown !== this) state.shown.#hide()
    open(this.#overlay)
    state.shown = this
    this.#unfollow = follow(
      this,
      anchor,
      { side: 'top', align: 'center', gap: 4 },
      this.sheet,
      () => this.#hide()
    )
  }

  #hide() {
    clearTimeout(this.#timer)
    if (!this.shown) return
    close(this.#overlay)
    this.#unfollow?.()
    this.#unfollow = null
    const state = stateOf(this.ownerDocument)
    if (state.shown === this) state.shown = null
    // Another anchor hovered soon after shows its tooltip at once.
    state.warmUntil = now(this.ownerDocument) + WARM_TIME
  }

  /** @param {import('./layer.js').Dismissal} why */
  #dismiss(why) {
    if (why === 'escape') this.#dismissed = true
    this.#hide()
  }
}

define('strata-tooltip', StrataTooltip)
