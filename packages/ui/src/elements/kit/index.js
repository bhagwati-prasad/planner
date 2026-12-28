// @ts-check
/**
 * The UI kit's controls (task 0503, design system §7, ADR 0028), each defined once as a custom
 * element that works on its own: <strata-button>, <strata-input>, <strata-unit-input>,
 * <strata-checkbox>, <strata-switch>, <strata-segmented> and <strata-slider>, and its overlays
 * (task 0504a, ADR 0029): <strata-popover> and <strata-tooltip>; and <strata-dialog>, <strata-tabs>
 * and <strata-badge> (task 0504b, ADR 0030); <strata-icon> with the interface sprite (task 0514); <strata-icon-button> (task 0515a, ADR 0031); <strata-select> on the shared listbox, with the type-ahead matcher (task 0515b, ADR 0031); and the unit input's dropdown, with its units (task 0515c).
 */
export { KitControl, CONTROL_CSS } from './control.js'
export { StrataButton } from './button.js'
export * from './input.js'
export * from './unit-input.js'
export * from './checkbox.js'
export * from './switch.js'
export * from './segmented.js'
export * from './slider.js'
export * from './popover.js'
export * from './tooltip.js'
export * from './badge.js'
export * from './tab.js'
export * from './tabs.js'
export * from './dialog.js'
export * from './icon.js'
export { ICONS } from './icons.js'
export * from './icon-button.js'
export * from './select.js'
export * from './match.js'
export * from './units.js'
