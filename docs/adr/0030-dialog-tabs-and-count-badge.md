# 0030 A modal dialog on the overlay layer, underline tabs, and a neutral count badge

Status: Accepted
Date: 2026-12-27

## Context and problem

Task 0504b builds what 0505's app shell needs from the kit besides 0515:
- `strata-dialog`;
- `strata-tabs`, with the roving tab stop `kit/roving.js` taken out of `strata-segmented`;
- `strata-badge`.

Design system §7 gives each one line:
- a dialog is 480, 640 or 800 px, with a title, a body and a right-aligned footer, its primary action rightmost, and "Escape closes unless there are unsaved changes";
- tabs have a "2 px accent underline on the active tab; no pill tabs";
- count badges are "16 px pills".

[ADR 0029](0029-overlays-in-the-top-layer.md) decided that the dialog uses `showModal()` on the kit's overlay layer and wraps Tab itself, and that opening a modal closes the transient overlays outside it. Everything else is open: the dialog's look, closing, unsaved changes and focus; the tabs' looks, activation and overflow; and the badge's fill, cap, zero and announcement.

Research for this ADR probed Chromium 141, the build CI's Playwright 1.56.1 uses, and the local Chromium 158, under the harness's strict CSP. Firefox 142 and WebKit could not run here, so their support comes from MDN's browser-compat-data, and the WAI-ARIA Authoring Practices are cited from memory, since w3.org is unreachable from this session. The probes found:

- **The layer cannot host a dialog yet.** `open()` calls `showPopover()`, which throws on a modal dialog. Escape focuses `returnTo` even when the overlay declined to close. Presses close every overlay they fall outside of, a modal included.
- **A modal does not trap Tab.** In Chromium, Tab from the last control went to the page, then to the first. `showModal()` does make everything behind inert: focus, clicks and the accessibility tree. Playwright's role queries still find elements behind it, so tests must show inertness by focusing and clicking.
- **Chromium lets a repeated Escape through.** A dialog that prevents `cancel` still closed on the third Escape. With the layer taking Escape in the capture phase, `cancel` never fired, over four Escapes. `closedby` is missing in WebKit 26, and close watchers are missing in Firefox 142 and WebKit 26.
- **Keys reach the app behind a dialog.** The app's document `keydown` listener saw Delete, `v` and Ctrl+Z while focus was on a dialog button.
- **A press on the backdrop** counts as inside the `<dialog>` in `composedPath()`, and moves focus to it.
- **A scale-in animation breaks placement.** It moves the rects `follow()` measures, by 9 px when the dialog opens.
- **A long text-only body is a keyboard stop in Chromium** that a tabbable walk misses, and axe flags it as scrollable-region-focusable (serious) unless it has `tabindex="0"`.
- **Naming tabs needs inline text.** Tabs and panels in one shadow root, with panel content slotted, pass axe and Playwright. Light-DOM panels referenced from shadow tabs fail. A tab named by `aria-label` fails axe's label-content-name-mismatch (serious, in the kit's WCAG tags) whenever the visible count is capped. A comma hidden inline with `font-size: 0` names a tab "Problems, 3", or "Problems, 120" over the cap, in Playwright and axe.
- **Forced colours drop some underlines.** A transparent bottom border becomes a line under every tab. An inset `box-shadow` or a background underline disappears; an `::after` border survives.

## Decision drivers

- 0505's dock, top bar and inspector, and 0508's and 0703's inspector tabs, all build on these.
- One owner for Escape and presses, as ADR 0029 set.
- The same behaviour in Chromium 141, Firefox 142 and WebKit, testable with Playwright and axe as they are.
- WCAG 2.2 AA, 7:1 in the contrast themes, forced colours, reduced motion and the strict CSP.
- Design system §8's "prefer undo to confirmation", and §10's "Dialogs trap focus and return it on close".

## Considered options

1. **The proposals below:**
   - the dialog is an overlay on the layer, with a modal path;
   - tabs have one underline look, with automatic activation where panels show at once;
   - the badge is a single neutral one.
2. **The main alternative each row names**, such as a dialog that owns its own Escape, or an accent tab label.

### The proposals

#### Dialog

| Question | Proposal | Main alternative |
| --- | --- | --- |
| On the layer | `strata-dialog` is a standalone element whose host has `display: contents`; its shadow root holds the `<dialog>`. The dialog is an overlay in the layer's stack, which gains a modal path. `Overlay.modal` makes `open()` call `showModal()` and `close()` call `dialog.close()`. Opening a modal dismisses every non-modal overlay outside it, with a new dismissal reason `'modal'`. Escape focuses `returnTo` only if the overlay closed. A press never closes a modal, or anything beneath the topmost one; a press on the backdrop counts as inside it, so it closes only overlays opened inside the dialog. The dialog prevents `cancel` and treats it as Escape, and listens for `close` to keep the stack honest. It stops `keydown` at its boundary, so the app's shortcuts never act behind it. If `checkVisibility()` is false after `showModal()`, it closes again and reports an error, so a hidden owner never leaves the page inert. Popovers, tooltips and listboxes inside it stack above it unchanged. | The dialog owns Escape and presses itself: two owners, and popovers inside it need their own rules. |
| Focus | **Trap:** the kit wraps Tab and Shift+Tab at the ends only, through a flat-tree tabbable walk in `kit/focus.js`. The walk goes into shadow roots and slots, and skips disabled, inert and hidden elements. An overflowing body with nothing tabbable in it gets `tabindex="0"`. **Initial focus:** the popover's rule, which matches Chromium's own choice: the `autofocus` element, else the first tabbable, else the `<dialog>`. With fields first and the primary last, a dialog without fields focuses Cancel. **Return:** to the element focused when it opened, deep in a shadow root, or a `returnTo` given by code; else to where the overlay it closed on opening would have returned; else it blurs, so focus rests on the page. A press on the backdrop keeps focus where it was. | Initial focus never on a footer button: the body's first field, else the dialog. |
| Escape with unsaved changes | The owner marks the dialog `unsaved`; the dialog never guesses. The first Escape replaces the footer's buttons with "Discard unsaved changes?", beside "Keep editing", which takes focus, and "Discard", a danger button. The next Escape goes back to editing, with focus where it was. **Escape never discards;** only Discard, or Cancel, closes without saving. The layer takes the key first, so Chromium's close-watcher rule never applies. The task's test presses Escape three times, which catches a dialog that only prevents `cancel`, and also checks that no `cancel` fired. | A second dialog asking "Discard changes?", which is heavier and hides the context. Or Escape only announces, which makes it seem broken. |
| Look | `size="sm"`, `"md"` (the default) or `"lg"` gives 480, 640 or 800 px, with `max-width` and `max-height` of `calc(100% - 2 * var(--st-space-8))`. It is centred, with the UA's padding, border and overflow reset. Fill `--st-color-bg-raised`, `--st-radius-xl`, `--st-elevation-2`, and a 1 px `--st-color-border-raised` border in every theme. That border is §3's rule in dark and reaches 3.48 and 9.89:1 in the contrast themes. In light, §3's "no border" becomes a faint hairline. Layout is a column with 24 px inline padding (`--st-space-8`): a header with a shadow `<h2>` from `label` in `--st-type-title`, naming the dialog; a body that scrolls, with dividers only while it overflows; and a footer with the secondary actions, then the primary, right-aligned with 8 px gaps, so the primary is rightmost and last in Tab order. `::backdrop` takes `--st-color-scrim`, which §3 gains. It fades in over `--st-duration-base`, with no scale, since a scale moves what `follow()` measures. It closes at once, and nothing moves under reduced motion. | 20 px padding with a slight scale-in. |
| Closing | No close button in R0. Every dialog closes with Escape and a footer button: Cancel beside a primary, or "Close" when there is none. 0515's icon button can add a header close later. A press on the backdrop does nothing beyond closing popovers opened inside. | A text "Close" button in the header now, or a backdrop press that acts as Escape. |
| Behind it | No page scroll lock in R0, since the app's document never scrolls. The body has `overscroll-behavior: contain`. Inertness comes from `showModal()`, with the three additions above. | While a modal is open, the layer locks the root's scrolling. |

#### Tabs

| Question | Proposal | Main alternative |
| --- | --- | --- |
| Where and how | **The dock** (Runs, Console, Logs, Trace, Tests, Problems) **and the inspector** (Properties, State, Methods, Metrics, Comments, Links) use the full pattern. Tabs and tabpanels sit in `strata-tabs`'s shadow root, with each panel's content slotted, so `aria-controls` and `aria-labelledby` resolve. Activation is automatic, since their panels show at once. **The top bar's mode tabs** are tabs with no panels, because the workspace is not one element: no `aria-controls`, and manual activation (Enter or Space), since switching mode re-lays out the shell. R0's unreleased modes become disabled with a reason ("Arrives in R1") instead of toasts. **The canvas's page tabs** use the same no-panel form. Its "New page" button moves out of the tablist, where axe flags it as critical. | Mode tabs as `strata-segmented` (radios), whose arrows select at once, forcing automatic mode switching. |
| Roving | `kit/roving.js` has a pure `rovingIndex(count, from, to, skip)`, tested in Node, and a `Roving` class that gives `KitControl.keys()` its handlers and keeps one tab stop. Disabled items stay reachable and give their reason, as ADR 0028 has it. Segmented moves onto it with 0503's tests unchanged, which a prototype has already passed. | Skipping disabled items, as some libraries do. |
| Look | Tabs fill their host's height, 32 px by default: §4's dock strip and `--st-control-large`. The top bar sets 44 px. Padding is 0 12 px, with no gap between tabs, in `--st-type-label`. Labels are text-secondary at rest (7.19 to 14.64:1), text-primary on hover, text-primary at weight 600 when selected, and text-tertiary when disabled. The underline is a 2 px accent `::after` border (`--st-stroke-focus`) across the selected tab, over a hairline `--st-color-border-subtle` divider that the strip owns, as `part="tablist"`. The focus ring is inset, since a scrolling strip clips an outset one; that is a stated exception to §10's offset. In forced colours, underline and focus are Highlight and disabled is GrayText. Colours transition over `--st-duration-base`, and nothing moves under reduced motion. | An accent label when selected, like segmented's. It differs from a resting label by hue alone (1.01 to 1.37:1). |
| Overflow | The strip scrolls horizontally, with a hidden scrollbar and an end fade while more lies beyond. A vertical wheel scrolls it sideways, and each move and selection is kept in view. The inspector overflows in R0 once 0508 adds its tabs. A "More" menu waits for 0504c. | Chevron scroll buttons, pointer-only, which take about 48 of the inspector's 280 px. |
| A tab with a count | Named from its content as "Problems, 3", the task's text. The label stays inline with a ", " separator hidden by `font-size: 0`, from the i18n catalogue later. Over the cap, "Problems, 120". At zero there is no badge and no separator. | `aria-label`, which fails axe whenever the count is capped. |

#### Count badge

| Question | Proposal | Main alternative |
| --- | --- | --- |
| Fill | One neutral look: `--st-color-text-secondary` digits on `--st-color-bg-subtle` (6.41 to 12.12:1, the pair ADR 0028 approved for segments). It needs no new tokens. Counts are totals; status goes to chips and icons, as §3 and §7 have it. The pill barely stands out from a hovered row, which is acceptable while colour carries no meaning. | `tone="accent"` and `tone="danger"`, which pass but which nothing in R0 needs; a danger count would carry status by colour. |
| Size | 16 px high, at least 16 px wide, with a transparent 1 px border and a 4 px inset, `--st-radius-full`, `--st-type-caption` and tabular figures. That gives 16, 22 and 29 px for 1, 12 and `99+`. In forced colours the border is CanvasText, so the pill keeps an edge. | A 3 px inset, which reads as parentheses in forced colours. |
| Cap and zero | A numeric `count`. Above 99 it shows `99+`; digits come from `Intl.NumberFormat` until eng §22's formatter exists. At zero, or for a negative or non-number, it shows nothing and takes no room. | `999+`, 36 px wide; or a `show-zero` attribute, which has no R0 user. |
| Announcement | Its digits are its text, up to the cap. Over the cap, `99+` is `aria-hidden`, with the full count, formatted, visually hidden beside it. It has no role and no live region: a role inside a tab drops the count from the name, and a region per badge would chatter. Announcing changes is the host's job, through the shell's one polite region; that is an open question for 0505 or 0512. | The badge names itself "(3)", as Primer does, which needs the task's test text changed to "Problems (3)". |

## Decision outcome

Chosen option: 1, as the tables give it, decided by the human on 2026-12-27.

## Consequences

- Good: the dialog shares ADR 0029's one owner for Escape and presses. It traps and returns focus in every engine, keeps the app's shortcuts from acting behind it, and never loses work to a repeated Escape.
- Good: one tabs element serves the dock, the inspector, the top bar and the canvas's pages, on the roving helper segmented already proves. The badge needs no new tokens.
- Bad: the layer grows a modal path (`Overlay.modal`, the `'modal'` dismissal, and the Escape and press rules above), which 0504a's tests must keep passing.
- Bad: §3, §4, §7 and §10 change:
  - §3 gains `--st-color-scrim`, and elevation 2's light border;
  - §4 gains the 32 and 44 px strips;
  - §7 gains these rows;
  - §10 gains the inset ring for tabs.
- Bad: the spec places the mode tabs differently. Spec §10 puts them with the canvas and design system §4 in the top bar; the proposal follows §4, and the spec line changes to match.
- Bad: the unsaved-changes confirmation needs text ("Discard unsaved changes?", "Keep editing", "Discard") that moves to eng §22's catalogue later.
- Follow-up tasks:
  - 0504b builds the dialog, tabs, badge, `kit/roving.js` and `kit/focus.js`, and the layer's modal path;
  - 0505 moves the dock, top bar and mode tabs onto them;
  - 0504c adds `topModal()` for toasts over a dialog, and the tabs' "More" menu;
  - 0505 or 0512 decides how count changes are announced.
- Noted, not decided here: the test harness loads only Plex Sans 400 and 600. Weight 500, used by labels and captions, therefore draws as 400 in every snapshot, the approved 0503 and 0504a baselines included. Adding the face would change those baselines.

## Pros and cons of the options

### Option 1: the proposals

- Good, because every row was probed in Chromium and passes axe in the four themes and forced colours, and it keeps the task's test text.
- Good, because it builds on 0504a's layer and 0503's segmented rather than beside them.
- Bad, because the modal path makes the layer more complex, and Firefox and WebKit are checked first by 0504b's CI run.

### Option 2: the alternatives

- Good, because some are simpler: a dialog that owns its keys, a badge that names itself, chevron buttons.
- Bad, because they split Escape between two owners, fail axe on capped counts, or change the task's tests.
