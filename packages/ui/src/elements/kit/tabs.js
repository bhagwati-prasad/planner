// @ts-check
/**
 * <strata-tabs> and <strata-tab> (task 0504b, design system §7, ADR 0030): underline tabs with a
 * 2 px accent underline on the selected tab, one tab stop, and the arrows, Home and End moving
 * among them. Each <strata-tab> gives a tab its `value`, `label` and optional `count`, and its
 * content is that tab's panel; only the selected panel shows, and a panel with nothing to focus
 * in it takes a stop of its own. Panels show at once, so selecting follows focus. With
 * `panels="none"`, for the top bar's mode tabs, there are no panels and a tab is selected only
 * with Enter or Space. A disabled tab stays reachable, gives its `reason`, and is never selected.
 * The strip fills its height, 32 px unless the page sets it on `::part(tablist)`, and scrolls
 * sideways when it overflows. The selection is reported as `strata:value-changed`.
 *
 *   <strata-tabs label="Dock" value="console">
 *     <strata-tab value="console" label="Console">…</strata-tab>
 *     <strata-tab value="problems" label="Problems" count="3">…</strata-tab>
 *   </strata-tabs>
 */
import { StrataElement, define } from '../base.js'
import { KitControl } from './control.js'
import { Roving } from './roving.js'
import { tabbables } from './focus.js'
import './badge.js'

const TABS_CSS = `
:host { display: block; }
.tablist { display: flex; height: var(--st-control-large); overflow-x: auto; overflow-y: hidden; scrollbar-width: none; border-bottom: var(--st-stroke-hairline) solid var(--st-color-border-subtle); }
.tablist::-webkit-scrollbar { display: none; }
.tablist[data-more] { mask-image: linear-gradient(to right, #000 calc(100% - var(--st-space-8)), transparent); }
[role="tab"] { position: relative; flex: none; display: inline-flex; align-items: center; gap: var(--st-space-3); height: 100%; margin: 0; padding: 0 var(--st-space-5); border: 0; background: none; color: var(--st-color-text-secondary); font: var(--st-type-label); white-space: nowrap; cursor: pointer; transition: color var(--st-duration-base) var(--st-ease-standard); }
[role="tab"]:hover { color: var(--st-color-text-primary); }
[role="tab"][aria-selected="true"] { color: var(--st-color-text-primary); font-weight: 600; }
[role="tab"][aria-selected="true"]::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; border-bottom: var(--st-stroke-focus) solid var(--st-color-accent); }
[role="tab"][aria-disabled="true"], [role="tab"][aria-disabled="true"]:hover { color: var(--st-color-text-tertiary); cursor: default; }
[role="tab"]:focus-visible { outline: var(--st-stroke-focus) solid var(--st-color-focus); outline-offset: calc(-1 * (var(--st-stroke-focus) + var(--st-space-2))); }
.label { display: inline; }
.sep { font-size: 0; }
[role="tabpanel"]:focus-visible { outline: var(--st-stroke-focus) solid var(--st-color-focus); outline-offset: calc(-1 * var(--st-stroke-focus)); }
@media (forced-colors: active) {
  [role="tab"][aria-selected="true"]::after { border-bottom-color: Highlight; }
  [role="tab"]:focus-visible, [role="tabpanel"]:focus-visible { outline-color: Highlight; }
  [role="tab"][aria-disabled="true"] { color: GrayText; }
}
@media (prefers-reduced-motion: reduce) { [role="tab"] { transition: none; } }
`

const TABS_TEMPLATE = document.createElement('template')
TABS_TEMPLATE.innerHTML =
  '<div class="tablist content" role="tablist" part="tablist"></div><div class="panels" part="panels"></div>'

const TAB_TEMPLATE = document.createElement('template')
TAB_TEMPLATE.innerHTML =
  '<button role="tab" type="button"><span class="label"><span class="name"></span><span class="sep">, </span></span></button>'

/** The attributes of a <strata-tab> that its tab shows. */
const TAB_ATTRIBUTES = ['value', 'label', 'count', 'disabled', 'reason']

export class StrataTabs extends KitControl {
  static css = TABS_CSS
  static template = TABS_TEMPLATE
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
  /** @type {Map<HTMLElement, import('./tooltip.js').StrataTooltip>} disabled tabs' reasons */
  #reasons = new Map()

  /** The selected tab's value. */
  get value() {
    return this.getAttribute('value') ?? ''
  }
  set value(value) {
    this.setAttribute('value', value)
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
    const children = new View.MutationObserver(() => this.update())
    children.observe(this, { childList: true })
    this.cleanup(() => children.disconnect())
    return []
  }

  update() {
    const children = [...this.children].filter(child => child.localName === 'strata-tab')
    const list = this.#list
    const panels = this.#panels
    const withPanels = !this.#manual
    list.setAttribute('aria-label', this.getAttribute('label') ?? '')
    while (list.children.length > children.length)
      this.#drop(/** @type {HTMLElement} */ (list.lastElementChild))
    while (panels.children.length > (withPanels ? children.length : 0))
      panels.lastElementChild?.remove()
    children.forEach((child, i) => this.#render(child, i, withPanels))
    this.#reflect()
    this.#roving.update()
    this.#more()
  }

  /**
   * Draws one tab, and its panel, from its <strata-tab>.
   * @param {Element} child @param {number} i @param {boolean} withPanels
   */
  #render(child, i, withPanels) {
    const tab = this.#tabAt(i)
    tab.dataset.value = child.getAttribute('value') ?? String(i)
    const name = /** @type {HTMLElement} */ (tab.querySelector('.name'))
    name.textContent = child.getAttribute('label') ?? ''
    this.#count(tab, child)
    const disabled = child.hasAttribute('disabled')
    if (disabled) tab.setAttribute('aria-disabled', 'true')
    else tab.removeAttribute('aria-disabled')
    this.#reason(tab, disabled ? (child.getAttribute('reason') ?? '') : '')
    if (!withPanels) {
      tab.removeAttribute('aria-controls')
      child.removeAttribute('slot')
      return
    }
    const panel = this.#panelAt(i)
    tab.setAttribute('aria-controls', panel.id)
    if (child.getAttribute('slot') !== `tab-${i}`) child.setAttribute('slot', `tab-${i}`)
  }

  /** The i-th tab, made when there is none. @param {number} i @returns {HTMLElement} */
  #tabAt(i) {
    const found = /** @type {HTMLElement|undefined} */ (this.#list.children[i])
    if (found) return found
    const tab = /** @type {HTMLElement} */ (
      /** @type {DocumentFragment} */ (TAB_TEMPLATE.content.cloneNode(true)).firstElementChild
    )
    tab.id = `tab-${i}`
    this.#list.append(tab)
    return tab
  }

  /** The i-th panel, made when there is none. @param {number} i @returns {HTMLElement} */
  #panelAt(i) {
    const found = /** @type {HTMLElement|undefined} */ (this.#panels.children[i])
    if (found) return found
    const panel = this.ownerDocument.createElement('div')
    panel.setAttribute('role', 'tabpanel')
    panel.id = `panel-${i}`
    panel.setAttribute('aria-labelledby', `tab-${i}`)
    const slot = this.ownerDocument.createElement('slot')
    slot.name = `tab-${i}`
    panel.append(slot)
    this.#panels.append(panel)
    return panel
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
    sep.hidden = !(Number(child.getAttribute('count')) > 0)
  }

  /**
   * Gives a disabled tab its reason as a tooltip and description, or takes it away.
   * @param {HTMLElement} tab @param {string} reason
   */
  #reason(tab, reason) {
    let tip = this.#reasons.get(tab)
    if (!reason) {
      tip?.remove()
      this.#reasons.delete(tab)
      return
    }
    if (!tip) {
      tip = /** @type {import('./tooltip.js').StrataTooltip} */ (
        this.ownerDocument.createElement('strata-tooltip')
      )
      this.#reasons.set(tab, tip)
    }
    tip.anchor = tab
    tip.textContent = reason
    if (tip.isConnected) tip.update()
    else this.shadowRoot?.append(tip)
  }

  /** Takes away a tab that no longer has a <strata-tab>. @param {HTMLElement} tab */
  #drop(tab) {
    this.#reason(tab, '')
    tab.remove()
  }

  /** Marks the selected tab, and shows only its panel, with a stop when nothing in it takes one. */
  #reflect() {
    const root = /** @type {ShadowRoot} */ (this.shadowRoot)
    for (const tab of this.#tabs) {
      const selected = tab.dataset.value === this.value
      tab.setAttribute('aria-selected', String(selected))
      const panel = root.getElementById(tab.getAttribute('aria-controls') ?? '')
      if (!panel) continue
      panel.hidden = !selected
      if (selected && !tabbables(panel).length) panel.tabIndex = 0
      else panel.removeAttribute('tabindex')
    }
  }

  /**
   * Selects a tab, unless it is disabled, and reports a change.
   * @param {HTMLElement} tab
   */
  #select(tab) {
    if (tab.getAttribute('aria-disabled') === 'true') return
    const value = tab.dataset.value ?? ''
    if (value === this.value) return
    this.value = value
    this.changed(value)
  }

  /** Marks the strip while more of it lies beyond its end. */
  #more() {
    const list = this.#list
    list.toggleAttribute('data-more', list.scrollLeft + list.clientWidth < list.scrollWidth - 1)
  }

  /**
   * Keeps the end fade in step as the strip scrolls or resizes, and turns a vertical wheel into a
   * sideways scroll while it overflows.
   * @param {HTMLElement} list
   */
  #overflow(list) {
    this.listen(list, 'scroll', () => this.#more(), { passive: true })
    this.listen(
      list,
      'wheel',
      (/** @type {WheelEvent} */ event) => {
        if (
          list.scrollWidth <= list.clientWidth ||
          Math.abs(event.deltaY) <= Math.abs(event.deltaX)
        )
          return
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

/**
 * One tab of a <strata-tabs>: its `value`, `label`, optional `count`, `disabled` and `reason`, and
 * its content as the tab's panel.
 */
export class StrataTab extends StrataElement {
  static standalone = true
  static css = ':host { display: block; }'
  static template = (() => {
    const template = document.createElement('template')
    template.innerHTML = '<slot></slot>'
    return template
  })()
  static observedAttributes = TAB_ATTRIBUTES

  /**
   * Tells its <strata-tabs> to draw the tab again.
   * @param {string} [name] @param {string|null} [old] @param {string|null} [value]
   */
  attributeChangedCallback(name, old, value) {
    if (this.isConnected)
      this.dispatchEvent(new CustomEvent('strata:tab-changed', { bubbles: true }))
  }
}

define('strata-tabs', StrataTabs)
define('strata-tab', StrataTab)
