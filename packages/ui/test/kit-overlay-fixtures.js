// @ts-check
// Browser-side scenes for kit-overlays.spec.js (task 0504a): popovers and tooltips as a page
// would write them, with the scenes' own layout in a stylesheet the document adopts (no style
// attributes, for the strict CSP). Plain buttons take the theme's tokens: each engine's own
// button colours differ, and WebKit's fail contrast under a dark scheme.
import { make } from './kit-fixtures.js'

const SCENE_CSS = `
.scene { display: flex; align-items: center; gap: 12px; padding: 16px; width: max-content; background: var(--st-color-bg-surface); color: var(--st-color-text-primary); font: var(--st-type-body); }
.scene button { min-width: 32px; min-height: 28px; padding: 0 var(--st-space-4); border: var(--st-stroke-control) solid var(--st-color-border-control); border-radius: var(--st-radius-sm); background: var(--st-color-bg-surface); color: var(--st-color-text-primary); font: var(--st-type-label); }
.fields { display: grid; gap: 8px; justify-items: start; }
.roomy { flex-wrap: wrap; width: 880px; row-gap: 56px; padding-top: 64px; padding-left: 64px; }
.mid { position: fixed; left: 40px; top: 400px; }
.low { position: fixed; left: 40px; bottom: 16px; }
.stack { display: flex; flex-direction: column; }
.panel { width: 260px; height: 72px; padding: 8px; overflow: hidden; contain: paint; transform: translateX(0); background: var(--st-color-bg-subtle); }
.cover { position: relative; z-index: 1000; width: 400px; height: 240px; background: var(--st-color-bg-canvas); }
.gone { display: none; }
p { margin: 0; }
`
const SCROLLER_CSS = `
.scroll { width: 300px; height: 120px; overflow: auto; background: var(--st-color-bg-subtle); }
.lead { height: 60px; }
.spacer { height: 400px; }
`

/** Adopts the scenes' stylesheet once. */
function adopt() {
  const marked = /** @type {any} */ (document)
  if (marked.sceneSheet) return
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(SCENE_CSS)
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  marked.sceneSheet = sheet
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
 * A popover holding fields and a nested popover, between two buttons; `low` puts its trigger
 * near the bottom of the viewport.
 * @param {{ low?: boolean }} [options]
 */
export function popover({ low = false } = {}) {
  const trigger = make(
    'strata-button',
    { id: 'options', ...(low ? { class: 'low' } : {}) },
    'Options'
  )
  mount(
    make('strata-button', { id: 'before' }, 'Before'),
    trigger,
    make(
      'strata-popover',
      { for: 'options', label: 'Run options' },
      make(
        'div',
        { class: 'fields' },
        make('strata-input', { label: 'Seed', value: '42' }),
        make('p', {}, 'Runs replay exactly with the same seed.'),
        make('strata-button', { id: 'more' }, 'More'),
        make(
          'strata-popover',
          { for: 'more', label: 'More options' },
          make('strata-checkbox', {}, 'Record traces')
        )
      )
    ),
    make('strata-button', { id: 'after' }, 'After')
  )
}

/** A popover opened from a button in a clipping, transformed panel, with a layer over it. */
export function panel() {
  const stack = make(
    'div',
    { class: 'stack' },
    make(
      'div',
      { class: 'panel' },
      make('button', { id: 'panel-options', type: 'button' }, 'Options'),
      make(
        'strata-popover',
        { for: 'panel-options', label: 'Panel options' },
        make('p', {}, 'Shown over the panel and the layer under it.'),
        make('p', {}, 'Nothing clips it.')
      )
    ),
    make('div', { class: 'cover' })
  )
  mount(stack)
}

/** A popover whose trigger is slotted into a scrolling panel in another element's shadow root. */
export function scroller() {
  const host = make(
    'div',
    { id: 'scroller' },
    make('strata-button', { id: 'options' }, 'Options'),
    make(
      'strata-popover',
      { for: 'options', label: 'Run options' },
      make('p', {}, 'Follows its trigger.')
    )
  )
  const root = host.attachShadow({ mode: 'open' })
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(SCROLLER_CSS)
  root.adoptedStyleSheets = [sheet]
  root.append(
    make(
      'div',
      { class: 'scroll' },
      make('div', { class: 'lead' }),
      make('slot'),
      make('div', { class: 'spacer' })
    )
  )
  mount(host)
}

/**
 * Buttons with tooltips, one with a shortcut, disabled kit controls, and a popover, with room
 * above them for the tooltips.
 */
export function tooltips() {
  const scene = mount(
    make('button', { id: 'fit', type: 'button' }, 'Fit'),
    make('strata-tooltip', { for: 'fit' }, 'Fit to view'),
    make('button', { id: 'save', type: 'button' }, 'Save'),
    make('strata-tooltip', { for: 'save', shortcut: 'Ctrl+S' }, 'Save to file'),
    make('button', { id: 'zoom', type: 'button' }, 'Zoom'),
    make('strata-tooltip', { for: 'zoom' }, 'Zoom to selection'),
    make(
      'strata-button',
      { variant: 'primary', disabled: '', reason: 'Nothing to run yet' },
      'Run'
    ),
    make('strata-checkbox', { disabled: '', reason: 'Only while paused' }, 'Snap'),
    make('strata-button', { id: 'options' }, 'Options'),
    make(
      'strata-popover',
      { for: 'options', label: 'Options' },
      make('button', { id: 'reset', type: 'button' }, 'Reset'),
      make('strata-tooltip', { for: 'reset' }, 'Reset to defaults')
    ),
    make('span', { id: 'saved' }, 'Saved locally'),
    make('strata-tooltip', { for: 'saved' }, 'Saved 2 minutes ago'),
    make(
      'strata-segmented',
      { label: 'Mode', disabled: '', reason: 'Only while running' },
      make('option', { value: 'design' }, 'Design'),
      make('option', { value: 'run' }, 'Run')
    ),
    make('strata-button', { id: 'center' }, 'Center'),
    make('strata-tooltip', { for: 'center', shortcut: 'Ctrl+0' }, 'Center the view'),
    make(
      'strata-button',
      { id: 'back', disabled: '', reason: 'Step back needs a paused run' },
      'Back'
    ),
    make('strata-tooltip', { for: 'back', shortcut: 'Alt+B' }, 'Step back'),
    make('input', { id: 'name', 'aria-label': 'Name' }),
    make('strata-tooltip', { for: 'name' }, 'Name of the system')
  )
  scene.classList.add('roomy')
}

/**
 * A popover with many lines, from a trigger at the top, so it is clamped and scrolls; `mid` puts
 * the trigger halfway down the viewport instead.
 * @param {{ lines?: number, mid?: boolean }} [options]
 */
export function tall({ lines = 80, mid = false } = {}) {
  mount(
    make('strata-button', { id: 'options', ...(mid ? { class: 'mid' } : {}) }, 'Options'),
    make(
      'strata-popover',
      { for: 'options', label: 'Run log' },
      ...Array.from({ length: lines }, (_, i) => make('p', {}, `Event ${i + 1}`))
    )
  )
}
