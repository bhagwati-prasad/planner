# 0031 Select, combobox and unit dropdown on one listbox overlay, and an icon button that owns its tooltip

Status: Accepted
Date: 2026-12-27

## Context and problem

Task 0515 adds the kit's choosers and its icon-only button:
- `strata-select` and `strata-combobox`: single, multiple and searchable, with type-ahead and options that can carry an icon and secondary text, "in 0504a's popover";
- the unit dropdown of 0503's `strata-unit-input`, "when alternatives exist (ms, s, min)";
- `strata-icon-button`: ghost or secondary, square, "active toggles on accent-subtle", with 0514's icons and 0504a's tooltip.

Design system §7 gives each one line. Everything else is open: the ARIA pattern and focus model, the option data, keys, type-ahead and commit timing, the popup's size, the unit list and what a unit choice does, and an icon button's name, tooltip and pressed state.

The task also conflicts with the docs in four places:
- `strata-popover` is a dialog that takes focus ([ADR 0029](0029-overlays-in-the-top-layer.md));
- §7 allows only ghost or secondary icon buttons, but makes the run bar's Play primary;
- an accent-subtle fill alone cannot show a state (§10);
- a label plus a tooltip that is always the description says the label twice (ADR 0029).

Research for this ADR probed two Chromium builds under the harness's strict CSP: Chrome for Testing 141, which Playwright 1.56.1 pins, and the local Chromium 158. It read the WAI-ARIA APG, ARIA, HTML and MDN sources from git, browser-compat-data 8.1.14 and the source of axe-core 4.14.1. Firefox 142 and WebKit 26 could not run here, so their support comes from those sources. The probes found:

- **One shadow root works; nothing across roots does.**
  - With the combobox, listbox and options in one root, `aria-activedescendant` and `aria-controls` resolve in the accessibility tree, axe and Playwright. That holds with the listbox in the top layer too.
  - An IDREF to a light-DOM listbox fails axe (critical). One into a nested element's root silently points at its host.
  - Element reflection reaches outward only, Reference Target is missing in all three CI engines, and Playwright 1.56.1 reads neither reflection nor ElementInternals.
  - **axe 4.14.1 does read reflection**, which corrects ADR 0029. Its combobox-popup exemption still needs an `aria-controls` attribute.
- **`strata-popover` cannot hold a combobox's list.**
  - It is `role="dialog"` and writes `aria-haspopup="dialog"` on its trigger.
  - `show()` always moves focus, and the popover closes when focus goes back to an input outside it.
  - Its 12 px padding suits content, not rows.
  - `follow()` cannot make an overlay as wide as its anchor.
- **Focus.**
  - `showPopover()` leaves focus where it is.
  - `preventDefault()` on `mousedown` keeps focus off a pressed option, since focus is mousedown's default action in every engine.
  - Safari does not focus a clicked `<button>`, but does focus an element with `tabindex`.
- **axe on listboxes.**
  - A separator or a bare line of text inside a listbox is critical.
  - A button inside an option is nested-interactive (serious).
  - An option named by `aria-labelledby` fails label-content-name-mismatch, which is serious and in the kit's tags.
  - Plain content passes, and so does a ", " hidden with `font-size: 0`, as tabs use.
- **Native selects.**
  - A closed `<select>` changes value on the arrows on Linux, and opens on macOS.
  - Its picker belongs to the OS, cannot take tokens, and paints into screenshots.
  - `appearance: base-select` is Chromium-only, and the layer's Escape closed a popover while its picker stayed open.
- **Type-ahead.**
  - APG's select-only example clears its query after 500 ms.
  - Chromium's native select clears after about 1 s: keys 900 ms apart joined, keys 1,100 ms apart started again.
  - Playwright 1.56.1's `page.clock` fakes both `performance.now()` and `Event.timeStamp`.
- **Icon buttons.**
  - An icon-only `strata-button` has no name (button-name, critical).
  - A tooltip on a button named "Undo" describes it as "Undo Ctrl+Z", since Chromium does not drop the repetition.
  - `aria-labelledby` pointing at the tooltip puts the shortcut into the name.
- **Contrast.**
  - `accent-subtle` is 1.04 to 1.59:1 against the surface, raised and canvas fills.
  - `--st-color-focus` equals `--st-color-accent` in all four themes, and `--st-stroke-control` equals `--st-stroke-focus` (2 px) in the contrast themes.
  - `border-control` on `bg-raised` in dark is 2.83:1.
- **Units.**
  - The facade exports no list of display units.
  - In coarse units the field shows 1 ms in hours as "0".
  - Stepping rounds in the display unit: 2,000 ms shown in minutes, plus one, stores 61,999.9999998 ms.
- **Placement.** `follow()` measures with `--st-overlay-max-height: none`. A maximum height written as `min()` of that variable is therefore invalid while measuring, and a long list would be placed as if it were at full length.

## Decision drivers

- What later tasks build on without changing this API:
  - 0513's kind select inside a popover;
  - 0508's enums, Mixed and stale values, a component picker over 500 nodes, and unit rows whose choice is view state;
  - 0510's step unit select with disabled reasons, and the run bar's icon buttons;
  - 0504c's and 0504d's matcher and row look;
  - 0505's top bar.
- One owner for Escape and presses: the layer (ADRs 0029 and 0030).
- The same behaviour in Chromium 141, Firefox 142 and WebKit, testable with Playwright and axe as they are.
- WCAG 2.2 AA (1.4.1, 1.4.11, 2.5.3, 4.1.2), 7:1 in the contrast themes, forced colours, reduced motion and the strict CSP (eng §16).
- §9's "shortcuts never fire while typing".
- Eng §8's canonical values, and eng §11's arrays in properties, view state only, and virtualisation over 200 rows.
- strata-ui is 173.6 of 220 KB, and 0504c, 0504d, 0504e, 0513 and 0505 still have to fit (eng §15).

## Considered options

1. **The proposals below.**
   - One listbox overlay on 0504a's layer, shared by the select, the combobox and the unit dropdown.
   - Focus stays on the control, as the APG select-only and editable comboboxes keep it.
   - An icon button that owns its tooltip.
2. **A SelectPanel.**
   - A trigger with `aria-haspopup="dialog"` opens `strata-popover`, holding a filter field and a listbox. That is literally "in 0504a's popover".
   - A native `<select>` is the unit dropdown.

### The proposals

#### The listbox overlay, shared by all three choosers

| Question | Proposal | Main alternative |
| --- | --- | --- |
| Where it lives | A `popover="manual"` wrapper in the control's own shadow root, holding `role="listbox"`. It opens and closes through the layer's `open()` and `close()`, and `follow()` places it. Escape, presses, nesting in a popover or dialog, and lost anchors then work as ADR 0029 has them. It takes the popover's look, not its role, focus rule or padding. So "in 0504a's popover" reads as "on 0504a's layer, looking like its popover", which §3 already lists among the overlays as a listbox. An internal controller, `kit/listbox.js`, draws it. It is not a custom element, since IDREFs could not reach into that element's own root. | A SelectPanel in `strata-popover`. Or `show({ focus: false, role })` added to the popover, which changes 0504a's tested contract. |
| Focus and relations | DOM focus never leaves the control. The trigger is a `div` with `role="combobox"` and `tabindex="0"`, and the control focuses it itself on a pointer open. `aria-activedescendant` is set while open, and `aria-controls` and `aria-expanded` are always present. Every relation is an IDREF attribute in the one root: no reflection, ElementInternals or Reference Target. A `mousedown` on an option or a group label is prevented, but not one on the listbox's own scrollbar. A choice commits on `click`. The listbox has `tabindex="-1"`, so no engine makes it a scroller tab stop. | Roving DOM focus into the options. It loses the combobox's name and value announcements, and an editable combobox may not use it. |
| Size and placement | Below the trigger, aligned to its start, 4 px away; `place.js` flips, shifts and clamps it. The unit dropdown aligns to the end. `follow()` also writes `--st-overlay-anchor-width` in both its writes, which popovers and tooltips ignore. The wrapper has `min-width: var(--st-overlay-anchor-width)` and `max-width: min(400px, var(--st-overlay-max-width))`. The **listbox** caps itself at 10.5 rows plus padding. The wrapper is a flex column with the layer's maximum height, so measuring never sees an uncapped list. The control reveals the active option by setting `scrollTop`, as tabs' `#reveal` does. Rows are drawn when the list first opens, and kept until the options change. | A second sheet and observer per control for the width. Or `scrollIntoView`, probed only in Chromium. |
| Look | `--st-color-bg-raised`, a hairline in `--st-color-border-raised`, `--st-radius-lg` and `--st-elevation-1`. It fades in over `--st-duration-base` with `@starting-style` and closes at once; nothing moves under reduced motion. `popover.js` exports these declarations as `RAISED_CSS`. Padding is 4 px (`--st-space-2`), and rows take `--st-radius-sm`. | The popover's 12 px padding. |
| Rows | `--st-control-standard` high (28 px; density raises it), padding 0 8 px, gap 6 px, `--st-type-body`. The columns, in order: a 16 px mark column, always kept so labels line up; a 16 px icon in `text-secondary`, when any option has one; the label in `text-primary`; and the description at the end in `--st-type-small` `text-secondary`, which truncates first. `OPTION_CSS` is exported for 0504c's menu rows. | Descriptions on a second line, in 44 px rows. |
| Row states | **Active:** one highlight, `--st-color-bg-subtle`, which the pointer or the keys move. Once a key has moved it in this opening, it also gets a 2 px focus ring drawn **inset**, since an active descendant never matches `:focus-visible` (6.33 / 5.50 / 10.91 / 8.87:1 on bg-subtle). **Selected:** `--st-color-accent-subtle`, plus a `check` in `accent` in the mark column (6.27 / 5.97 / 10.80 / 7.23:1); the check is the cue that is not colour. **Multiple:** the mark is a 16 px box, drawn as the checkbox draws it and outlined in `border-strong` (7.19 / 4.90 / 18.14 / 16.54:1 on raised), since `border-control` is 2.83:1 there in dark. **Disabled:** label, icon and reason in `text-tertiary`, never chosen. **Forced colours:** selected and checked rows take `Highlight` with `HighlightText`, the ring is `Highlight`, and disabled rows are `GrayText`. | Separate hover and keyboard highlights, as APG's examples have them. Or a leading accent bar. |
| Option names | From the content, label first. The description, or the reason when disabled, follows a ", " hidden with `font-size: 0` (ADR 0030's tab rule), so an option reads "Lognormal, median and p99". Icons are decorative, nothing interactive sits in an option, and no option uses `aria-labelledby`. | The description `aria-hidden` and referenced by the option's own `aria-describedby`. The name is cleaner, but screen readers speak option descriptions unevenly. |
| Groups | Consecutive options with the same `group` form a `role="group"`. It is named by `aria-labelledby` from a `role="presentation"` label: 24 px, `--st-type-label`, `text-secondary`. Groups after the first draw a hairline in `border-subtle`. No separators. | No groups until 0505. |
| Status | "No options", "No matches" and the cap note are a `part="status"` line in the popup, outside the listbox. They are copied to an always-present, visually hidden `role="status"` in the control's root. With no matches the listbox is `hidden`. | Text inside the listbox, which axe fails as critical. |

#### Options, values and keys, shared

| Question | Proposal | Main alternative |
| --- | --- | --- |
| Option data | `{ value, label, description?, icon?, group?, disabled?, reason? }`, with string values; `icon` is a sprite name. The `options` property is a pre-upgrade property and, once set, the source of truth. Until then the control reads `<option>` and `<optgroup label>` children with `data-icon`, `data-description` and `data-reason`, watching them as segmented does. The getter returns the same array either way. Of two equal values, the first wins. `shortcut` and `keywords` are reserved field names. | Children only, with a property later. Or a `<strata-option>` element, which is heavy per row and has nothing to slot. |
| Values | **Single:** a `value` attribute and property, `''` for none, reflected on commit. **Multiple:** `value` is a `string[]` property only, in option order. Setting `value` reports nothing. A value that no option has is kept and shown raw, with nothing selected; it is never dropped. Mixed is `value=""` with `placeholder="Mixed"`. `strata:value-changed { value }` fires on a user commit that changes the value. It fires **after** the list has closed, so an owner may re-render or remove the control in its handler. | A `values` property for multiple. Or a `mixed` attribute. |
| Disabled options | Reachable by the arrows, type-ahead and the pointer, with `aria-disabled`, and never chosen: Enter, Space and a click do nothing, and the list stays open. The reason replaces the description, visibly and in the name. No tooltip, since an active descendant never takes focus. | A tooltip anchored to the active row and shown from code, which needs new tooltip API. |
| Re-rendering | Rows are rebuilt only when the normalised options change. Focus, the open state, the query and the active option are kept; the active option is found by value, else by a clamped index. Setting `value` while open moves only the check. Becoming disabled closes the list, and disconnecting closes it and releases its listeners. | Rebuilding on every set. |
| Long lists | `strata-select` is for short lists: every R0 enum has 2 to 6 options, and the documented limit is 200. `strata-combobox` draws at most 50 matches, as the palette does, with "Showing 50 of 312. Type to narrow the list." Virtualisation waits for 0504d's `rows.js`. | Virtualising now. Or a cap of 100 or 200. |
| Type-ahead (`kit/match.js`) | A pure module tested in Node, which 0504c's menus and 0504d's tree reuse. `fold()` removes case and accents (NFD, `\p{M}`, `toLowerCase()`). Matching is by prefix. A query of one character, or of one character repeated, cycles from the item after the current one. A longer query searches from the current item. Both wrap, and disabled items count. With no match nothing moves, and the query stays. Space joins a query only while one is being typed. `typeaheadIndex({ count, label, from, query })` takes an accessor, so windowed rows work. The element reads `view.performance.now()` in its `keydown` handler and sets no timers. **`TYPEAHEAD_TIMEOUT` is 1000 ms**, the native select's. | 500 ms, as in APG's example. |
| Keys the kit sees | `KitControl.keys()` gains three additive things. `Alt+` names are tried when Alt is the only modifier. A `Printable` handler is called for one code point with no Ctrl, Meta or Alt, outside composition. A handler that returns `false` leaves the key alone, for Tab and the caret keys. The select takes every printable key, plus Backspace and Delete as no-ops, since the app's typing guard does not see a `div` as a field. Escape on a closed select still reaches the canvas. | A wildcard handler. Or widening the app's guard to `role=combobox`. |

#### `strata-select`

| Question | Proposal | Main alternative |
| --- | --- | --- |
| What it is | The APG select-only combobox, single or `multiple`. | — |
| API | **Attributes:** `label` (`aria-label` on the trigger and the listbox), `value`, `placeholder`, `multiple`, `disabled` and `reason`. **Properties:** `options` and `value`. **Getters:** `open` and `focusPart` (the trigger). **Methods:** `show()` focuses the trigger and opens it on the selected option, which 0510's Alt+U calls; `hide()` closes it without change. **Parts:** `trigger`, `value`, `chevron`, `popup`, `listbox`, `option`, `description`, `group-label` and `status`. **Reserved:** `variant="ghost"` (0510's toolbar), `error`, `readonly`, `clearable`. | `showPicker()`, after `HTMLSelectElement`. |
| Closed look | ADR 0028's field: 28 px from `--st-control-standard`, with no `size` attribute, since fields have none. `bg-surface`, `border-control` at `--st-stroke-control` and `--st-radius-sm`; hover and open turn the border `border-strong`. The kit's outset ring on `:focus-visible`, and `--st-type-body`. At least 160 px wide, and its owner can size it. The value is the selected option's icon and label, cut with an ellipsis. The placeholder is `text-tertiary` (5.31 / 5.60 / 10.13 / 12.19:1). A 16 px `chevron-down` in `text-secondary` does not rotate. Disabled: `border-default`, tertiary text and chevron, and `GrayText` in forced colours. **Multiple** shows the chosen labels joined by ", " in option order, cut with an ellipsis; the accessible value is the whole list. | A secondary-button look in `--st-type-label`. Or "3 selected", or chips once 0504e exists. |
| Keys, closed | Enter, Space, Down, Up and Alt+Down open on the selected option, else the first. Home and End open at the ends. A printable key opens the list and starts type-ahead, and **never commits while closed**, since each commit is a command (0508). Backspace and Delete are taken and do nothing. Escape, Tab, and Ctrl or Meta keys are not taken. | A native select's letters and arrows changing the value. |
| Keys, open | Down and Up move by one and stop at the ends; Home and End go to the ends; PageDown and PageUp move 10. Printable keys type ahead. Space joins a query being typed, and otherwise acts as Enter. Enter commits and closes, or in multiple mode toggles and stays open. Alt+Up commits and closes; in multiple mode it closes. **Tab and Shift+Tab commit the active option only if a key moved it during this opening**, then close and let focus move. Escape closes through the layer without change, and focus stays. | APG exactly, where Tab and blur always commit the active option. |
| Pointer | A press on the trigger toggles the list. A click on an enabled option commits it and closes, or toggles it in multiple mode. These close it without change: a press outside, the closing of a popover around it (`'parent'`), a modal opening, and a lost anchor. | APG's "blur commits". |
| ARIA | **Single:** `aria-selected="true"` on the active option, as APG's select-only example and native selects have it, while the check marks the committed value. **Multiple:** `aria-multiselectable="true"`, with `aria-checked` on every option and no `aria-selected`; that is APG's convention when the indicator is a check box. The trigger's text is its value, and the chevron and icon are `aria-hidden`. | `aria-selected` for both. |
| Tooltips | A page tooltip `for` the select describes the trigger and receives its reason, as on every control. Opening the list dismisses the trigger's tooltips, both its own reason tooltip and the page's. It does so through a new public `dismiss()` on `strata-tooltip`, which is the Escape path. They stay hidden until hover and focus end. | Leave them, so the first Escape closes the list and the second the tooltip. |

#### `strata-combobox`

| Question | Proposal | Main alternative |
| --- | --- | --- |
| What it is | "Searchable" means this: the APG editable combobox, an `<input role="combobox" aria-autocomplete="list">` in 0503's field. It uses automatic selection, so the first enabled match is active as the user types. It is single only, and its value must be one of its options. Reserved for R1 and later: `multiple`, `free` text, owner-side filtering (`filter="none"` with `strata:query-changed`) and `loading`. | A combobox with `multiple` now, which has no APG pattern and needs chips outside the input. |
| API and look | As the select's, minus `multiple`, with `focusPart` the input. The input shows the chosen label, or the raw value. A 16 px chevron toggles the full list; it is `aria-hidden` and not a tab stop. No search icon and no clear button: an owner that needs to clear offers a "None" option. The ring is the field's `:focus-within` ring. | A clear button now. |
| Filtering | A folded substring of the label. Within groups, label-prefix matches come first, and the order is otherwise kept. The matched characters are drawn in a semibold `<mark>`, which is §7's palette rule. Filtering starts once the text is edited, so an unedited open shows every option. Groups with no match are hidden. | Fuzzy scoring now. Instead, 0505 moves `fuzzyScore` from `palette.js` into `match.js`, with ranges. |
| Keys | Typing, Backspace and Delete edit, open and filter. Home, End, Left and Right move the caret and are never taken (APG). Down opens on the selected option, else the first match; Alt+Down opens with none active; Up opens on the last. Once open, Down and Up stop at the ends, and PageDown and PageUp move 10. Enter and Alt+Up accept the active option, close, and show its label. Tab accepts an option a key moved to, else an exact folded label, else puts the label back; focus moves on. Escape, blur and a press outside close and put the chosen label back. A closed Escape with edited text puts the label back, and otherwise reaches the page. | Wrapping, as APG's example does. Or manual selection, where Enter needs an arrow first. |

#### The unit dropdown

| Question | Proposal | Main alternative |
| --- | --- | --- |
| What it is | The unit input's existing `.unit` span, which is the input's description, is wrapped in `<div part="unit-trigger">`. With two or more units, the wrapper becomes a `role="combobox"` with `tabindex="0"`, named "<label> unit", with a 16 px chevron. It drives the shared listbox in the unit input's own root, with the select's single-mode keys. Otherwise it stays plain text, exactly as today. It is a second tab stop, after the number. A disabled field shows plain text, so it has one stop and one reason. | A nested `strata-select`, which adds a root and a second "ms" text that 0503's strict `getByText('ms')` may clash with. A native `<select>`, whose picker, keys and look differ by OS and cannot take tokens. No tab stop, opened with Alt+Down from the number. |
| Which units | `kit/units.js` holds `DISPLAY_UNITS`. **Duration:** ms, s, min, h and d. **Size:** B, KB, MB, GB and TB, decimal (eng §8). **Rate:** /s, /min and /h, joined to the field's noun. **Bandwidth:** bps, kbps, Mbps and Gbps. **None:** percent, simTime, timestamp and money. Factors come from `unitFactor()`, that is from the facade's `parseQuantity`, and a Node test proves each unit parses with a rising factor. A `units` attribute of space-separated tokens replaces the list, and `units=""` means none. Tokens the parser cannot read are dropped. The field's own `unit` is always offered, in factor order. `strata-slider` sets `units=""` on its field. | A facade `units(quantity)` export with help metadata, which is new public API. Or the dropdown opt-in only, which leaves 0503's baselines unchanged. |
| What choosing does | It **re-expresses** the stored value: 2,000 ms becomes "2" beside "s", and `value` stays 2000. The control sets its own `unit` attribute and fires `strata:unit-changed { unit }`, which bubbles and is composed, so owners keep the unit as view state. It never fires `strata:value-changed`, so no command, undo step or run-only change follows. An uncommitted edit commits first, in the old unit, when focus moves to the trigger. Refused text and its message stay, and a bare number typed next is read in the new unit. Each unit's option shows the value in that unit as its description ("min, 0.033333"). | Reinterpreting the number (2,000 s), which changes the model. |
| Precision and stepping | `NUMBER` adds `maximumSignificantDigits: 3` and `roundingPriority: 'morePrecision'`, so a value that is not zero never shows "0": 1 ms in hours reads "0.000000278". Any value that already shows three or more significant digits is unchanged. Stepping moves `from + units × factor` in canonical units, so 2,000 ms shown in minutes, plus one, stores 62,000. That is a bug today, and a red test comes first. | Keep the format and offer only the units that show the value exactly, so the list changes with the value. |
| Look and focus | 24 px high (`--st-control-compact`), which fits inside the 28 px field even with 2 px borders and meets §10's minimum target. About 40 px wide, in `--st-type-label` and `text-secondary` since it is now a control, with padding 0 2 px 0 4 px. Hover turns the text and chevron `text-primary`, with no fill that would share the field's radius. The field's right padding drops to 2 px. The field rings only while the input is focused (`.field:has(input:focus-visible)` in the unit input's CSS), and the trigger draws an inset ring, so one ring shows at a time. | A `text-tertiary` trigger. Or a hover fill at `calc(radius-sm - space-1)`. |

#### `strata-icon-button`

| Question | Proposal | Main alternative |
| --- | --- | --- |
| API | **Attributes:** `icon`; a **required** `label`; `shortcut`, in the tooltip's syntax and shown as ⌘ on a Mac; `variant`, which is `ghost` (the default), `secondary` or `primary`; `size` `sm`, `md` (the default) or `lg`, giving squares of 24, 28 and 32 px with a 16 px icon; and `toggle`, `pressed`, `disabled` and `reason`. **`focusPart`** is the inner `<button>`, where popovers and 0504c's menus write `aria-haspopup` and `aria-expanded`. It extends `StrataButton`, whose CSS is exported as `BUTTON_CSS`, so disabled clicks are swallowed. Changing `icon` or `label` updates the same button, so focus stays (0510's Play and Pause). `icon-size="20"` is reserved for 0505. No new sprite names. | `primary` left to 0510, with Play as a `strata-button`. |
| Name, tooltip and description | **Name:** `label`, as `aria-label` on the inner button, equal to the tooltip's visible text (WCAG 2.5.3). **Tooltip:** the button owns a `strata-tooltip` in its root, showing the label and shortcut, in a new **`type="label"`** mode that is `aria-hidden` and describes nothing. **Description:** a `hidden` span in the button's root, referenced by `aria-describedby`. It holds the shortcut alone in display form, or "reason, shortcut" when disabled, so a reader hears "Undo, button, Ctrl+Z". **Reason:** `KitControl` gains an `ownTooltip` hook, so `showDisabled()` routes the reason there and keeps the shortcut, with no second tooltip. A page tooltip given to the button replaces its own. No `aria-keyshortcuts`. **Missing label:** nothing is thrown, since attributes arrive in any order. The JSDoc marks `label` required, and every gallery's axe run catches a missing one (button-name, critical). | Keep ADR 0029 as it is and accept "Undo, Undo Ctrl+Z". Or `aria-description` on the button. |
| Toggles | With `toggle`, `aria-pressed` is always present, "true" or "false". A click, Enter or Space flips `pressed`, reflects it, then reports `strata:value-changed { value }`. The label never changes with the state, and a toggle never opens a popup (APG). | One `pressed="true\|false"` attribute. |
| Pressed look | An `accent-subtle` fill and the icon in `accent` (6.27 / 5.97 / 10.80 / 7.23:1). Also a **2 px accent mark**: an `::after` border, inset 4 px from the sides and 2 px above the bottom edge. The mark is the cue that is not colour, and it matches the tabs' underline. **Pressed and disabled:** the variant's rest fill, a `text-tertiary` icon and a `border-default` mark. **Expanded** (an open popover or menu): ghost's pressed `bg-subtle`. **Forced colours:** pressed is `Highlight` with `HighlightText`, with the mark in `HighlightText`; disabled is `GrayText`. | An accent outline at `--st-stroke-control`, which looks like the focus ring: focus is the accent colour in all four themes, and 2 px in the contrast ones. Or the fill alone, against §10. |

### Open questions for the human

1. **The popup.** Read "in 0504a's popover" as "on 0504a's layer, looking like its popover". Recommended: yes.
2. **Select and combobox.** `strata-select` is select-only, single or multiple. `strata-combobox` is the searchable single picker, whose value is one of its options, capped at 50 matches. Recommended: yes, with combobox `multiple` and free text reserved.
3. **Options.** They come from an `options` property, or from `<option>` and `<optgroup>` children. Recommended: both, with the property winning.
4. **Option text.** An option's description, and a disabled option's reason, are visible and part of its name after a hidden comma. Recommended: yes, rather than `aria-describedby`.
5. **Commits.** A single choice commits at once; Tab commits only an option a key moved to; a press outside cancels; each toggle in a multiple select commits. Recommended: yes.
6. **Type-ahead timeout.** Recommended: 1000 ms.
7. **Unit dropdown.** It is a trigger on the unit's own text, in the unit input's root, and a second tab stop. Recommended: yes.
8. **Units.** They come from a kit table, with a `units` override. A choice re-expresses the value and fires `strata:unit-changed`, the number keeps three significant digits, and stepping happens in canonical units. Recommended: yes.
9. **Icon button tooltip.** The tooltip is the button's label, not its description, and the description is the shortcut or the reason. Recommended: yes, which amends ADR 0029.
10. **Pressed toggles.** A pressed toggle shows a 2 px accent mark as well as the accent-subtle fill. Recommended: the mark.
11. **Variants.** `primary` icon buttons now, for Play; the select's `ghost` variant with 0510. Recommended: yes.

## Decision outcome

Chosen option: 1, as the tables give it, with the open questions answered as recommended and 0515 split into 0515a to 0515d, decided by the human on 2026-12-27.

## Consequences

- Good: one listbox overlay serves the select, the combobox and the unit dropdown on ADR 0029's layer, with one owner for Escape and presses. It nests in 0513's popover and 0504b's dialog without changes to either. 0504c's menus and 0504d's tree share its matcher and row look.
- Good: every relation stays in one shadow root, so what Playwright and axe check is what users get, in all three engines.
- Good: 0508 gets Mixed and stale values, and unit choices that issue no command. 0510 gets `show()`, disabled reasons that are both shown and read, and icon buttons whose tooltip keeps its shortcut.
- Good: no new tokens.
- Bad: kit modules change, additively:
  - `control.js`: `keys()` gains `Alt+` names, `Printable` and `false`; `showDisabled()` gains `ownTooltip`;
  - `layer.js`: `follow()` writes `--st-overlay-anchor-width`;
  - `tooltip.js`: `type="label"` and `dismiss()`;
  - `popover.js` exports `RAISED_CSS`, and `button.js` exports `BUTTON_CSS`;
  - `unit-input.js` gains the dropdown, the formatter and the stepping fix, and `slider.js` opts out.

  0503's and 0504a's tests must keep passing.
- Bad: design system §7, §9 and §10 change:
  - **§7's `strata-icon-button` row:**
    - ghost or secondary, and primary only for Play;
    - 24, 28 or 32 px squares;
    - a required label, which is also its tooltip;
    - a pressed toggle shows accent-subtle with an accent mark.
  - **§7's `strata-select`, `strata-combobox` row:**
    - on 0504a's overlay layer, with the popover's look;
    - 28 px rows, with a check marking the choice;
    - a disabled option shows its reason;
    - type-ahead clears after 1 s;
    - the combobox finds one option by typing.
  - **§7's control states:** new bullets for option rows (active, selected, disabled) and pressed icon buttons. The forced-colours bullet adds the selected option and the pressed toggle.
  - **§7's unit input paragraph:** which units each quantity offers; a choice re-expresses the stored value; the unit is the field's second tab stop.
  - **§7's run bar:** "step unit menu" becomes "step unit select".
  - **§9** gains a note: a select takes typed keys, Backspace and Delete, and Escape on a closed one reaches the canvas.
  - **§10** gains two inset rings, for the keyboard-active option and the unit trigger. Its tooltip sentence changes: an icon button's tooltip is its name, and the description carries the shortcut.
  - **§3** does not change, since its Layers section already lists listboxes among the overlays.
  - **The spec** does not change, since no section describes these controls.
  - **ADR 0029** gains a note: axe 4.14.1 does read ARIA reflection and Playwright 1.56.1 does not, so its one-root rule stands.
- Bad: 0503's four approved `strata-unit-input` baselines change, because Timeout and Payload gain dropdowns.
  - The slider's four baselines and the icons' four stay as they are.
  - The human approves the changed baselines and the new ones from candidates.
  - A unit field now has two tab stops, which 0508's grid and 0512's script must expect.
- Bad: new text for eng §22's catalogue later: "No options", "No matches", "Showing 50 of N. Type to narrow the list." and "<label> unit".
- Bad: an estimated 12 to 17 KB of the roughly 46 KB left, and the combobox stops at 50 matches until virtualisation.
- Follow-up tasks:
  - 0510 adds the select's ghost variant, the run-bar glyphs, and more than one shortcut per tooltip;
  - 0505 adds 20 px icons, and moves the palette's scorer into `match.js`;
  - 0508 adds `readonly`, `error`, a Mixed unit input, a "best unit" helper, and component icons in options;
  - R1 adds the combobox's `multiple`, free text and owner-side filtering;
  - virtualised rows follow 0504d's `rows.js`.
- Noted, not decided here: VoiceOver with WebKit has a history of flaky `aria-activedescendant` in shadow DOM, which CI's checks cannot see. Firefox and WebKit are checked first by 0515's CI run.

## Pros and cons of the options

### Option 1: one listbox overlay, focus kept on the control

- Good, because it follows APG's select-only and editable comboboxes, whose key tables can be tested row by row, and it keeps every IDREF in one root.
- Good, because the layer already does what the list needs, and the popover's contract stays as 0504a tested it.
- Bad, because the kit must handle scrolling, the active option's ring and type-ahead itself, which the browser would handle with roving focus. VoiceOver support is unverified.

### Option 2: a SelectPanel and a native unit select

- Good, because it is literally "in 0504a's popover", it gives a searchable multiple for free, and the native select needs no overlay code.
- Bad, because focus leaves the control, the trigger is no longer a combobox with a value, Escape takes two presses, and an editable combobox cannot live in it at all.
- Bad, because the native picker's keys, look and screenshots differ by OS and engine, and it takes no tokens.

## Amendments

- 2026-12-28, task 0515b's review, confirmed by the human on 2026-12-28. Each closes a gap the tables leave:
  - **Forced colours.** The keyboard ring on a chosen option, whose row is Highlight, is HighlightText, so focus stays visible (§10). A chosen option that is disabled is GrayText with Canvas text, as a disabled checked box is.
  - **Active and chosen.** An active option that is also chosen takes the active fill, `--st-color-bg-subtle`; its check or box marks it chosen.
  - **Groups.** The first ungrouped option after a group is set apart by a hairline under the group.
  - **Width.** A list is as wide as its field, but never wider than the room the layer gives it.
  - **Keys.**
    - A list closes, unchanged, when focus leaves its field, as when another select opens from a shortcut.
    - Alt+Up on a closed select is taken and does nothing, since the app reads it as "up one level".
    - Alt+Down on an open list does nothing.
    - Held Enter and Space act once.
  - **Documents.** An overlay belongs to the document it opened in until it closes, even if its element moves to another.

