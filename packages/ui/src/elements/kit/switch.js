// @ts-check
/**
 * <strata-switch> (design system §7, ADR 0028): a 28 x 16 px track whose 12 px thumb sits at the
 * start when off and at the end, on the accent, when on; the thumb's place says which, not only
 * its colour. It applies at once (design system §7). Space and Enter toggle it, as the WAI-ARIA
 * switch pattern allows.
 *
 *   <strata-switch checked>Snap to grid</strata-switch>
 */
import { define } from '../base.js'
import { ToggleControl } from './checkbox.js'

const SWITCH_CSS = `
:host { display: inline-flex; align-items: center; gap: var(--st-space-4); min-height: var(--st-space-8); cursor: pointer; border-radius: var(--st-radius-sm); }
:host(:focus-visible) { outline: var(--st-stroke-focus) solid var(--st-color-focus); outline-offset: var(--st-space-1); }
.track { position: relative; flex: none; width: 28px; height: 16px; border-radius: var(--st-radius-full); border: var(--st-stroke-control) solid var(--st-color-border-control); background: var(--st-color-bg-subtle); transition: background-color var(--st-duration-base) var(--st-ease-standard), border-color var(--st-duration-base) var(--st-ease-standard); }
.thumb { position: absolute; top: 50%; left: 1px; width: 12px; height: 12px; margin-top: -6px; border-radius: var(--st-radius-full); background: var(--st-color-text-secondary); transition: transform var(--st-duration-base) var(--st-ease-standard), background-color var(--st-duration-base) var(--st-ease-standard); }
:host(:hover) .track { border-color: var(--st-color-border-strong); }
:host([checked]) .track { background: var(--st-color-accent); border-color: var(--st-color-accent); }
/* The thumb travels the track's inside, less its outline, which the contrast themes widen to 2 px. */
:host([checked]) .thumb { transform: translateX(calc(14px - 2 * var(--st-stroke-control))); background: var(--st-color-text-on-accent); }
:host([disabled]) { cursor: default; color: var(--st-color-text-tertiary); }
:host([disabled]) .track, :host([disabled]:hover) .track { border-color: var(--st-color-border-default); }
:host([disabled]) .thumb { background: var(--st-color-border-default); }
@media (prefers-reduced-motion: reduce) { .track, .thumb { transition: none; } }
@media (forced-colors: active) {
  .thumb { background: CanvasText; forced-color-adjust: none; }
  :host([checked]) .track { background: Highlight; border-color: Highlight; forced-color-adjust: none; }
  :host([checked]) .thumb { background: HighlightText; }
  :host([disabled]) { color: GrayText; }
  :host([disabled]) .track { border-color: GrayText; }
  :host([disabled]) .thumb { background: GrayText; }
  :host(:focus-visible) { outline-color: Highlight; }
}
`

const SWITCH_TEMPLATE = document.createElement('template')
SWITCH_TEMPLATE.innerHTML =
  '<span class="track content" part="track"><span class="thumb" part="thumb"></span></span><span class="label" part="label"><slot></slot></span>'

export class StrataSwitch extends ToggleControl {
  static css = SWITCH_CSS
  static template = SWITCH_TEMPLATE
  static role = 'switch'
  static toggleKeys = [' ', 'Enter']
}

define('strata-switch', StrataSwitch)
