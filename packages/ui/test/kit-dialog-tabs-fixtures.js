// @ts-check
// Browser-side scenes for kit-dialog-tabs.spec.js (task 0504b): dialogs, tabs and count badges as
// a page would write them, with the scenes' own layout in a stylesheet the document adopts (no
// style attributes, for the strict CSP).
import { make } from './kit-fixtures.js'

const SCENE_CSS = `
.scene { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 16px; width: 900px; background: var(--st-color-bg-surface); color: var(--st-color-text-primary); font: var(--st-type-body); }
.scene button { min-width: 32px; min-height: 28px; padding: 0 var(--st-space-4); border: var(--st-stroke-control) solid var(--st-color-border-control); border-radius: var(--st-radius-sm); background: var(--st-color-bg-surface); color: var(--st-color-text-primary); font: var(--st-type-label); }
.strip { width: 520px; }
.narrow { width: 280px; }
.hidden-owner { display: none; }
.contents { display: contents; }
.invisible { visibility: hidden; }
p { margin: 0; }
`

/** Adopts the scenes' stylesheet once. */
function adopt() {
  const marked = /** @type {any} */ (document)
  if (marked.dialogTabsSheet) return
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(SCENE_CSS)
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  marked.dialogTabsSheet = sheet
}

/**
 * Puts a scene in the harness's host, replacing what was there.
 * @param {...Node} nodes
 * @returns {HTMLElement} the scene
 */
function mount(...nodes) {
  adopt()
  const scene = make('div', { class: 'scene', id: 'scene' }, ...nodes)
  const host = /** @type {HTMLElement} */ (document.getElementById('host'))
  host.replaceChildren(scene)
  return scene
}

/**
 * Opens `dialog` from clicks on `opener`, and closes it from the given buttons. An error opening
 * it goes in `window.dialogErrors`, as a page would handle it.
 * @param {Element} opener @param {Element} dialog @param {...Element} closers
 */
function wire(opener, dialog, ...closers) {
  const d = /** @type {any} */ (dialog)
  const w = /** @type {any} */ (window)
  w.dialogErrors = []
  opener.addEventListener('click', () => {
    try {
      d.show()
    } catch (err) {
      w.dialogErrors.push(/** @type {Error} */ (err).message)
    }
  })
  for (const closer of closers) closer.addEventListener('click', () => d.close())
}

const LONG = Array.from(
  { length: 40 },
  (_, i) => `Line ${i + 1} of the change log, which runs longer than the dialog can show.`
).join(' ')

/**
 * A button behind a dialog that a page opens from "Edit name", with fields, or only long text.
 * `wrapped` puts the fields in a `display: contents` form, after an inert button and a link with no
 * href, and puts a hidden and a disabled button after the primary action.
 * @param {{ size?: 'sm'|'md'|'lg', long?: boolean, unsaved?: boolean, wrapped?: boolean }} [options]
 */
export function dialog({ size = 'md', long = false, unsaved = false, wrapped = false } = {}) {
  const opener = make('strata-button', { id: 'open' }, 'Edit name')
  const cancel = make('strata-button', { slot: 'footer' }, 'Cancel')
  const save = make('strata-button', { slot: 'primary', variant: 'primary' }, 'Save')
  const body = long
    ? [make('p', {}, LONG)]
    : [
        make('strata-input', { label: 'Name', value: 'Orders' }),
        make(
          'strata-segmented',
          { label: 'Kind', value: 'service' },
          make('option', { value: 'service' }, 'Service'),
          make('option', { value: 'queue' }, 'Queue')
        ),
        make('strata-checkbox', {}, 'Keep history'),
      ]
  const content = wrapped
    ? [
        make('div', { inert: '' }, make('button', { type: 'button' }, 'Inert')),
        make('a', {}, 'Docs'),
        make('form', { class: 'contents' }, ...body),
      ]
    : body
  const after = wrapped
    ? [
        make('button', { slot: 'primary', type: 'button', class: 'invisible' }, 'Hidden'),
        make('button', { slot: 'primary', type: 'button', disabled: '' }, 'Off'),
      ]
    : []
  const box = make(
    'strata-dialog',
    { id: 'rename', label: 'Rename system', size, ...(unsaved ? { unsaved: '' } : {}) },
    ...content,
    cancel,
    save,
    ...after
  )
  wire(opener, box, cancel, save)
  mount(make('button', { id: 'behind', type: 'button' }, 'Behind'), opener, box)
}

/** A dialog holding a popover, opened from a button inside a page's popover. */
export function nested() {
  const opener = make('strata-button', { id: 'open' }, 'Edit name')
  const close = make('strata-button', { slot: 'footer' }, 'Close')
  const box = make(
    'strata-dialog',
    { label: 'Rename system', size: 'sm' },
    make('strata-button', { id: 'more' }, 'More'),
    make('strata-popover', { for: 'more', label: 'More options' }, make('p', {}, 'Seed 42')),
    close
  )
  wire(opener, box, close)
  mount(
    make('strata-button', { id: 'actions' }, 'Actions'),
    make('strata-popover', { for: 'actions', label: 'Actions' }, opener),
    make('button', { id: 'hint', type: 'button' }, 'Hint'),
    make('strata-tooltip', { for: 'hint' }, 'What the hint says'),
    box
  )
}

/** A dialog that opens a second, sibling dialog over itself. */
export function stacked() {
  const opener = make('strata-button', { id: 'open' }, 'Edit name')
  const remove = make('strata-button', { id: 'delete' }, 'Delete system')
  const first = make(
    'strata-dialog',
    { id: 'rename', label: 'Rename system', unsaved: '' },
    make('strata-input', { label: 'Name', value: 'Orders' }),
    remove
  )
  const close = make('strata-button', { slot: 'footer' }, 'Close')
  const second = make(
    'strata-dialog',
    { id: 'confirm', label: 'Delete system?', size: 'sm' },
    make('p', {}, 'This cannot be undone.'),
    close
  )
  wire(opener, first)
  wire(remove, second, close)
  mount(opener, first, second)
}

/** A dialog owned inside a page's popover, opened from a button beside it there. */
export function owned() {
  const opener = make('strata-button', { id: 'open' }, 'Edit name')
  const close = make('strata-button', { slot: 'footer' }, 'Close')
  const box = make(
    'strata-dialog',
    { label: 'Rename system', size: 'sm' },
    make('p', {}, 'Owned'),
    close
  )
  wire(opener, box, close)
  mount(
    make('strata-button', { id: 'actions' }, 'Actions'),
    make('strata-popover', { for: 'actions', label: 'Actions' }, opener, box)
  )
}

/** A dialog opened from a button in a popover nested in another popover. */
export function deep() {
  const opener = make('strata-button', { id: 'open' }, 'Edit name')
  const close = make('strata-button', { slot: 'footer' }, 'Close')
  const box = make(
    'strata-dialog',
    { label: 'Rename system', size: 'sm' },
    make('p', {}, 'Deep'),
    close
  )
  wire(opener, box, close)
  mount(
    make('strata-button', { id: 'actions' }, 'Actions'),
    make(
      'strata-popover',
      { for: 'actions', label: 'Actions' },
      make('strata-button', { id: 'export' }, 'Export'),
      make('strata-popover', { for: 'export', label: 'Export' }, opener)
    ),
    box
  )
}

/** A dialog whose owner renders nothing. */
export function hidden() {
  const opener = make('strata-button', { id: 'open' }, 'Edit name')
  const box = make('strata-dialog', { label: 'Rename system' }, make('p', {}, 'Hidden'))
  wire(opener, box)
  mount(
    make('button', { id: 'behind', type: 'button' }, 'Behind'),
    opener,
    make('div', { class: 'hidden-owner' }, box)
  )
}

/** The dock's tabs, with panels, between two buttons; Runs has no count and Tests is over the cap. */
export function dock() {
  mount(
    make('button', { id: 'before', type: 'button' }, 'Before'),
    make(
      'strata-tabs',
      { class: 'strip', label: 'Dock', value: 'console' },
      make(
        'strata-tab',
        { value: 'runs', label: 'Runs', count: '0' },
        make('p', {}, 'No runs yet')
      ),
      make('strata-tab', { value: 'console', label: 'Console' }, make('p', {}, 'Console output')),
      make(
        'strata-tab',
        { value: 'problems', label: 'Problems', count: '3' },
        make('p', {}, 'Three problems')
      ),
      make(
        'strata-tab',
        { value: 'tests', label: 'Tests', count: '120' },
        make('p', {}, 'All tests')
      )
    ),
    make('button', { id: 'after', type: 'button' }, 'After')
  )
}

/** The top bar's mode tabs, without panels; Docs is not released yet. */
export function modes() {
  mount(
    make('button', { id: 'before', type: 'button' }, 'Before'),
    make(
      'strata-tabs',
      { class: 'strip', label: 'Mode', value: 'design', panels: 'none' },
      make('strata-tab', { value: 'design', label: 'Design' }),
      make('strata-tab', { value: 'simulate', label: 'Simulate' }),
      make('strata-tab', { value: 'docs', label: 'Docs', disabled: '', reason: 'Arrives in R1' })
    )
  )
}

/** The inspector's six tabs in a strip too narrow for them. */
export function narrow() {
  const names = ['Properties', 'State', 'Methods', 'Metrics', 'Comments', 'Links']
  mount(
    make('button', { id: 'before', type: 'button' }, 'Before'),
    make(
      'strata-tabs',
      { class: 'narrow', label: 'Inspector', value: 'properties' },
      ...names.map(name =>
        make(
          'strata-tab',
          { value: name.toLowerCase(), label: name },
          make('p', {}, `${name} panel`)
        )
      )
    )
  )
}

/** Count badges of 1, 12 and over the cap, and one of zero. */
export function badges() {
  mount(
    ...['1', '12', '120', '0'].map(count => make('strata-badge', { count, id: `badge-${count}` }))
  )
}
