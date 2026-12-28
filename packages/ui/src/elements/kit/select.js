// @ts-check
/**
 * <strata-select> (task 0515b, design system §7, ADR 0031): the WAI-ARIA select-only combobox, for
 * choosing one option, or several with `multiple`, from a short list. Closed, it is a 28 px field
 * showing the chosen option's icon and label, or the chosen labels joined in option order, or its
 * `placeholder` ("Mixed" where several values differ). Its list opens on 0504a's layer with the
 * popover's look (kit/listbox.js), while focus stays on the field.
 *
 * Nothing is chosen by accident, since each choice is a command:
 * - Closed, Enter, Space, the arrows and Alt+Down open the list at the chosen option, Home and End
 *   at the ends, and a typed key opens it and types ahead; none of them changes the value.
 * - Open, the arrows move one, Page Up and Down ten and Home and End to the ends, without wrapping,
 *   and typed keys type ahead, joined within a second.
 * - Enter, Space (unless it joins a query being typed), Alt+Up or a click choose the active option
 *   and close the list; with `multiple`, Enter, Space and a click toggle it and the list stays open.
 * - Tab chooses the active option only if a key moved to it, then lets focus move.
 * - Escape, a press outside, or the closing of a popover around it close the list unchanged.
 * - A disabled option is reached and gives its reason, but is never chosen.
 *
 * Typed keys, Backspace and Delete never reach the app's shortcuts; Escape and Tab on a closed
 * select do. A change is reported as `strata:value-changed`, after the list has closed. Options are
 * an `options` array of `{ value, label, description, icon, group, disabled, reason }`, or else
 * the `<option>` and `<optgroup>` children, with `data-icon`, `data-description` and `data-reason`.
 * A value no option has is kept and shown as it is.
 *
 *   <strata-select label="Step unit" value="event">
 *     <option value="event">Event</option>
 *     <option value="hop">Hop</option>
 *   </strata-select>
 */
import { define } from '../base.js'
import { KitControl } from './control.js'
import { Listbox, LISTBOX_CSS, normalOptions } from './listbox.js'
import { typeahead, typeaheadIndex } from './match.js'
import { tooltipFor } from './tooltip.js'
import { within } from './layer.js'
import './icon.js'

/** How far Page Up and Page Down move. */
const PAGE = 10

const SELECT_CSS = `
:host { min-width: 160px; }
.trigger { display: flex; align-items: center; gap: var(--st-space-3); width: 100%; height: var(--st-control-standard); padding: 0 var(--st-space-3) 0 var(--st-space-4); background: var(--st-color-bg-surface); border: var(--st-stroke-control) solid var(--st-color-border-control); border-radius: var(--st-radius-sm); color: var(--st-color-text-primary); font: var(--st-type-body); cursor: default; user-select: none; transition: border-color var(--st-duration-fast) var(--st-ease-standard); }
.trigger:hover, .trigger[aria-expanded="true"] { border-color: var(--st-color-border-strong); }
.value { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.placeholder .value { color: var(--st-color-text-tertiary); }
.value-icon, .chevron { color: var(--st-color-text-secondary); }
:host([disabled]) .trigger, :host([disabled]) .trigger:hover { border-color: var(--st-color-border-default); color: var(--st-color-text-tertiary); }
:host([disabled]) .value-icon, :host([disabled]) .chevron, :host([disabled]) .value { color: var(--st-color-text-tertiary); }
@media (forced-colors: active) { :host([disabled]) .trigger { border-color: GrayText; color: GrayText; } :host([disabled]) .chevron, :host([disabled]) .value-icon, :host([disabled]) .value { color: GrayText; } }
${LISTBOX_CSS}`

const SELECT_TEMPLATE = document.createElement('template')
SELECT_TEMPLATE.innerHTML =
  '<div class="trigger content" part="trigger" role="combobox" tabindex="0" aria-haspopup="listbox"><strata-icon class="value-icon" hidden></strata-icon><span class="value" part="value"></span><strata-icon class="chevron" part="chevron" name="chevron-down"></strata-icon></div>'

/**
 * The options a select's children give: `<option>`s, those in an `<optgroup>` taking its label as
 * their group.
 * @param {Element} host
 */
function fromChildren(host) {
  return [...host.querySelectorAll(':scope > option, :scope > optgroup > option')].map(child => {
    const option = /** @type {HTMLOptionElement} */ (child)
    const group = option.parentElement?.localName === 'optgroup' ? option.parentElement : null
    return {
      value: option.value,
      label: option.label || option.textContent || option.value,
      description: option.dataset.description,
      icon: option.dataset.icon,
      group: /** @type {HTMLOptGroupElement|null} */ (group)?.label,
      disabled: option.disabled || !!group?.hasAttribute('disabled'),
      reason: option.dataset.reason,
    }
  })
}

export class StrataSelect extends KitControl {
  static css = SELECT_CSS
  static template = SELECT_TEMPLATE
  static observedAttributes = [
    ...KitControl.observedAttributes,
    'label',
    'value',
    'placeholder',
    'multiple',
  ]
  static properties = [...KitControl.properties, 'options', 'value']

  /** @type {import('./listbox.js').Option[]|null} the options set as a property, which win */
  #options = null
  /** @type {string[]} the chosen values of a multiple select */
  #values = []
  /** @type {Listbox|null} */
  #list = null
  /** @type {{ query: string, at: number }|null} */
  #query = null

  /** The options, normalised: the `options` property once set, else the children. */
  get options() {
    return this.#options ?? normalOptions(fromChildren(this))
  }
  set options(options) {
    this.#options = normalOptions(options ?? [])
    if (this.isConnected) this.update()
  }

  /** Whether several options can be chosen. */
  get multiple() {
    return this.hasAttribute('multiple')
  }

  /**
   * The chosen value, `''` for none; with `multiple`, the chosen values, in option order. Setting
   * it reports nothing.
   * @returns {string|string[]}
   */
  get value() {
    if (!this.multiple) return this.getAttribute('value') ?? ''
    const order = this.options.map(option => option.value)
    const known = order.filter(value => this.#values.includes(value))
    return [...known, ...this.#values.filter(value => !order.includes(value))]
  }
  set value(value) {
    if (this.multiple || Array.isArray(value)) {
      this.#values = [...new Set((Array.isArray(value) ? value : value ? [value] : []).map(String))]
      if (this.isConnected) this.update()
    } else this.setAttribute('value', String(value ?? ''))
  }

  /** Whether its list is open. */
  get open() {
    return !!this.#list?.open
  }

  /**
   * Focuses the field and opens its list at the chosen option, as a shortcut does.
   * @example select.show() // the run bar's step unit, from Alt+U
   */
  show() {
    this.content.focus()
    if (!this.disabled && !this.open) this.#openAt(this.#chosenIndex())
  }

  /** Closes its list without a change. */
  hide() {
    this.#list?.hide()
  }

  subscribe() {
    const trigger = this.content
    this.#list ??= new Listbox({
      control: this,
      trigger,
      choose: index => this.#choose(index),
      closed: () => {
        this.#query = null
      },
    })
    this.#list.wire()
    // Focus leaving the field closes its list unchanged, as when another select opens from a
    // shortcut; focus a press puts on the list itself comes straight back.
    this.listen(trigger, 'focusout', (/** @type {FocusEvent} */ event) => {
      if (!this.#list?.holds(/** @type {Node|null} */ (event.relatedTarget))) this.hide()
    })
    // Options given as children show at once when they change, until a property replaces them.
    const watch = new MutationObserver(() => {
      if (!this.#options) this.update()
    })
    watch.observe(this, {
      childList: true,
      subtree: true,
      characterData: true,
      attributeFilter: [
        'value',
        'label',
        'disabled',
        'data-icon',
        'data-description',
        'data-reason',
      ],
    })
    this.cleanup(() => watch.disconnect())
    this.listen(trigger, 'click', () => {
      if (this.disabled) return
      if (this.open) this.hide()
      else {
        trigger.focus()
        this.#openAt(this.#chosenIndex())
      }
    })
    const list = /** @type {Listbox} */ (this.#list)
    /** @param {number} to */
    const move = to => list.move(Math.max(0, Math.min(to, this.options.length - 1)), { key: true })
    /** A key that opens the list where it says, or moves it once open. @param {() => number} at @param {() => number} by */
    const go = (at, by) => () => {
      if (this.disabled) return
      if (this.open) move(by())
      else this.#openAt(at())
    }
    const last = () => this.options.length - 1
    const opening = go(
      () => this.#chosenIndex(),
      () => list.active
    )
    this.keys(trigger, {
      // A held key acts once: its repeats are taken but change nothing.
      Enter: event => {
        if (event.repeat) return
        if (this.open) this.#choose(list.active)
        else opening()
      },
      ' ': event => this.#space(event),
      ArrowDown: go(
        () => this.#chosenIndex(),
        () => list.active + 1
      ),
      ArrowUp: go(
        () => this.#chosenIndex(),
        () => list.active - 1
      ),
      // Alt+Down opens a closed list and does nothing to an open one; Alt+Up closes an open one
      // and is taken on a closed one, where the app would read it as "up one level".
      'Alt+ArrowDown': () => {
        if (!this.open) opening()
      },
      'Alt+ArrowUp': () => {
        if (!this.open) return
        if (this.multiple) this.hide()
        else this.#choose(list.active)
      },
      Home: go(
        () => 0,
        () => 0
      ),
      End: go(last, last),
      PageDown: () => (this.open ? move(list.active + PAGE) : false),
      PageUp: () => (this.open ? move(list.active - PAGE) : false),
      Tab: () => {
        // Leaving chooses only what a key moved to, never what the pointer rests on.
        if (this.open && !this.multiple && list.keyed) this.#choose(list.active)
        this.hide()
        return false
      },
      Backspace: () => {},
      Delete: () => {},
      Printable: event => {
        this.#typeAhead(event.key)
      },
    })
    return []
  }

  update() {
    // Properties set while the element upgrades arrive before it has drawn its list.
    const list = this.#list
    if (!list) return
    const trigger = this.content
    const options = this.options
    const label = this.getAttribute('label') ?? ''
    if (label) trigger.setAttribute('aria-label', label)
    else trigger.removeAttribute('aria-label')
    list.label = label
    list.multiple = this.multiple
    list.options = options
    const chosen = this.multiple ? /** @type {string[]} */ (this.value) : [String(this.value)]
    list.selected = chosen.filter(Boolean)
    this.#showValue(options, chosen.filter(Boolean))
    this.showDisabled(trigger)
    if (this.disabled) this.hide()
  }

  /**
   * Shows the chosen option's icon and label, the chosen labels joined, a value no option has as it
   * is, or the placeholder.
   * @param {import('./listbox.js').Option[]} options @param {string[]} chosen
   */
  #showValue(options, chosen) {
    const trigger = this.content
    const text = /** @type {HTMLElement} */ (trigger.querySelector('.value'))
    const icon = /** @type {HTMLElement} */ (trigger.querySelector('.value-icon'))
    const found = chosen.map(value => options.find(option => option.value === value))
    const labels = found.map((option, i) => option?.label ?? chosen[i])
    const empty = !chosen.length
    trigger.classList.toggle('placeholder', empty)
    text.textContent = empty ? (this.getAttribute('placeholder') ?? '') : labels.join(', ')
    const single = !this.multiple && found[0]?.icon
    icon.hidden = !single
    icon.setAttribute('name', single || '')
  }

  /** The chosen option's index, the first chosen one's with `multiple`, or else the first. */
  #chosenIndex() {
    const chosen = this.multiple ? /** @type {string[]} */ (this.value) : [String(this.value)]
    const index = this.options.findIndex(option => chosen.includes(option.value))
    return index >= 0 ? index : 0
  }

  /** @param {number} index */
  #openAt(index) {
    const list = /** @type {Listbox} */ (this.#list)
    this.#query = null
    // The field's tooltips would sit over the list: they hide until hover and focus end.
    tooltipFor(this)?.dismiss()
    list.show(this.options.length ? index : -1)
  }

  /**
   * Chooses an option: with `multiple`, toggles it and keeps the list open; otherwise closes the
   * list, then reports the change. A disabled option, or none, changes nothing.
   * @param {number} index
   */
  #choose(index) {
    const option = this.options[index]
    if (!option || option.disabled) return
    if (this.multiple) {
      const values = /** @type {string[]} */ (this.value)
      this.#values = values.includes(option.value)
        ? values.filter(value => value !== option.value)
        : [...values, option.value]
      this.update()
      this.changed(this.value)
      return
    }
    const before = this.value
    this.hide()
    if (option.value === before) return
    this.setAttribute('value', option.value)
    this.changed(option.value)
  }

  /**
   * Space joins a query being typed; otherwise it opens the list, or chooses as Enter does.
   * @param {KeyboardEvent} event
   */
  #space(event) {
    if (this.disabled || event.repeat) return
    if (this.open && this.#typeAhead(' ')) return
    if (this.open) this.#choose(/** @type {Listbox} */ (this.#list).active)
    else this.#openAt(this.#chosenIndex())
  }

  /**
   * Types ahead: opens the list if it is closed, and moves to the option the query lands on.
   * @param {string} key
   * @returns {boolean} whether the key joined a query
   */
  #typeAhead(key) {
    if (this.disabled) return true
    const view = /** @type {Window} */ (this.ownerDocument.defaultView)
    // A closed list starts a fresh query, whatever was typed before it last closed.
    if (!this.open) this.#query = null
    const next = typeahead(this.#query, key, view.performance.now())
    if (!next) return false
    const list = /** @type {Listbox} */ (this.#list)
    if (!this.open) this.#openAt(this.#chosenIndex())
    this.#query = next
    const options = this.options
    const index = typeaheadIndex({
      count: options.length,
      label: i => options[i].label,
      from: list.active,
      query: next.query,
    })
    if (index >= 0) list.move(index, { key: true })
    return true
  }
}

define('strata-select', StrataSelect)
