// @ts-check
/**
 * The kit's shared listbox (task 0515b, ADR 0031): the list a select, a combobox or a unit input's
 * unit opens. It is drawn in its control's own shadow root, in a `popover="manual"` popup on 0504a's
 * layer, so Escape, presses outside, nesting in a popover or dialog and a lost anchor work as for
 * every overlay, and every ARIA relation stays in one tree. It has the popover's raised look but is
 * not a dialog: DOM focus never leaves the control's combobox, which points at the active option
 * with `aria-activedescendant`. Options are rows with a mark column (a check, or a box when several
 * can be chosen), an icon when any option has one, a label and a description, which a disabled
 * option's reason replaces; consecutive options of one group form a named group. The active option
 * is highlighted, with an inset ring once a key has moved it; the chosen ones have an accent-subtle
 * fill and a check. A press on an option keeps focus where it is and chooses it on click.
 *
 * It is a controller, not an element: an element's own shadow root would put the options out of
 * the combobox's reach.
 */
import { RAISED_CSS } from './popover.js'
import { open, close, isOpen, follow, within } from './layer.js'
import './icon.js'

/**
 * @typedef {object} Option
 * @property {string} value
 * @property {string} label
 * @property {string} [description]  secondary text, shown at the end of the row
 * @property {string} [icon]  a sprite name (kit/icons.js)
 * @property {string} [group]  options with the same group in a row form a named group
 * @property {boolean} [disabled]  reached, never chosen
 * @property {string} [reason]  why it is disabled, shown in place of its description
 */

/** The rows' styles, shared with 0504c's menus (ADR 0031). */
export const OPTION_CSS = `
.option { display: flex; align-items: center; gap: var(--st-space-3); height: var(--st-control-standard); padding: 0 var(--st-space-4); border-radius: var(--st-radius-sm); color: var(--st-color-text-primary); font: var(--st-type-body); white-space: nowrap; cursor: default; }
.mark { display: inline-grid; place-items: center; flex: none; width: 16px; height: 16px; border-radius: var(--st-radius-sm); color: var(--st-color-accent); }
.mark strata-icon { visibility: hidden; }
.option-icon { color: var(--st-color-text-secondary); }
.label { flex: 0 1 auto; min-width: 2ch; overflow: hidden; text-overflow: ellipsis; }
.comma { font-size: 0; line-height: 0; }
.description { flex: 0 1000 auto; min-width: 0; margin-inline-start: auto; padding-inline-start: var(--st-space-4); overflow: hidden; text-overflow: ellipsis; color: var(--st-color-text-secondary); font: var(--st-type-small); line-height: inherit; }
.option.active { background: var(--st-color-bg-subtle); }
.keyed .option.active { outline: var(--st-stroke-focus) solid var(--st-color-focus); outline-offset: calc(-1 * var(--st-stroke-focus)); }
.option.selected { background: var(--st-color-accent-subtle); }
.option.selected.active { background: var(--st-color-bg-subtle); }
.option.selected .mark strata-icon { visibility: visible; }
.option[aria-disabled="true"], .option[aria-disabled="true"] .option-icon, .option[aria-disabled="true"] .description { color: var(--st-color-text-tertiary); }
.multiple .mark { border: var(--st-stroke-control) solid var(--st-color-border-strong); }
.multiple .mark strata-icon { width: 12px; height: 12px; }
.multiple .selected .mark { background: var(--st-color-accent); border-color: var(--st-color-accent); color: var(--st-color-text-on-accent); }
.multiple .option[aria-disabled="true"] .mark { border-color: var(--st-color-border-default); }
.multiple .selected[aria-disabled="true"] .mark { background: var(--st-color-border-default); }
@media (forced-colors: active) {
  .option.selected, .option.selected.active { background: Highlight; color: HighlightText; forced-color-adjust: none; }
  .option.selected .mark, .option.selected .option-icon, .option.selected .description { color: HighlightText; }
  .multiple .selected .mark { background: HighlightText; border-color: HighlightText; color: Highlight; }
  .keyed .option.active { outline-color: Highlight; }
  .keyed .option.selected.active { outline-color: HighlightText; }
  .option[aria-disabled="true"], .option[aria-disabled="true"] :is(.option-icon, .description, .mark) { color: GrayText; }
  .multiple .option[aria-disabled="true"] .mark { border-color: GrayText; }
  .option.selected[aria-disabled="true"], .option.selected[aria-disabled="true"] :is(.option-icon, .description, .mark) { background: GrayText; color: Canvas; }
  .multiple .selected[aria-disabled="true"] .mark { background: Canvas; border-color: Canvas; color: GrayText; }
}
`

/** The popup's and the list's styles, for the control's own stylesheet. */
export const LISTBOX_CSS = `
.popup { position: fixed; inset: auto; left: var(--st-overlay-x, 0); top: var(--st-overlay-y, 0); margin: 0; box-sizing: border-box; padding: var(--st-space-2); ${RAISED_CSS} min-width: min(var(--st-overlay-anchor-width, 0px), var(--st-overlay-max-width, 100vw)); max-width: min(400px, var(--st-overlay-max-width, 400px)); max-height: var(--st-overlay-max-height, none); flex-direction: column; overflow: hidden; opacity: 1; transition: opacity var(--st-duration-base) var(--st-ease-standard); }
.popup:popover-open { display: flex; }
@starting-style { .popup:popover-open { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .popup { transition: none; } }
[role="listbox"] { flex: 0 1 auto; min-height: 0; max-height: calc(10.5 * var(--st-control-standard)); overflow-y: auto; overscroll-behavior: contain; outline: none; }
[role="listbox"][hidden] { display: none; }
.group-label { display: flex; align-items: center; height: var(--st-control-compact); padding: 0 var(--st-space-4); color: var(--st-color-text-secondary); font: var(--st-type-label); }
[role="group"] ~ [role="group"] { margin-top: var(--st-space-2); padding-top: var(--st-space-2); border-top: var(--st-stroke-hairline) solid var(--st-color-border-subtle); }
[role="group"]:has(+ [role="option"]) { margin-bottom: var(--st-space-2); padding-bottom: var(--st-space-2); border-bottom: var(--st-stroke-hairline) solid var(--st-color-border-subtle); }
.status-line { padding: var(--st-space-2) var(--st-space-4); color: var(--st-color-text-secondary); font: var(--st-type-small); }
.status-line:empty { display: none; }
${OPTION_CSS}`

/**
 * An option as the list keeps it: every field a string or boolean, and its value a string.
 * @param {any} option
 * @returns {Option}
 */
const normal = option => ({
  value: String(option?.value ?? ''),
  label: String(option?.label ?? option?.value ?? ''),
  ...(option?.description ? { description: String(option.description) } : {}),
  ...(option?.icon ? { icon: String(option.icon) } : {}),
  ...(option?.group ? { group: String(option.group) } : {}),
  ...(option?.disabled ? { disabled: true } : {}),
  ...(option?.reason ? { reason: String(option.reason) } : {}),
})

/**
 * Options as the list keeps them, the first of any two with the same value winning.
 * @param {Iterable<any>} options
 * @returns {Option[]}
 * @example normalOptions([{ value: 1, label: 'One' }]) // [{ value: '1', label: 'One' }]
 */
export function normalOptions(options) {
  const seen = new Set()
  return [...options]
    .map(normal)
    .filter(option => !seen.has(option.value) && seen.add(option.value))
}

/** @param {Document} doc @param {string} tag @param {Record<string, string>} [attrs] */
function el(doc, tag, attrs = {}) {
  const made = doc.createElement(tag)
  for (const [name, value] of Object.entries(attrs)) made.setAttribute(name, value)
  return made
}

export class Listbox {
  /** @type {import('../base.js').StrataElement} */
  #control
  /** @type {HTMLElement} */
  #trigger
  /** @type {HTMLElement} the popup in the top layer */
  #popup
  /** @type {HTMLElement} */
  #list
  /** @type {HTMLElement} the line under the list, for "No options" */
  #line
  /** @type {HTMLElement} the status the line is read from */
  #status
  /** @type {Option[]} */
  #options = []
  /** The options as last drawn, as text, so edits made in place are seen. */
  #key = '[]'
  /** @type {HTMLElement[]} the rows, once drawn */
  #rows = []
  #drawn = false
  /** @type {Set<string>} */
  #selected = new Set()
  #multiple = false
  #active = -1
  /** Whether a key has moved the active option since the list opened. */
  #keyed = false
  #align = /** @type {import('./place.js').Align} */ ('start')
  /** @type {(index: number) => void} */
  #choose
  /** @type {(why: import('./layer.js').Dismissal|'lost') => void} */
  #closed
  /** @type {(() => void)|null} */
  #unfollow = null
  /** @type {import('./layer.js').Overlay} */
  #overlay

  /**
   * Draws the popup, empty, in the control's shadow root, so the combobox can point at it at once.
   * @param {object} options
   * @param {import('../base.js').StrataElement} options.control  the element whose shadow root holds it
   * @param {HTMLElement} options.trigger  the control's combobox
   * @param {(index: number) => void} options.choose  an option was clicked
   * @param {(why: import('./layer.js').Dismissal|'lost') => void} [options.closed]  the layer closed it
   * @param {import('./place.js').Align} [options.align]  'start', or 'end' for a unit's list
   * @example new Listbox({ control: this, trigger: this.content, choose: i => this.#commit(i) })
   */
  constructor({ control, trigger, choose, closed = () => {}, align = 'start' }) {
    this.#control = control
    this.#trigger = trigger
    this.#choose = choose
    this.#closed = closed
    this.#align = align
    const doc = control.ownerDocument
    const root = /** @type {ShadowRoot} */ (control.shadowRoot)
    this.#popup = el(doc, 'div', { class: 'popup', part: 'popup', popover: 'manual' })
    this.#list = el(doc, 'div', { role: 'listbox', id: 'listbox', part: 'listbox', tabindex: '-1' })
    this.#line = el(doc, 'div', { class: 'status-line', part: 'status' })
    this.#status = el(doc, 'div', { class: 'visually-hidden', role: 'status' })
    this.#popup.append(this.#list, this.#line)
    root.append(this.#popup, this.#status)
    trigger.setAttribute('aria-controls', 'listbox')
    trigger.setAttribute('aria-expanded', 'false')
    this.#overlay = {
      surface: this.#popup,
      anchor: () => this.#trigger,
      dismiss: why => this.#close(why),
      returnTo: () => this.#trigger,
    }
  }

  /** Listens to presses on the list until the control leaves the page, and closes it then. */
  wire() {
    const control = this.#control
    // A press anywhere in the popup keeps focus on the combobox, except one on the list's own
    // scrollbar, which scrolls as usual; focus the list takes that way goes straight back.
    const list = this.#list
    control.listen(this.#popup, 'mousedown', (/** @type {MouseEvent} */ event) => {
      if (event.target !== list || event.offsetX < list.clientWidth) event.preventDefault()
    })
    control.listen(list, 'focus', () => this.#trigger.focus({ preventScroll: true }))
    control.listen(this.#list, 'click', (/** @type {MouseEvent} */ event) => {
      const index = this.#indexOf(event.target)
      if (index >= 0) this.#choose(index)
    })
    control.listen(this.#list, 'pointermove', (/** @type {PointerEvent} */ event) => {
      const index = this.#indexOf(event.target)
      if (index >= 0 && index !== this.#active) this.move(index)
    })
    control.cleanup(() => this.hide())
  }

  /** The options, normalised. */
  get options() {
    return this.#options
  }
  /**
   * Sets the options; the rows are drawn again only when they change, keeping the active option by
   * value, or else at the same place.
   * @param {Option[]} options
   */
  set options(options) {
    const key = JSON.stringify(options)
    if (key === this.#key) return
    const active = this.#options[this.#active]?.value
    this.#key = key
    this.#options = structuredClone(options)
    this.#drawn = false
    if (!this.open) return
    this.#draw()
    const found = options.findIndex(option => option.value === active)
    this.#setActive(found >= 0 ? found : Math.min(this.#active, options.length - 1), this.#keyed)
  }

  /** The chosen values, which the rows mark. @param {Iterable<string>} values */
  set selected(values) {
    this.#selected = new Set(values)
    this.#mark()
  }

  /** Whether several options can be chosen, each marked with a box. @param {boolean} multiple */
  set multiple(multiple) {
    if (multiple === this.#multiple) return
    this.#multiple = multiple
    this.#drawn = false
    if (!this.open) return
    this.#draw()
    this.#setActive(this.#active, this.#keyed)
  }

  /** The list's accessible name: its control's label. @param {string} label */
  set label(label) {
    if (label) this.#list.setAttribute('aria-label', label)
    else this.#list.removeAttribute('aria-label')
  }

  /**
   * Whether a node is in the popup, as focus a press on its scrollbar gives the list is.
   * @param {Node|null} node
   */
  holds(node) {
    return !!node && within(node, this.#popup)
  }

  /** Whether the list is open. */
  get open() {
    return isOpen(this.#overlay)
  }

  /** The active option's index, or -1. */
  get active() {
    return this.#active
  }

  /** Whether a key has moved the active option since the list opened. */
  get keyed() {
    return this.#keyed
  }

  /**
   * Opens the list below its combobox with an option active, drawing its rows the first time.
   * @param {number} index  the option to make active, or -1
   */
  show(index) {
    if (!this.#drawn) this.#draw()
    open(this.#overlay)
    this.#trigger.setAttribute('aria-expanded', 'true')
    // The status is read when it changes, so each opening of an empty list says so.
    this.#status.textContent = this.#line.textContent
    this.#unfollow?.()
    this.#unfollow = follow(
      this.#popup,
      this.#trigger,
      { side: 'bottom', align: this.#align, gap: 4 },
      this.#control.sheet,
      () => this.#close('lost')
    )
    this.#setActive(index, false)
  }

  /** Closes the list, as a choice or the control does. */
  hide() {
    if (!this.open) return
    close(this.#overlay)
    this.#closing()
  }

  /**
   * Makes an option active, from a key or the pointer, and brings it into view.
   * @param {number} index @param {{ key?: boolean }} [how]  a key moved it: it shows a ring
   */
  move(index, { key = false } = {}) {
    if (index < 0 || index >= this.#options.length) return
    this.#setActive(index, key)
  }

  /** @param {import('./layer.js').Dismissal|'lost'} why */
  #close(why) {
    if (this.open) close(this.#overlay)
    this.#closing()
    this.#closed(why)
  }

  #closing() {
    this.#unfollow?.()
    this.#unfollow = null
    this.#trigger.setAttribute('aria-expanded', 'false')
    this.#trigger.removeAttribute('aria-activedescendant')
    this.#status.textContent = ''
    this.#setActive(-1, false)
  }

  /** @param {EventTarget|null} target */
  #indexOf(target) {
    const row = /** @type {Element} */ (target).closest?.('.option')
    return row ? this.#rows.indexOf(/** @type {HTMLElement} */ (row)) : -1
  }

  /** @param {number} index @param {boolean} keyed */
  #setActive(index, keyed) {
    const before = this.#rows[this.#active]
    before?.classList.remove('active')
    this.#active = index
    this.#keyed = index >= 0 && keyed
    this.#list.classList.toggle('keyed', this.#keyed)
    const row = this.#rows[index]
    // One option is selected in a single list: the active one, as APG's select-only combobox has it.
    if (!this.#multiple)
      for (const each of this.#rows) each.setAttribute('aria-selected', String(each === row))
    if (!row || !this.open) {
      this.#trigger.removeAttribute('aria-activedescendant')
      return
    }
    row.classList.add('active')
    this.#trigger.setAttribute('aria-activedescendant', row.id)
    this.#reveal(row)
  }

  /** Scrolls the list just enough to show a row. @param {HTMLElement} row */
  #reveal(row) {
    const list = this.#list.getBoundingClientRect()
    const box = row.getBoundingClientRect()
    if (box.top < list.top) this.#list.scrollTop -= list.top - box.top
    else if (box.bottom > list.bottom) this.#list.scrollTop += box.bottom - list.bottom
  }

  /** Draws every row, and the groups they fall in. */
  #draw() {
    const doc = this.#control.ownerDocument
    const options = this.#options
    const icons = options.some(option => option.icon)
    this.#list.classList.toggle('multiple', this.#multiple)
    if (this.#multiple) this.#list.setAttribute('aria-multiselectable', 'true')
    else this.#list.removeAttribute('aria-multiselectable')
    /** @type {HTMLElement[]} */
    const rows = []
    /** @type {Node[]} */
    const top = []
    /** @type {HTMLElement|null} */
    let group = null
    let groups = 0
    options.forEach((option, index) => {
      const row = el(doc, 'div', { role: 'option', id: `option-${index + 1}`, part: 'option' })
      row.className = 'option'
      if (option.disabled) row.setAttribute('aria-disabled', 'true')
      const mark = el(doc, 'span', { class: 'mark', 'aria-hidden': 'true' })
      mark.append(el(doc, 'strata-icon', { name: 'check' }))
      row.append(mark)
      if (icons)
        row.append(el(doc, 'strata-icon', { class: 'option-icon', name: option.icon ?? '' }))
      const label = el(doc, 'span', { class: 'label' })
      label.textContent = option.label
      row.append(label)
      const secondary = option.disabled && option.reason ? option.reason : option.description
      if (secondary) {
        // Read after the label as "Lognormal, median and p99": a comma only a reader hears, kept in
        // the label, since a row's parts are blocks that a name puts spaces around.
        const comma = el(doc, 'span', { class: 'comma' })
        comma.textContent = ','
        label.append(comma)
        const description = el(doc, 'span', { class: 'description', part: 'description' })
        description.textContent = secondary
        row.append(description)
      }
      rows.push(row)
      if (!option.group) {
        group = null
        top.push(row)
        return
      }
      if (option.group !== options[index - 1]?.group || !group) {
        const id = `group-${++groups}`
        group = el(doc, 'div', { role: 'group', 'aria-labelledby': id })
        const heading = el(doc, 'div', {
          role: 'presentation',
          id,
          class: 'group-label',
          part: 'group-label',
        })
        heading.textContent = option.group
        group.append(heading)
        top.push(group)
      }
      group.append(row)
    })
    this.#rows = rows
    this.#list.replaceChildren(...top)
    const empty = !options.length
    this.#list.hidden = empty
    this.#line.textContent = empty ? 'No options' : ''
    if (this.open) this.#status.textContent = this.#line.textContent
    this.#drawn = true
    this.#mark()
  }

  /** Marks the chosen rows, and every row's state in a list where several can be chosen. */
  #mark() {
    this.#rows.forEach((row, index) => {
      const chosen = this.#selected.has(this.#options[index]?.value)
      row.classList.toggle('selected', chosen)
      row.setAttribute('part', chosen ? 'option selected' : 'option')
      if (this.#multiple) {
        row.setAttribute('aria-checked', String(chosen))
        row.removeAttribute('aria-selected')
      } else row.removeAttribute('aria-checked')
    })
  }
}
