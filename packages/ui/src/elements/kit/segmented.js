// @ts-check
/**
 * <strata-segmented> (design system §7, ADR 0028): 2 to 5 segments for modes and views, given as
 * `<option>` children. The selected one has an accent-subtle fill and an accent label at weight
 * 600. It is a WAI-ARIA radio group with one tab stop: Tab enters at the selected segment, and the
 * arrows, Home and End move to a segment and select it.
 *
 *   <strata-segmented label="View" value="logical">
 *     <option value="logical">Logical</option>
 *     <option value="deployment">Deployment</option>
 *   </strata-segmented>
 */
import { define, fill, h } from '../base.js'
import { KitControl } from './control.js'
import { Roving } from './roving.js'

const SEGMENTED_CSS = `
.content { display: inline-flex; gap: var(--st-space-1); padding: var(--st-space-1); border-radius: var(--st-radius-md); background: var(--st-color-bg-subtle); }
[role="radio"] { display: inline-flex; align-items: center; height: calc(var(--st-control-standard) - 2 * var(--st-space-1)); padding: 0 var(--st-space-5); border-radius: var(--st-radius-sm); color: var(--st-color-text-secondary); font: var(--st-type-label); white-space: nowrap; cursor: pointer; transition: background-color var(--st-duration-fast) var(--st-ease-standard), color var(--st-duration-fast) var(--st-ease-standard); }
[role="radio"]:hover { color: var(--st-color-text-primary); }
[role="radio"][aria-checked="true"] { background: var(--st-color-accent-subtle); color: var(--st-color-accent); font-weight: 600; }
:host([disabled]) [role="radio"], :host([disabled]) [role="radio"]:hover { color: var(--st-color-text-tertiary); cursor: default; }
:host([disabled]) [role="radio"][aria-checked="true"] { background: var(--st-color-bg-surface); }
@media (forced-colors: active) {
  [role="radio"][aria-checked="true"] { background: Highlight; color: HighlightText; forced-color-adjust: none; }
  :host([disabled]) [role="radio"] { color: GrayText; }
  :host([disabled]) [role="radio"][aria-checked="true"] { background: GrayText; color: Canvas; }
}
`

const SEGMENTED_TEMPLATE = document.createElement('template')
SEGMENTED_TEMPLATE.innerHTML = '<div class="content" part="segments"></div>'

export class StrataSegmented extends KitControl {
  static css = SEGMENTED_CSS
  static template = SEGMENTED_TEMPLATE
  static observedAttributes = ['disabled', 'reason', 'title', 'label', 'value']
  static properties = ['disabled', 'reason', 'value']
  // Its segments take the focus themselves, the selected one first (a roving tab stop).
  static delegatesFocus = false

  /** The options the segments show, as a string, so they are made again only when it changes. */
  #shown = ''

  /** The roving tab stop: on the selected segment, else the first; the arrows move and select. */
  #roving = new Roving({
    items: () => /** @type {HTMLElement[]} */ ([...this.content.children]),
    stop: () => this.#segment(this.value),
    moved: segment => this.#select(segment.dataset.value ?? '', true),
  })

  /** The selected segment's value. Setting it reports nothing. */
  get value() {
    return this.getAttribute('value') ?? ''
  }
  set value(value) {
    this.setAttribute('value', String(value))
  }

  /** The segments, from the `<option>` children: their values and labels. */
  get options() {
    return [...this.querySelectorAll(':scope > option')].map(option => ({
      value: /** @type {HTMLOptionElement} */ (option).value,
      label: option.textContent ?? '',
    }))
  }

  subscribe() {
    // Options added or changed later show at once.
    const watch = new MutationObserver(() => this.update())
    watch.observe(this, {
      childList: true,
      subtree: true,
      characterData: true,
      attributeFilter: ['value'],
    })
    this.cleanup(() => watch.disconnect())
    this.keys(this.content, { ...this.#roving.keys, ' ': () => this.#roving.move(0) })
    this.listen(this.content, 'click', (/** @type {MouseEvent} */ event) => {
      const segment = /** @type {HTMLElement} */ (event.target).closest('[role="radio"]')
      if (segment) this.#select(/** @type {HTMLElement} */ (segment).dataset.value ?? '', false)
    })
    return []
  }

  update() {
    this.setAttribute('role', 'radiogroup')
    const label = this.getAttribute('label')
    if (label) this.setAttribute('aria-label', label)
    else this.removeAttribute('aria-label')
    this.showDisabled(this)
    const options = this.options
    // The segments are made again only when the options change, so focus stays where it is.
    const shown = JSON.stringify(options)
    if (shown !== this.#shown) {
      this.#shown = shown
      const focused = this.shadowRoot?.activeElement
      const at = focused instanceof HTMLElement ? [...this.content.children].indexOf(focused) : -1
      fill(
        this.content,
        options.map(option =>
          h(
            'div',
            { role: 'radio', part: 'segment', dataset: { value: option.value } },
            option.label
          )
        )
      )
      if (at >= 0) /** @type {HTMLElement|undefined} */ (this.content.children[at])?.focus()
    }
    for (const segment of /** @type {HTMLElement[]} */ ([...this.content.children]))
      segment.setAttribute('aria-checked', String(segment.dataset.value === this.value))
    this.#roving.update()
  }

  /** @param {string} value @returns {HTMLElement|null} */
  #segment(value) {
    return (
      [
        .../** @type {NodeListOf<HTMLElement>} */ (this.content.querySelectorAll('[role="radio"]')),
      ].find(el => el.dataset.value === value) ?? null
    )
  }

  /**
   * Selects a segment, unless the control is disabled, and reports it if it changed.
   * @param {string} value @param {boolean} focus  whether to move focus to it
   */
  #select(value, focus) {
    if (focus) this.#segment(value)?.focus()
    if (this.disabled || value === this.value) return
    this.value = value
    this.update()
    this.#segment(value)?.focus()
    this.changed(value)
  }
}

define('strata-segmented', StrataSegmented)
