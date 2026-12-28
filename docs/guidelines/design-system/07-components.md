# 7. Components

Every component is a `strata-*` custom element styled only with tokens. The table covers the general kit; domain-specific components follow in more detail.

## General components

| Element | Variants and sizes | Key rules |
| --- | --- | --- |
| `strata-button` | Primary (accent fill), secondary (surface, control border), ghost, danger; 24, 28 or 32 px high | Label is a verb ("Run scenario"); icon-only buttons need an accessible label and a tooltip; danger only for irreversible actions |
| `strata-icon-button` | Ghost or secondary, and primary only for the run bar's Play; 24, 28 or 32 px squares with a 16 px icon | A required label, which is its accessible name and its tooltip, with the shortcut; its description is the shortcut, or the reason and the shortcut when disabled. Toggles use `aria-pressed`; pressed shows accent-subtle, an accent icon and a 2 px accent mark near the bottom edge ([ADR 0031](../../adr/0031-select-combobox-unit-dropdown-and-icon-button.md)) |
| `strata-input` | Text, number, search | 28 px; unit suffix inside on the right in tertiary text; invalid state shows danger border and message below |
| `strata-select`, `strata-combobox` | Select: single or multiple; combobox: searchable, single | A 28 px field showing the chosen option's icon and label and a chevron. The list is on the overlay layer with the popover's look and 4 px padding, while focus stays on the control. 28 px rows, a check marking the choice (a box when multiple); options show icon and secondary text where useful, and a disabled option shows its reason. Type-ahead matches by prefix and clears after 1 s; nothing commits while the list is closed, and Tab commits only an option a key moved to. The combobox filters by substring and shows at most 50 matches ([ADR 0031](../../adr/0031-select-combobox-unit-dropdown-and-icon-button.md)) |
| `strata-checkbox`, `strata-switch` | Standard | Switch applies immediately; checkbox needs a Save or Apply |
| `strata-segmented` | 2–5 options | For modes and views, such as Logical, Deployment, Data flow |
| `strata-slider` | Continuous or stepped | Paired with an input for exact values |
| `strata-tabs` | Underline | 2 px accent underline on the active tab over a hairline divider; no pill tabs. Labels text-secondary, text-primary on hover, semibold when selected; 0 12 px padding, filling the strip's height (32 px by default). One tab stop; arrows move and wrap. Panels show at once, so selecting follows focus, except panel-less mode tabs, which select on Enter or Space. A strip that overflows scrolls sideways ([ADR 0030](../../adr/0030-dialog-tabs-and-count-badge.md)) |
| `strata-tree` | Project tree, outline view | Arrow-key navigation, type-ahead, stratum swatch per system |
| `strata-table` | Standard, compact | 32 or 28 px rows; sticky header; right-aligned tabular numbers; virtualised over 200 rows; no zebra stripes |
| `strata-badge`, `strata-chip`, `strata-tag` | Count, status, tag | Count badges are 16 px neutral pills (text-secondary on bg-subtle), `99+` above 99 and hidden at zero; a tab with one is named "Problems, 3". Status chips always include an icon |
| `strata-tooltip` | Standard | Inverted colours (`--st-color-bg-inverse`), 12 px text, 280 px max, 4 px above its anchor; 500 ms delay on hover and none on keyboard focus, at once between neighbours; stays while hovered or focused, hides 100 ms after, and on Escape; shows the shortcut; its anchor's accessible description ([ADR 0029](../../adr/0029-overlays-in-the-top-layer.md)) |
| `strata-menu` | Context, dropdown | 28 px items with icon, label and shortcut; destructive items last, separated |
| `strata-popover` | Anchored | Elevation 1, lg radius, 12 px padding, 400 px max, 4 px below its trigger and flipped above when there is no room; a non-modal dialog that takes focus and closes on Escape, an outside click or when focus leaves it, giving focus back to its trigger; nests ([ADR 0029](../../adr/0029-overlays-in-the-top-layer.md)) |
| `strata-dialog` | 480, 640, 800 px | Title, body, right-aligned footer with the primary action rightmost; xl radius, elevation 2, 24 px padding, a body that scrolls, and the scrim behind. Modal: Tab cycles inside it, keys stay inside it, and focus returns to its opener. Escape closes it; with unsaved changes, Escape asks "Discard unsaved changes?" in the footer and never discards. No close button in R0, and a press on the backdrop does nothing ([ADR 0030](../../adr/0030-dialog-tabs-and-count-badge.md)) |
| `strata-toast` | Info, success, warning, error | Bottom right, 360 px, three at most; closes after 5 s except errors; includes Undo after destructive actions |
| `strata-empty` | Panel, canvas, full page | Title, one sentence, one primary action |
| `strata-skeleton`, `strata-progress` | Inline, bar | Skeletons for content over 300 ms; progress bars for runs and exports |
| `strata-avatar` | 20, 24, 32 px | Identity colour and initials; presence ring in R4 |

## Control states and looks

These follow [ADR 0028](../../adr/0028-control-visuals-and-tokens-for-the-kit.md); its table gives the contrast of each.

- **Sizes.** Buttons take `size` sm, md or lg: 24, 28 (default) or 32 px (`--st-control-large`). Touch density raises every control to 36 px.
- **Focus.** A 2 px `--st-color-focus` ring with a 2 px offset on `:focus-visible`, on the page around the control, never on its fill.
- **Hover and pressed.** Primary: `--st-color-accent-hover`, pressed the same. Secondary: hover border `--st-color-border-strong`, pressed fill `--st-color-bg-subtle`. Ghost: hover and pressed fill `--st-color-bg-subtle`. Danger: fill `--st-color-danger-text`, hover `--st-color-danger-hover`, label `--st-color-text-on-accent`. Transitions take `--st-duration-fast`.
- **Disabled.** `aria-disabled`, never the native `disabled`, so the control stays focusable and gives its reason (a `reason` attribute: its tooltip and accessible description, never a `title`). The label turns `--st-color-text-tertiary` and the outline `--st-color-border-default`, and so does a fill that shows state, such as a checked box, a switch that is on or a slider's fill, so a disabled control does not look active; no opacity. Activation is ignored.
- **Fields.** `--st-color-bg-surface` fill, `--st-color-border-control` outline at `--st-stroke-control`, `--st-radius-sm`; hover border `--st-color-border-strong`. Invalid: a `--st-color-danger-text` border and message below, with the danger icon.
- **Checkbox.** A 16 px box in a 24 px hit area, `--st-radius-sm`. Checked: accent fill with a 2 px check mark in `--st-color-text-on-accent`; mixed: the same with a dash. Space toggles.
- **Switch.** A 28 x 16 px track, `--st-radius-full`, with a 12 px thumb: off, a subtle track and a `--st-color-text-secondary` thumb at the start; on, an accent track and a `--st-color-text-on-accent` thumb at the end. The thumb moves over `--st-duration-base`, at once under reduced motion. Space and Enter toggle.
- **Segmented control.** A `--st-color-bg-subtle` track, `--st-radius-md`, 2 px padding; segments `--st-radius-sm`. The selected segment has an accent-subtle fill and an accent label at weight 600. It is a radio group: Tab enters at the selected segment, and the arrows move and select.
- **Slider.** A 2 px `--st-color-border-control` track filled to the value in accent, and a 12 px thumb with a surface fill and a 2 px accent ring; stepped sliders show 1 x 6 px ticks. Arrows move one step, Shift+Arrow and Page Up or Down ten, Home and End the ends. It carries a unit input for exact values.
- **Option rows.** The active option, moved by the pointer or the keys, has a `--st-color-bg-subtle` fill, and once a key has moved it an inset focus ring. The selected option has an `--st-color-accent-subtle` fill and an accent check, and takes the active fill while it is active; in a multiple list each option has a 16 px box outlined in `--st-color-border-strong`. A disabled option's label, icon and reason are `--st-color-text-tertiary`, and it is never chosen ([ADR 0031](../../adr/0031-select-combobox-unit-dropdown-and-icon-button.md)).
- **Pressed icon buttons.** An `--st-color-accent-subtle` fill, the icon in `--st-color-accent`, and a 2 px accent mark inset 4 px from the sides and 2 px above the bottom edge, the cue that is not colour. Pressed and disabled: the variant's rest fill, a tertiary icon and a `--st-color-border-default` mark ([ADR 0031](../../adr/0031-select-combobox-unit-dropdown-and-icon-button.md)).
- **Keys.** A control keeps the keys it handles from the app's shortcuts. A held toggle key toggles once, and keys that confirm text being composed are left to the composition.
- **Forced colours.** In `forced-colors` mode, focus rings use `Highlight`; a checked box, a switch that is on, the selected segment, a slider's fill, a selected or checked option and a pressed icon button use `Highlight` with `HighlightText`, a keyboard ring on a selected option is `HighlightText`; and disabled controls use `GrayText` (§10).

## Property grid (`strata-property-grid`)

The inspector's main surface, and the most-used component after the canvas.

- Two columns: label (40%) and value (60%). Rows are 28 px, or 24 px in compact density. Groups from the manifest collapse, with title-sm headings.
- A 12 px gutter left of each value shows its source:

| Marker | Meaning | Interaction |
| --- | --- | --- |
| None | Default value | Editable |
| Accent dot | Overridden | Click the dot to reset to the default |
| Warning dot | Changed for this run only | Row menu offers Keep in model or Discard |
| Sigma glyph | Rolled up from inside a system | Read-only; tooltip names the rule, such as "Critical path through 7 components" |
| Link glyph | Comes from a referenced system | Read-only; "Open source system" action |

- Hovering a row reveals Reset and Comment actions. Commenting on a row anchors the thread to that property.
- When several nodes are selected, differing values show "Mixed" and editing sets them all.
- Validation messages appear under the row in danger colours and never in a dialog.

## Unit input (`strata-unit-input`)

Numbers are always entered with a unit. The unit sits inside the field and becomes a dropdown when alternatives exist (ms, s, min). Typing `2s` into a millisecond field converts it to 2,000 ms: the field shows `2,000` beside `ms` and stores 2000. A bare number takes the field's unit, and Up and Down step it by 1 in that unit, Shift by 10. The stored value is always canonical (Engineering Guidelines §8).

The units offered: duration ms, s, min, h and d; size B, KB, MB, GB and TB, decimal; rate /s, /min and /h; bandwidth bps, kbps, Mbps and Gbps; none for percentages, times and money. A `units` attribute overrides the list. The unit is the field's second tab stop, named "Timeout unit" for a Timeout field. Choosing a unit re-expresses the stored value: 2,000 ms becomes `2` beside `s` and still stores 2000, so only the view changes, never the model. Numbers keep at least three significant digits, so a value that is not zero never shows `0`, and stepping moves whole display units in canonical units ([ADR 0031](../../adr/0031-select-combobox-unit-dropdown-and-icon-button.md)).

## Distribution input (`strata-distribution-input`)

- **Collapsed:** a sentence plus a 64 x 16 px curve, for example "Lognormal, median 5 ms, p99 40 ms".
- **Expanded (popover):** a kind selector, parameter fields with units, and a 240 x 80 px density plot with p50, p95 and p99 markers.
- **Constant values** collapse to a plain unit input.

## Metric tile (`strata-metric`)

A value in 20/28 px semibold tabular figures, its unit in small secondary text, a label, and a 120 x 24 px sparkline. The delta against a baseline run takes status colour only when it crosses an SLO.

## Trace waterfall (`strata-trace`)

- Rows are 24 px; span bars are 12 px high with 2 px radius.
- Bar colour: Basalt 400 for normal, warning for slower than the SLO, danger for errors.
- Indentation is 12 px per nesting level. A stratum tick marks where the trace enters a component's inner system.
- Hovering a span highlights its node and connection on the canvas; clicking selects them.
- The time axis picks µs, ms or s automatically.

## Comment thread (`strata-thread`)

- Header: avatar, author name, relative time (absolute on hover), and type chip.
- Body: sanitised Markdown with mentions and entity links.
- Actions: Reply, Resolve, and a Convert menu (to ADR, ticket, risk or test).
- A "Changed since this comment" info callout lists what changed; old values are struck through in tertiary text and new values are in primary text.

## Ticket card (`strata-ticket-card`)

A 272 px card with a 6 px radius. It shows the key in mono, a title of up to two lines, then type, priority, points, link count and assignee. The left edge carries a 3 px stratum band for the system the ticket belongs to.

## Command palette (`strata-command-palette`)

Opens with Mod+K. It is 640 px wide and placed 20% from the top, with a 16 px input. Result rows are 36 px, with an icon, a label and the shortcut on the right. Results are grouped into Actions, Components, Systems, Docs and Tickets. Matched characters are shown in semibold rather than in colour.

## Run control bar (`strata-run-controls`)

A 40 px bar across the top of the canvas, visible in every mode. From left to right:

| Group | Controls |
| --- | --- |
| Run | Play/Pause toggle, Stop, Restart, Run to end |
| Step | Step back, count field (default 1), step unit select (Event, Hop, Followed hop, Method call, Time), Step forward, Step into, Step out |
| Speed | Segmented control: 0.1×, 1×, 10×, Max |
| Scope | Chip showing the current scope, such as "Selection, 4 components"; click to change |
| Status | Run state and simulated time, such as "Paused at t = 31.204 s" |

- Controls are 28 px icon buttons whose tooltips include their shortcuts. Play is the only filled (primary) button.
- Disabled controls stay visible and give the reason in their tooltip, for example "Step back needs a paused run".
- When a paused run has changes, Play becomes a split button labelled "Resume with changes", with "Replay from here" and "Restart with changes" in its menu. Options that don't suit the kind of change are disabled with a reason.
- A "3 run-only changes" chip appears beside the status; it opens the change list.

## Scrubber (`strata-scrubber`)

Sits above the dock in Simulate and Debug modes and spans the run's simulated time.

- The playhead is a 2 px accent line with a 12 px draggable handle.
- Markers: breakpoint hits as danger ticks, fault windows as warning bands, errors as danger dots, edits as warning diamonds, and branch points as accent diamonds.
- Arrow keys move one step unit; Shift+Arrow moves ten. Hovering shows the simulated time and event number.

## Runs panel (`strata-run-tree`)

A dock tab listing runs as a tree. Branches are indented under the run they came from, labelled with their branch time and a summary of their changes. Selecting two runs opens a side-by-side comparison of metrics, traces and state at the same moment.

## State editor (`strata-state-editor`)

The inspector's State tab. Scalar fields render as property-grid rows. Queues, lists, maps and tables open as virtualised tables with row counts. It is read-only while a run plays and editable while paused, marking each change as run-only. In Design mode it edits initial state.

## Method list (`strata-method-list`)

The inspector's Methods tab. Public methods come first, then private methods marked with a lock glyph. Each row shows the signature in mono, the call count and p95 latency for the current run, and actions:

- **Call** (public methods only): sends a one-off request, scoped to this component, into a paused run or a new run.
- **Set breakpoint** on the method.
- **Go to code.**

For a component with an inner system, each public method also shows which inner component's method it is bound to, or "Unbound" in warning colours.

---
Part of the [Strata UI/UX Design System](README.md).
