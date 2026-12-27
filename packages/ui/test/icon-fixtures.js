// @ts-check
// Browser-side helpers for icons.spec.js (task 0514): a gallery of every interface icon at 16 and
// 20 px, laid out by a stylesheet the document adopts (no style attributes, for the strict CSP).
import { make } from './kit-fixtures.js'

/** The interface icons task 0514 adds, in the gallery's order. */
export const ICON_NAMES = Object.freeze([
  'check',
  'chevron-down',
  'close',
  'search',
  'info',
  'success',
  'warning',
  'danger',
])

const GALLERY_CSS = `
.icon-row { display: flex; align-items: center; gap: 12px; }
`

/** Adopts the gallery's stylesheet once. */
function adopt() {
  const marked = /** @type {any} */ (document)
  if (marked.iconSheet) return
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(GALLERY_CSS)
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  marked.iconSheet = sheet
}

/** Shows every icon at 16 px, then at 20 px, in the harness's host. */
export function gallery() {
  adopt()
  const row = (/** @type {string|null} */ size) =>
    make(
      'div',
      { class: 'icon-row' },
      ...ICON_NAMES.map(name => make('strata-icon', { name, ...(size ? { size } : {}) }))
    )
  const host = /** @type {HTMLElement} */ (document.getElementById('host'))
  host.replaceChildren(make('div', { class: 'gallery', id: 'icons' }, row(null), row('20')))
}
