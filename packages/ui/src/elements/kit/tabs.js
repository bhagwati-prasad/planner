// @ts-check
/**
 * <strata-tabs> (task 0504b, design system §7, ADR 0030): underline tabs with a 2 px accent
 * underline on the selected tab, one tab stop, and the arrows, Home and End moving among them.
 * Each <strata-tab> child gives a tab its `value`, `label` and optional `count`, and its content is
 * that tab's panel; only the selected panel shows, and a panel with nothing to focus in it takes a
 * stop of its own. Panels show at once, so selecting follows focus. With `panels="none"`, for the
 * top bar's mode tabs, there are no panels and a tab is selected only with Enter or Space. A
 * disabled tab, or every tab of disabled tabs, stays reachable, gives its `reason`, and is never
 * selected. The strip fills its height, 32 px unless the page sets it on `::part(tablist)`, and
 * scrolls sideways when it overflows, keeping the selected tab in view. The selection is reported
 * as `strata:value-changed`.
 *
 *   <strata-tabs label="Dock" value="console">
 *     <strata-tab value="console" label="Console">…</strata-tab>
 *     <strata-tab value="problems" label="Problems" count="3">…</strata-tab>
 *   </strata-tabs>
 */
import { define } from '../base.js'
import { KitControl } from './control.js'
import { Roving } from './roving.js'
import { tabbables } from './focus.js'
import './badge.js'
import './tab.js'

const TABS_CSS = `
:host { display: block; }
.tablist { display: flex; height: var(--st-control-large); overflow-x: auto; overflow-y: hidden; scrollbar-width: none; border-bottom: var(--st-stroke-hairline) solid var(--st-color-border-subtle); outline: none; }
.tablist::-webkit-scrollbar { display: none; }
.tablist[data-more] { mask-image: linear-gradient(to right, var(--st-color-bg-surface) calc(100% - var(--st-space-8)), transparent); }
[role="tab"] { position: relative; flex: none; display: inline-flex; align-items: center; gap: var(--st-space-3); height: 100%; margin: 0; padding: 0 var(--st-space-5); border: 0; background: none; color: var(--st-color-text-secondary); font: var(--st-type-label); white-space: nowrap; cursor: pointer; transition: color var(--st-duration-base) var(--st-ease-standard); }
[role="tab"]:hover { color: var(--st-color-text-primary); }
[role="tab"][aria-selected="true"] { color: var(--st-color-text-primary); font-weight: 600; }
[role="tab"][aria-selected="true"]::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; border-bottom: var(--st-stroke-focus) solid var(--st-color-accent); }
[role="tab"][aria-disabled="true"], [role="tab"][aria-disabled="true"]:hover { color: var(--st-color-text-tertiary); cursor: default; }
[role="tab"]:focus-visible { outline: var(--st-stroke-focus) solid var(--st-color-focus); outline-offset: calc(-1 * (var(--st-stroke-focus) + var(--st-space-2))); }
.label { display: inline; }
.sep { font-size: 0; }
[role="tabpanel"]:focus-visible { outline: var(--st-stroke-focus) solid var(--st-color-focus); outline-offset: var(--st-space-1); }
@media (forced-colors: active) {
  [role="tab"][aria-selected="true"]::after { border-bottom-color: Highlight; }
  [role="tab"]:focus-visible, [role="tabpanel"]:focus-visible { outline-color: Highlight; }
  [role="tab"][aria-disabled="true"] { color: GrayText; }
}
@media (prefers-reduced-motion: reduce) { [role="tab"] { transition: none; } }
`

const TABS_TEMPLATE = document.createElement('template')
TABS_TEMPLATE.innerHTML =
  '<div class="tablist content" role="tablist" part="tablist" tabindex="-1"></div><div class="panels" part="panels"></div>'

const TAB_TEMPLATE = document.createElement('template')
TAB_TEMPLATE.innerHTML =
  '<button role="tab" type="button"><span class="label"><span class="name"></span><span class="sep">, </span></span></button>'

/**
 * A <strata-tab>'s button, panel and reason, kept with it however the tabs are reordered.
 * @typedef {{ tab: HTMLElement, panel: HTMLElement|null, slot: string, reason: import('./tooltip.js').StrataTooltip|null }} Drawn
 */

export class StrataTabs extends KitControl {
  static css = TABS_CSS
  static template = TABS_TEMPLATE
  /** Focus enters at the selected tab, not the first focusable part: see `focus()`. */
  static delegatesFocus = false
  static observedAttributes = ['disabled', 'reason', 'title', 'label', 'value', 'panels']
  static properties = ['disabled', 'reason', 'value']

  #roving = new Roving({
    items: () => this.#tabs,
    stop: () => this.#tabs.find(tab => tab.dataset.value === this.value),
    moved: tab => {
      if (!this.#manual) this.#select(tab)
    },
    axis: 'horizontal',
  })
  /** @type {WeakMap<Element, Drawn>} */
  #drawn = new WeakMap()
  /** @type {Drawn[]} what is drawn now, in order */
  #order = []
  /** Ids for tabs, panels and slots, unique in the shadow root. */
  #made = 0
  /** The value last brought into view. */
  #shown = ''
  /** A frame that will check the selected panel's stop. */
  #checking = 0

  /** The selected tab's value. */
  get value() {
    return this.getAttribute('value') ?? ''
  }
  set value(value) {
    this.setAttribute('value', value)
  }

  /**
   * Focuses the tab that holds the tab stop: the selected tab, else the first.
   * @param {FocusOptions} [options]
   */
  focus(options) {
    const tabs = this.#tabs
    ;(tabs.find(tab => tab.tabIndex === 0) ?? tabs[0])?.focus(options)
  }

  /** Whether the tabs have no panels, and select only with Enter or Space. */
  get #manual() {
    return this.getAttribute('panels') === 'none'
  }

  get #list() {
    return /** @type {HTMLElement} */ (this.shadowRoot?.querySelector('.tablist'))
  }

  get #panels() {
    return /** @type {HTMLElement} */ (this.shadowRoot?.querySelector('.panels'))
  }

  /** @returns {HTMLElement[]} */
  get #tabs() {
    return /** @type {HTMLElement[]} */ ([...this.#list.children])
  }

  subscribe() {
    const list = this.#list
    this.keys(list, this.#roving.keys)
    // Enter and Space press the focused tab, as a button; they stop here, so the app's shortcuts
    // never see them.
    this.listen(list, 'keydown', (/** @type {KeyboardEvent} */ event) => {
      if (event.key === 'Enter' || event.key === ' ') event.stopPropagation()
    })
    this.listen(list, 'click', (/** @type {MouseEvent} */ event) => {
      const tab = /** @type {Element} */ (event.target).closest('[role="tab"]')
      if (tab) this.#select(/** @type {HTMLElement} */ (tab))
    })
    this.listen(this, 'strata:tab-changed', (/** @type {Event} */ event) => {
      event.stopPropagation()
      this.update()
    })
    this.#overflow(list)
    const View = /** @type {Window & typeof globalThis} */ (this.ownerDocument.defaultView)
    // Tabs added, removed or reordered draw again; a panel's content changing checks its stop.
    const watched = new View.MutationObserver(records => {
      if (records.some(r => r.target === this && r.type === 'childList')) this.update()
      else this.#check()
    })
    watched.observe(this, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['disabled', 'hidden', 'inert', 'tabindex'],
    })
    this.cleanup(() => {
      watched.disconnect()
      View.cancelAnimationFrame(this.#checking)
    })
    return []
  }

  update() {
    const children = [...this.children].filter(child => child.localName === 'strata-tab')
    const list = this.#list
    const withPanels = !this.#manual
    list.setAttribute('aria-label', this.getAttribute('label') ?? '')
    const focused = this.#order.find(d => d.tab === this.shadowRoot?.activeElement)?.tab ?? null
    const order = children.map(child => this.#draw(child, withPanels))
    for (const gone of this.#order) if (!order.includes(gone)) this.#drop(gone)
    order.forEach((drawn, i) => {
      if (list.children[i] !== drawn.tab) list.insertBefore(drawn.tab, list.children[i] ?? null)
    })
    this.#order = order
    if (focused?.isConnected && this.shadowRoot?.activeElement !== focused) focused.focus()
    this.#reflect()
    this.#roving.update()
    if (this.value !== this.#shown) {
      this.#shown = this.value
      const selected = this.#tabs.find(tab => tab.dataset.value === this.value)
      if (selected) this.#reveal(selected)
    }
    this.#more()
  }

  /**
   * Draws one <strata-tab>'s button, and its panel, keeping what was drawn for it before.
   * @param {Element} child @param {boolean} withPanels
   * @returns {Drawn}
   */
  #draw(child, withPanels) {
    let drawn = this.#drawn.get(child)
    if (!drawn) {
      const n = ++this.#made
      const tab = /** @type {HTMLElement} */ (
        /** @type {DocumentFragment} */ (TAB_TEMPLATE.content.cloneNode(true)).firstElementChild
      )
      tab.id = `tab-${n}`
      drawn = { tab, panel: null, slot: `tab-${n}`, reason: null }
      this.#drawn.set(child, drawn)
    }
    const { tab } = drawn
    tab.dataset.value = child.getAttribute('value') ?? ''
    const name = /** @type {HTMLElement} */ (tab.querySelector('.name'))
    name.textContent = child.getAttribute('label') ?? ''
    this.#count(tab, child)
    const disabled = this.disabled || child.hasAttribute('disabled')
    if (disabled) tab.setAttribute('aria-disabled', 'true')
    else tab.removeAttribute('aria-disabled')
    const reason = child.hasAttribute('disabled') ? child.getAttribute('reason') : this.reason
    this.#reason(drawn, disabled ? (reason ?? '') : '')
    if (withPanels) this.#panel(drawn, child)
    else {
      drawn.panel?.remove()
      drawn.panel = null
      tab.removeAttribute('aria-controls')
      child.removeAttribute('slot')
    }
    return drawn
  }

  /**
   * Gives a tab its panel, a slot its <strata-tab>'s content goes in.
   * @param {Drawn} drawn @param {Element} child
   */
  #panel(drawn, child) {
    if (!drawn.panel) {
      const panel = this.ownerDocument.createElement('div')
      panel.setAttribute('role', 'tabpanel')
      panel.id = `panel-${drawn.slot}`
      panel.setAttribute('aria-labelledby', drawn.tab.id)
      const slot = this.ownerDocument.createElement('slot')
      slot.name = drawn.slot
      panel.append(slot)
      this.#panels.append(panel)
      drawn.panel = panel
    }
    drawn.tab.setAttribute('aria-controls', drawn.panel.id)
    if (child.getAttribute('slot') !== drawn.slot) child.setAttribute('slot', drawn.slot)
  }

  /**
   * Shows a tab's count in a badge, named after its label with a hidden ", " between.
   * @param {HTMLElement} tab @param {Element} child
   */
  #count(tab, child) {
    let badge = tab.querySelector('strata-badge')
    if (!child.hasAttribute('count')) badge?.remove()
    else {
      badge ??= tab.appendChild(this.ownerDocument.createElement('strata-badge'))
      badge.setAttribute('count', child.getAttribute('count') ?? '0')
    }
    const sep = /** @type {HTMLElement} */ (tab.querySelector('.sep'))
    sep.hidden = !(Math.trunc(Number(child.getAttribute('count'))) > 0)
  }

  /**
   * Gives a disabled tab its reason as a tooltip and description, or takes it away.
   * @param {Drawn} drawn @param {string} reason
   */
  #reason(drawn, reason) {
    if (!reason) {
      drawn.reason?.remove()
      drawn.reason = null
      return
    }
    const tip = (drawn.reason ??= /** @type {import('./tooltip.js').StrataTooltip} */ (
      this.ownerDocument.createElement('strata-tooltip')
    ))
    tip.anchor = drawn.tab
    tip.textContent = reason
    if (tip.isConnected) tip.update()
    else this.shadowRoot?.append(tip)
  }

  /** Takes away what was drawn for a <strata-tab> that has gone. @param {Drawn} drawn */
  #drop(drawn) {
    this.#reason(drawn, '')
    drawn.tab.remove()
    drawn.panel?.remove()
  }

  /** Marks the selected tab, and shows only its panel, with a stop when nothing in it takes one. */
  #reflect() {
    for (const { tab, panel } of this.#order) {
      const selected = tab.dataset.value === this.value
      tab.setAttribute('aria-selected', String(selected))
      if (!panel) continue
      panel.hidden = !selected
      if (selected && !tabbables(panel).length) panel.tabIndex = 0
      else panel.removeAttribute('tabindex')
    }
  }

  /** Checks the selected panel's stop on the next frame, once whatever changed has settled. */
  #check() {
    const View = /** @type {Window} */ (this.ownerDocument.defaultView)
    View.cancelAnimationFrame(this.#checking)
    this.#checking = View.requestAnimationFrame(() => this.#reflect())
  }

  /**
   * Selects a tab, unless it is disabled, as every tab is when the tabs are, and reports a change.
   * @param {HTMLElement} tab
   */
  #select(tab) {
    if (tab.getAttribute('aria-disabled') === 'true') return
    const value = tab.dataset.value ?? ''
    if (value === this.value) return
    this.value = value
    this.changed(value)
  }

  /** Scrolls the strip, and only the strip, to show a tab. @param {HTMLElement} tab */
  #reveal(tab) {
    const list = this.#list
    const strip = list.getBoundingClientRect()
    const box = tab.getBoundingClientRect()
    if (box.left < strip.left) list.scrollLeft -= strip.left - box.left
    else if (box.right > strip.right) list.scrollLeft += box.right - strip.right
  }

  /** Marks the strip while more of it lies beyond its end. */
  #more() {
    const list = this.#list
    list.toggleAttribute('data-more', list.scrollLeft + list.clientWidth < list.scrollWidth - 1)
  }

  /**
   * Keeps the end fade in step as the strip scrolls or resizes, and turns a vertical wheel into a
   * sideways scroll while it overflows and can move that way. Ctrl or Cmd with the wheel is the
   * browser's zoom, which it leaves alone.
   * @param {HTMLElement} list
   */
  #overflow(list) {
    this.listen(list, 'scroll', () => this.#more(), { passive: true })
    this.listen(
      list,
      'wheel',
      (/** @type {WheelEvent} */ event) => {
        if (event.ctrlKey || event.metaKey) return
        if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
        const room = list.scrollWidth - list.clientWidth
        const end = event.deltaY > 0 ? list.scrollLeft >= room - 1 : list.scrollLeft <= 0
        if (room <= 0 || end) return
        list.scrollLeft += event.deltaY
        event.preventDefault()
      },
      { passive: false }
    )
    const View = /** @type {Window & typeof globalThis} */ (this.ownerDocument.defaultView)
    const resized = new View.ResizeObserver(() => this.#more())
    resized.observe(list)
    this.cleanup(() => resized.disconnect())
  }
}

define('strata-tabs', StrataTabs)
