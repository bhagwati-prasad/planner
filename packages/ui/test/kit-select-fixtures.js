// @ts-check
// Browser-side scenes for kit-select.spec.js (tasks 0515a to 0515d, ADR 0031), shown in the element
// harness's host and laid out by a stylesheet the document adopts (no style attributes, for the
// strict CSP).
import { make } from './kit-fixtures.js'

const SCENE_CSS = `
.sheet { display: grid; gap: 12px; padding: 48px 16px 16px; justify-items: start; }
.row { display: flex; align-items: center; gap: 8px; }
.row-label { width: 96px; font: var(--st-type-small); color: var(--st-color-text-secondary); }
`

/** Adopts the scenes' stylesheet once. */
function adopt() {
  const marked = /** @type {any} */ (document)
  if (marked.selectSheet) return
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(SCENE_CSS)
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  marked.selectSheet = sheet
}

/** @param {...Node} children */
function show(...children) {
  adopt()
  const host = /** @type {HTMLElement} */ (document.getElementById('host'))
  host.replaceChildren(...children)
}

/** @param {string} label @param {...Node} children */
const row = (label, ...children) =>
  make('div', { class: 'row' }, make('span', { class: 'row-label' }, label), ...children)

/**
 * Every icon button look: each variant at each size, then pressed, disabled, and pressed and
 * disabled; the first button has a shortcut, for a shown tooltip.
 */
export function iconButtons() {
  /** @param {string|null} variant */
  const variantRow = variant => {
    /** @param {Record<string, string>} attrs */
    const button = attrs =>
      make('strata-icon-button', {
        icon: 'search',
        label: 'Search',
        ...(variant ? { variant } : {}),
        ...attrs,
      })
    const toggles =
      variant === 'primary'
        ? []
        : [
            button({ icon: 'check', label: 'Pin', toggle: '', pressed: '' }),
            button({
              icon: 'close',
              label: 'Close panel',
              disabled: '',
              reason: 'Nothing to close',
            }),
            button({
              icon: 'check',
              label: 'Pin',
              toggle: '',
              pressed: '',
              disabled: '',
              reason: 'Nothing to pin',
            }),
          ]
    return row(
      variant ?? 'ghost',
      button({ size: 'sm' }),
      button(variant ? {} : { id: 'search', shortcut: 'Ctrl+F' }),
      button({ size: 'lg' }),
      ...toggles
    )
  }
  show(
    make(
      'div',
      { class: 'sheet', id: 'icon-buttons' },
      variantRow(null),
      variantRow('secondary'),
      variantRow('primary')
    )
  )
}

/**
 * The icon button's behaviours, in tab order: one with a shortcut, a toggle, a disabled one with a
 * shortcut, a pressed and disabled toggle, and one the page gave a tooltip of its own. Clicks that
 * reach the document are recorded in `window.clicks` by the host's id.
 */
export function iconButtonCases() {
  show(
    make(
      'div',
      { class: 'row' },
      make('strata-icon-button', {
        id: 'search',
        icon: 'search',
        label: 'Search',
        shortcut: 'Ctrl+F',
      }),
      make('strata-icon-button', { id: 'pin', icon: 'check', label: 'Pin', toggle: '' }),
      make('strata-icon-button', {
        id: 'closer',
        icon: 'close',
        label: 'Close panel',
        shortcut: 'Ctrl+Shift+E',
        disabled: '',
        reason: 'Nothing to close',
      }),
      make('strata-icon-button', {
        id: 'locked',
        icon: 'check',
        label: 'Lock',
        toggle: '',
        pressed: '',
        disabled: '',
        reason: 'Locked by the owner',
      }),
      make('strata-icon-button', {
        id: 'info',
        icon: 'info',
        label: 'Details',
        shortcut: 'Ctrl+I',
      }),
      make('strata-tooltip', { for: 'info' }, 'Show the details panel')
    )
  )
  const w = /** @type {any} */ (window)
  w.clicks = []
  if (!w.clicksRecorded)
    document.addEventListener('click', event => {
      const target = /** @type {Element} */ (event.target)
      w.clicks.push(target.id)
    })
  w.clicksRecorded = true
}

/**
 * Two ghost icon buttons, one spelled `variant="ghost"` and one by default, each the trigger of a
 * popover, and two disabled controls a page gave a label tooltip.
 */
export function triggersAndLabels() {
  show(
    make(
      'div',
      { class: 'row' },
      make('strata-icon-button', {
        id: 'explicit',
        icon: 'search',
        label: 'Explicit',
        variant: 'ghost',
      }),
      make(
        'strata-popover',
        { for: 'explicit', label: 'Explicit options' },
        make('button', {}, 'One')
      ),
      make('strata-icon-button', { id: 'implicit', icon: 'search', label: 'Implicit' }),
      make(
        'strata-popover',
        { for: 'implicit', label: 'Implicit options' },
        make('button', {}, 'Two')
      ),
      make('strata-button', { id: 'run', disabled: '', reason: 'Nothing to run yet' }, 'Run'),
      make('strata-tooltip', { for: 'run', type: 'label', shortcut: 'F5' }, 'Run'),
      make('strata-icon-button', {
        id: 'undo',
        icon: 'close',
        label: 'Undo',
        shortcut: 'Ctrl+Z',
        disabled: '',
        reason: 'Nothing to undo',
      }),
      make('strata-tooltip', { for: 'undo', type: 'label', shortcut: 'Ctrl+Z' }, 'Undo')
    )
  )
}
