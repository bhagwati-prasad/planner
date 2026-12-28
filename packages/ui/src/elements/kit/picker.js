// @ts-check
/**
 * What a select-only combobox does with its list (task 0515c, ADR 0031), shared by <strata-select>
 * and a unit input's unit. It draws the shared listbox (kit/listbox.js) in the control's own shadow
 * root and keeps focus on the combobox. Nothing is chosen by accident:
 * - Closed, Enter, Space, the arrows and Alt+Down open the list at the chosen option, Home and End
 *   at the ends, and a typed key opens it and types ahead; none of them changes anything.
 * - Open, the arrows move one, Page Up and Down ten and Home and End to the ends, without wrapping,
 *   and typed keys type ahead, joined within a second.
 * - Enter, Space (unless it joins a query being typed), Alt+Up or a click choose the active
 *   option; with `multiple`, Alt+Up only closes.
 * - Tab chooses the active option only if a key moved to it, then lets focus move.
 * - Escape, a press outside, the closing of an overlay around it, or focus leaving the combobox
 *   close the list unchanged.
 * - Held keys act once. Typed keys, Backspace, Delete and Alt+Up never reach the app's shortcuts;
 *   Escape and Tab on a closed list do.
 */
import { Listbox } from './listbox.js'
import { typeahead, typeaheadIndex } from './match.js'
import { tooltipFor } from './tooltip.js'

/** How far Page Up and Page Down move. */
const PAGE = 10

export class Picker {
  /** The list it opens. */
  list
  /** @type {import('./control.js').KitControl} */
  #control
  /** @type {HTMLElement} */
  #trigger
  /** @type {() => import('./listbox.js').Option[]} */
  #options
  /** @type {() => number} */
  #chosen
  /** @type {(index: number) => void} */
  #choose
  /** @type {() => boolean} */
  #multiple
  /** @type {() => boolean} */
  #enabled
  /** @type {{ query: string, at: number }|null} */
  #query = null

  /**
   * Draws the list, empty, in the control's shadow root.
   * @param {object} options
   * @param {import('./control.js').KitControl} options.control  the element whose root holds it
   * @param {HTMLElement} options.trigger  the combobox
   * @param {() => import('./listbox.js').Option[]} options.options  the options, as drawn
   * @param {() => number} options.chosen  the option the list opens at
   * @param {(index: number) => void} options.choose  chooses an option, a disabled one included,
   *   which it refuses; a single choice closes the list itself, before it reports
   * @param {() => boolean} [options.multiple]  several can be chosen
   * @param {() => boolean} [options.enabled]  it opens at all: by default while the control is
   *   not disabled
   * @param {import('./place.js').Align} [options.align]  'start', or 'end' for a unit's list
   * @example new Picker({ control: this, trigger, options: () => this.options, chosen, choose })
   */
  constructor({
    control,
    trigger,
    options,
    chosen,
    choose,
    multiple = () => false,
    enabled = () => !control.disabled,
    align = 'start',
  }) {
    this.#control = control
    this.#trigger = trigger
    this.#options = options
    this.#chosen = chosen
    this.#choose = choose
    this.#multiple = multiple
    this.#enabled = enabled
    this.list = new Listbox({
      control,
      trigger,
      choose,
      closed: () => {
        this.#query = null
      },
      align,
    })
  }

  /** Whether the list is open. */
  get open() {
    return this.list.open
  }

  /** Opens the list at an option, its field's tooltips hidden while it is open. @param {number} index */
  show(index) {
    this.#query = null
    // The field's tooltips would sit over the list: they hide until hover and focus end.
    tooltipFor(this.#control)?.dismiss()
    this.list.show(this.#options().length ? index : -1)
  }

  /** Closes the list without a change. */
  hide() {
    this.list.hide()
  }

  /** Listens to the combobox and the list until the control leaves the page. */
  wire() {
    const control = this.#control
    const trigger = this.#trigger
    const list = this.list
    list.wire()
    // Focus leaving the field closes its list unchanged, as when another select opens from a
    // shortcut; focus a press puts on the list itself comes straight back.
    control.listen(trigger, 'focusout', (/** @type {FocusEvent} */ event) => {
      if (!list.holds(/** @type {Node|null} */ (event.relatedTarget))) this.hide()
    })
    control.listen(trigger, 'click', () => {
      if (!this.#enabled()) return
      if (this.open) this.hide()
      else {
        trigger.focus()
        this.show(this.#chosen())
      }
    })
    /** @param {number} to */
    const move = to =>
      list.move(Math.max(0, Math.min(to, this.#options().length - 1)), { key: true })
    /**
     * A key that opens the list where it says, or moves it once open.
     * @param {() => number} at @param {() => number} by
     */
    const go = (at, by) => () => {
      if (!this.#enabled()) return
      if (this.open) move(by())
      else this.show(at())
    }
    const last = () => this.#options().length - 1
    const opening = go(this.#chosen, () => list.active)
    control.keys(trigger, {
      // A held key acts once: its repeats are taken but change nothing.
      Enter: event => {
        if (event.repeat) return
        if (this.open) this.#choose(list.active)
        else opening()
      },
      ' ': event => this.#space(event),
      ArrowDown: go(this.#chosen, () => list.active + 1),
      ArrowUp: go(this.#chosen, () => list.active - 1),
      // Alt+Down opens a closed list and does nothing to an open one; Alt+Up closes an open one
      // and is taken on a closed one, where the app would read it as "up one level".
      'Alt+ArrowDown': () => {
        if (!this.open) opening()
      },
      'Alt+ArrowUp': () => {
        if (!this.open) return
        if (this.#multiple()) this.hide()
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
        if (this.open && !this.#multiple() && list.keyed) this.#choose(list.active)
        this.hide()
        return false
      },
      Backspace: () => {},
      Delete: () => {},
      Printable: event => {
        this.#typeAhead(event.key)
      },
    })
  }

  /**
   * Space joins a query being typed; otherwise it opens the list, or chooses as Enter does.
   * @param {KeyboardEvent} event
   */
  #space(event) {
    if (!this.#enabled() || event.repeat) return
    if (this.open && this.#typeAhead(' ')) return
    if (this.open) this.#choose(this.list.active)
    else this.show(this.#chosen())
  }

  /**
   * Types ahead: opens the list if it is closed, and moves to the option the query lands on.
   * @param {string} key
   * @returns {boolean} whether the key joined a query
   */
  #typeAhead(key) {
    if (!this.#enabled()) return true
    const view = /** @type {Window} */ (this.#control.ownerDocument.defaultView)
    // A closed list starts a fresh query, whatever was typed before it last closed.
    if (!this.open) this.#query = null
    const next = typeahead(this.#query, key, view.performance.now())
    if (!next) return false
    if (!this.open) this.show(this.#chosen())
    this.#query = next
    const options = this.#options()
    const index = typeaheadIndex({
      count: options.length,
      label: i => options[i].label,
      from: this.list.active,
      query: next.query,
    })
    if (index >= 0) this.list.move(index, { key: true })
    return true
  }
}
