# 0029 Overlays in the top layer, placed by the kit, with tooltips in their anchors' trees

Status: Accepted
Date: 2026-12-23

## Context and problem

Task 0504a builds the kit's overlay machinery and its first two overlays, `strata-popover` and `strata-tooltip` (design system §7). The layering rule it sets binds every later overlay:
- 0504b's dialog;
- 0504c's menus and toasts;
- 0515's listbox;
- 0513's popover, which holds 0515's select.

Design system §3 gives overlays z-index layers (`--st-z-dropdown` 200 to `--st-z-tooltip` 600), but nothing uses them. The shell's ad-hoc overlays use 40 to 70, inside strata-app's shadow root (`menu.js`, `palette.js`, `app.js`).

§7 leaves the rest open:
- the popover's placement, size, focus and role;
- the tooltip's "inverted colours", which have no tokens;
- the tooltip's behaviour beyond a 500 ms hover delay;
- how a tooltip describes an anchor that sits inside a kit control's shadow root.

ADR 0028 put a disabled control's reason in its `title` "until tooltips exist".

Research for this ADR probed Chromium under the harness's strict CSP. Firefox 142 and WebKit could not run here, so their support comes from MDN's browser-compat-data and the specs. The probes found:
- **The top layer escapes clipping.** A `popover="manual"` element inside a kit control's shadow root, in a panel with `transform`, `overflow: hidden` and `contain: paint`, renders at its own coordinates and above the panel's siblings. A `position: fixed` element with a z-index does neither.
- **z-index does nothing in the top layer.** The latest shown overlay is on top.
- **`popover="auto"` is unsafe for the kit.** Showing or clicking another popover, a toast or tooltip included, closes it.
- **`showModal()` makes everything outside the dialog inert,** top-layer popovers included. A popover inside the dialog's tree stays live.
- **IDREFs do not cross shadow roots,** and neither Playwright 1.56.1 nor axe 4.14.1 reads ARIA element reflection (axe does: see the amendment below). `aria-describedby` within one tree works in all three engines, in Playwright and in axe.
- **CSS anchor positioning won't do.** Firefox 142 lacks it, and it does not resolve across shadow trees.
- **A document listener cannot see scrolls inside shadow roots,** and moving an element to a body-level host loses its focus, its event path and its StrataElement state.

## Decision drivers

- Overlays must escape clipping panels, as 0504a's test requires, and work across the shadow roots every kit control has.
- They must work the same in Chromium 141, Firefox 142 and Playwright's WebKit, and be testable with Playwright and axe as they are.
- The strict CSP of eng §16: positions go in an element's own stylesheet, never a style attribute.
- WCAG 1.4.13 (tooltips hoverable, dismissible, persistent), 4.5:1 text, 7:1 in the contrast themes, and design system §10's forced colours.
- No new dependency (no Floating UI) and no runtime library.

## Considered options

1. **The top layer, with overlays kept in their owners' trees**, as the table below gives it.
2. **One overlay host on `<body>` with §3's `--st-z-*` tokens**, overlays moved into it while open, and dialogs made modal with `inert` on the rest of the page.

### The proposals

| Question | Proposal | Main alternative |
| --- | --- | --- |
| Layering | Every non-modal overlay (popover, tooltip, menu, listbox, toast region) is a `popover="manual"` surface in its owner's shadow root, shown with `showPopover()`, so it renders in the top layer without moving. A modal dialog is a `<dialog>` shown with `showModal()`. No overlay uses `popover="auto"`, `"hint"`, `popovertarget` or `interestfor`, whose dismissal, focus order and support differ by engine. | One body-level host with the z tokens: the overlay moves there while open, which loses its focus, its events and its state, and breaks every IDREF. |
| `kit/layer.js` | One stack of open overlays. **Escape:** a capture-phase document `keydown` listener, active only while an overlay is open and not during IME composition. It closes the topmost overlay and takes the key, so the app's shortcuts and the browser's close watcher never see it. **Pointer-down outside**, found through `composedPath()`, closes every overlay above the innermost one that holds the pointer; a trigger counts as inside its own overlay. **Focus return:** it saves the deep active element through shadow roots and restores it itself, since `hidePopover()` does not move focus. **Lost owners:** it closes an overlay whose owner leaves the page or renders no box. **Modals:** opening a modal dialog closes the transient overlays outside it. | `popover="auto"` light dismiss, which closes a popover when a toast is clicked. |
| §3's Layers table | Its overlay rows become the order the layer keeps, since the top layer ignores z-index: an overlay opened from another is above it. The `--st-z-*` tokens stay for in-page layers: canvas overlays, panels, sticky headers. | Keep the fixed numbers, which put a dropdown (200) opened from a dialog (400) beneath it. |
| Toasts over a modal dialog | While a modal dialog is open, toasts show in that dialog's tree, so they stay live (0504c chooses how: moving the region, or one outlet per dialog). | Toasts that cannot be used while a dialog is open. |
| Placement (`kit/place.js`) | A pure function, tested in Node. It takes the anchor rect, a 0 × 0 rect for a pointer, the overlay's size, the viewport, a side, an alignment, a gap and an 8 px margin (`--st-space-4`). It returns the position, the side chosen and the maximum size. **Flip** when the preferred side lacks room and the other has more. **Shift** along the edge to stay 8 px inside. **Clamp** when neither side fits: take the roomier side, cap the height and let the surface scroll. The layer measures after `showPopover()` in the same task, before paint, and writes rounded px to the overlay's own stylesheet. It places again on resize, on a ResizeObserver for anchor and overlay, and on scroll of each scroll container between the anchor and the page, found by walking parents and hosts. | CSS anchor positioning, missing in Firefox 142 and blind across shadow trees; it can come later as an enhancement. |
| Popover look | Below its anchor, aligned to its start, 4 px away (`--st-space-2`), with no arrow. Padding 12 px (`--st-space-5`); width fits its content up to 400 px. `--st-color-bg-raised`, `--st-radius-lg`, `--st-elevation-1`, and a new `--st-color-border-raised` for elevation 1's border: border-subtle in light, border-default in dark and the contrast themes, as §3 says. The UA's popover styles are reset. It fades in over `--st-duration-base` with `@starting-style`, and closes at once; there is no motion under reduced motion. | An 8 × 4 px arrow for small triggers. |
| Popover focus and role | **Focus:** on open, to the `autofocus` element, else the first tabbable one, else the surface. The popover follows its trigger in the same tree (`<strata-popover for="id">`), so Tab from its end reaches the element after the trigger and Shift+Tab from its start reaches the trigger. It closes when focus leaves it and the overlays inside it, without moving focus. Escape and a pointer-down outside close it and return focus to the trigger. **Role:** `role="dialog"` without `aria-modal`, named by `label` or by `aria-labelledby` to a heading in its tree. **Trigger:** `aria-haspopup="dialog"` and `aria-expanded` on the trigger's focusable part; `aria-controls` only where trigger and popover share a root. | Trap focus inside, which makes it a dialog. |
| Tooltip colours | Three semantic theme tokens, so the "inverted" colours follow the theme. The rule: the fill is each theme's text-primary, the text its surface, the secondary text the other theme's text-secondary. | Component tokens that alias text-primary as a fill, against §3's tiers, with the shortcut in the text's colour. |
| Tooltip look | `--st-type-small` (12/16 px). The shortcut sits in `text-inverse-secondary`, 8 px after the text, on one line, in the shell's display form (⌘ on a Mac), without keycaps. Padding 4 × 8 px, so one line is 24 px. `max-width: 280px` (§7). `--st-radius-sm`, which joins §3's sm row. `--st-elevation-1`, with no border: the fill reaches 10.93:1 against any surface. A transparent hairline outline gives it an edge in forced colours. 4 px from its anchor, above it by default. It fades in over `--st-duration-fast`, with no motion under reduced motion. | `--st-radius-md`. |
| Tooltip behaviour | One tooltip at a time, timed with `StrataElement.later()`. **Show:** after a mouse or pen has rested 500 ms on the anchor, or at once on `:focus-visible` focus. **Stay:** while the anchor or the tooltip is hovered, or the anchor focused, with no timeout. **Hide:** 100 ms after none holds, at once on blur, and on pointer-down on an enabled anchor until the pointer leaves. **Escape:** the layer takes it first and hides the tooltip only, without moving focus, so an open popover, a dialog or the canvas's "Escape goes up a level" sees only the next Escape. **Neighbours:** moving from a shown tooltip's anchor to another shows the new one at once, as does a hover within 300 ms of one hiding. **Touch:** decided by `pointerType`, not `(pointer: coarse)`. Hover never starts the timer; a tap on a disabled control shows its reason; enabled anchors show none on touch in R0, since long press is the context menu (§8). Nothing in a tooltip is interactive. | `popover="hint"` with native Escape and dismissal, which Firefox 142 and WebKit lack. |
| Tooltip wiring | The tooltip is a `strata-tooltip` in its anchor's own tree, `role="tooltip"`, `popover="manual"`, with an id unique in that tree. It exists, hidden, whenever there is text, so the anchor's `aria-describedby` always resolves. Kit controls put it in their shadow root beside the focusable part; pages write `<strata-tooltip for="id">` beside their own anchors. Where the host takes the focus and role (checkbox, switch), the tooltip is `aria-hidden` and the host carries `aria-description` with the same text, so it stays out of the host's name. | `aria-description` on every anchor, with the bubble anywhere: one code path, but an ARIA 1.3 attribute with uneven screen-reader support. |
| Disabled reasons | A disabled control's reason becomes its tooltip and accessible description. The shortcut stays, as §7's "Step back needs a paused run" implies. No `title`: beside `aria-describedby` it describes nothing and draws a second, native tooltip. A title the page gave a control stays, and the kit then shows no tooltip of its own with the same text. | Keep the title as well. |

#### Tooltip tokens

| Token | Light | Dark | Contrast light | Contrast dark |
| --- | --- | --- | --- | --- |
| `--st-color-bg-inverse` | `{basalt-900}` #1B1F25 | #E6E9EE | `{basalt-950}` #13161A | `{basalt-0}` #FFFFFF |
| `--st-color-text-inverse` | `{basalt-0}` | `{basalt-900}` | `{basalt-0}` | `{basalt-950}` |
| `--st-color-text-inverse-secondary` | #AEB6C2 | `{basalt-600}` #4F5866 | `{basalt-100}` #E4E7EC | `{basalt-800}` #2A3038 |
| Text on the fill | 16.54:1 | 13.59:1 | 18.14:1 | 18.14:1 |
| Shortcut on the fill | 8.09:1 | 5.91:1 | 14.64:1 | 13.31:1 |

A prototype with these values on a real `strata-button`, shown as a `popover="manual"` tooltip, passed axe 4.14.1 with no violations in all four themes.

## Decision outcome

Chosen option: 1, as the table gives it, decided by the human on 2026-12-26. The human also approved rewriting the two 0503 assertions that check a disabled reason as a title.

## Consequences

- Good: overlays escape any panel, nest through the flat tree, stay where their owner puts them, and keep their focus, events, state and IDREFs. Playwright and axe can check them as they are.
- Good: one stack decides Escape and outside clicks for every overlay, so 0504b, 0504c, 0515 and 0513 build on it rather than each writing their own.
- Good: tooltips describe their anchors in every engine, and a disabled reason reaches keyboard, pointer and touch users, which a title did not.
- Bad: the layer, not the browser, owns Escape, outside clicks and focus return, which is code to keep. Exit transitions are left out, because `overlay` is Chromium-only.
- Bad: four new tokens (`--st-color-border-raised` and the three inverse colours), and §3's Layers table changes meaning for overlays.
- Bad: rewriting two passing 0503 assertions that check a disabled reason as a title, which the human approves with 0504a.
- Follow-up tasks: 0504a adds the tokens, `kit/layer.js`, `kit/place.js`, the popover and the tooltip, and updates §3, §7 and §10. 0504b's dialog uses `showModal()` on the layer and wraps Tab itself. 0504c settles how toasts reach a modal dialog. Firefox and WebKit are checked first by 0504a's CI run.

## Pros and cons of the options

### Option 1: the top layer, overlays in their owners' trees

- Good, because the browser escapes clipping and stacks by open order, which is what nested overlays need, in all three engines.
- Good, because nothing moves, so focus, events, StrataElement state and same-tree IDREFs survive.
- Bad, because `showModal()` makes overlays outside a dialog inert, so toasts over a dialog need care (0504c).

### Option 2: a body-level host with the z tokens

- Good, because §3's table applies as written, and toasts stay live over a dialog by construction.
- Bad, because escaping clipping means moving overlays to the host. That loses focus and the event path, restarts the StrataElement lifecycle, drops the owner's styles, and breaks every IDREF, so descriptions would need copied text.
- Bad, because `moveBefore`, which keeps state across a move, is missing in Firefox 142 and WebKit, and nested overlays still need open-order z-indices above their parent's.

## Amendments

- 2026-12-27, [ADR 0031](0031-select-combobox-unit-dropdown-and-icon-button.md):
  - axe 4.14.1 does read ARIA element reflection: its `getIdrefsValue` tries the reflected property, then ElementInternals. Playwright 1.56.1 still reads neither, so the rule that every relation stays in one shadow root stands.
  - An icon button's own tooltip shows its label and shortcut and describes nothing (`type="label"`). The label is the button's name, and its description carries the shortcut, or the reason and the shortcut when it is disabled. Every other tooltip stays its anchor's description.
