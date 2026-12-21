# 0028 Control visuals and tokens for the kit

Status: Accepted
Date: 2026-12-21

## Context and problem

Task 0503 builds the button, input, unit input, checkbox, switch, segmented control and slider (design system §7), with visual snapshots in the light, dark and contrast themes. Design system §7 names them and their variants, but leaves gaps that the snapshots would settle by accident:

- **Sizes.** Buttons are "24, 28 or 32 px high", but the tokens have 24 (compact), 28 (standard) and 36 (touch) only (§3, §4).
- **Danger buttons.** `color-danger-fill` is `#D0394B` in every theme. `color-text-on-accent` on it reaches 4.81:1 in light but 3.77:1 in dark and 4.05:1 in contrast-dark, under §3's 4.5:1, and the contrast themes ask for 7:1.
- **Disabled and pressed looks.** No token or rule exists. The only rule is the run bar's: disabled controls stay visible and give the reason in their tooltip (§7).
- **Contrast theme borders.** §10 raises borders to 2 px in the contrast theme. `stroke-hairline` is 1 px in every theme.
- **Checkbox, switch, segmented control and slider.** §7 gives their behaviour but not their look.
- **Field fill.** `BASE_CSS` fills inputs with `color-bg-raised`, where `color-border-control` reaches only 2.83:1 in dark, under the 3:1 of §3.
- **The unit input.** §7 says typing `2s` into a millisecond field "converts it to 2,000 ms", while `formatQuantity` writes 2000 ms as "2 s". The UI may import only the facade, which does not export `parseQuantity` or `formatQuantity` yet.

Contrast figures below are computed from `packages/ui/src/tokens.js`, in the order light / dark / contrast-light / contrast-dark.

## Decision drivers

- Design system §3: 4.5:1 for text, 3:1 for icons, focus rings and control outlines; 7:1 text and 3:1 borders in the contrast themes.
- Design system §10: a 2 px focus ring with a 2 px offset, never removed; 24 px pointer targets at least; colour never the only cue.
- Tokens only (§3, eng §11): no one-off values, so every gap closes with a token or an existing one.
- Few new tokens: reuse what exists where it passes.
- Keyboard patterns from the WAI-ARIA Authoring Practices where §7 and §9 are silent.

## Considered options

1. **The proposals in the table below**: three new tokens and the visuals and behaviour listed.
2. **Change the design system instead where it can absorb the gap**: buttons take the existing 24, 28 and 36 px; the danger button becomes an outline (danger-text border and label on the surface); disabled controls use a fixed opacity; the contrast theme keeps 1 px borders.

### The proposals

| Gap | Proposal | Contrast | Alternative |
| --- | --- | --- | --- |
| 32 px | New base token `--st-control-large: 32px`. Buttons take `size="sm" \| "md" \| "lg"` for 24, 28 and 32 px, 28 by default. Touch density (36 px, §4) is the app shell's (0505) and raises every control. | n/a | Buttons use 24, 28 and 36 px, and §7 changes to match. |
| Danger button | Fill `--st-color-danger-text`, label `--st-color-text-on-accent`. New theme token `--st-color-danger-hover`: `#8A1627` / `#F7AAB2` / `#6E1120` / `#FBD0D4`, lighter in dark as accent-hover is. | Rest 6.50 / 7.06 / 9.44 / 10.51; hover 9.44 / 9.80 / 11.90 / 13.97 | An outline button: danger-text label and border on the surface (6.50 / 6.44 / 9.44 / 9.80). |
| Disabled | `aria-disabled="true"`, never the native `disabled`, so the control stays focusable and its reason can be read: a `reason` attribute becomes its tooltip once 0504 has one, and its `title` until then. Label `--st-color-text-tertiary`, border `--st-color-border-default`, fill unchanged, no opacity. Activation is ignored. | Label 5.31 / 5.60 / 10.13 / 12.19 on the surface (WCAG asks nothing of disabled controls) | Native `disabled` with `opacity: 0.45`, which takes it out of the tab order and hides the reason. |
| Hover and pressed | Primary: hover `--st-color-accent-hover`; pressed the same, without elevation. Secondary: hover border `--st-color-border-strong`; pressed fill `--st-color-bg-subtle`. Ghost: hover and pressed fill `--st-color-bg-subtle`. Transitions `--st-duration-fast`. | Strong border 7.19 / 5.39 / 18.14 / 18.14 on the surface | A pressed fill of its own per variant, as new tokens. |
| Contrast theme borders | New theme token `--st-stroke-control`: 1 px in light and dark, 2 px in both contrast themes. Control outlines use it; `stroke-hairline` stays for dividers. | n/a | Keep 1 px everywhere and change §10. |
| Field fill | Inputs and the unit input fill with `--st-color-bg-surface`, outline `--st-color-border-control` at `--st-stroke-control`, `--st-radius-sm`. Hover border `--st-color-border-strong`. Invalid: border `--st-color-danger-text`, and a message below in `--st-color-danger-text` with 0514's danger icon once it exists. The unit suffix sits inside on the right in `--st-color-text-tertiary`. | Outline 3.53 / 3.12 / 10.13 / 12.19 on the surface; suffix 5.31 / 5.60 / 10.13 / 12.19 | Keep `bg-raised` and darken `border-control` in dark. |
| Focus | Every control: `outline: var(--st-stroke-focus) solid var(--st-color-focus)` with a 2 px offset (`--st-space-1`), on `:focus-visible`. The ring sits on the page, not on the control's fill. | 7.10 / 6.84 / 12.24 / 10.72 on the surface | n/a |
| Checkbox | A 16 px box, `--st-radius-sm`, in a 24 px hit area. Unchecked: surface fill, control outline. Checked: `--st-color-accent` fill with a 2 px check mark in `--st-color-text-on-accent`, drawn inside the element's own template (0514's sprite is not needed). Mixed: the same with a 2 px dash. `role="checkbox"` with `aria-checked` true, false or mixed; Space toggles. | Fill 7.10 / 6.84 / 12.24 / 10.72; mark on fill 7.10 / 7.50 / 12.24 / 11.49 | A native checkbox restyled. |
| Switch | A 28 x 16 px track, `--st-radius-full`, with a 12 px thumb. Off: subtle fill, control outline, thumb `--st-color-text-secondary` at the start. On: accent fill, thumb `--st-color-text-on-accent` at the end. The thumb's place is the non-colour cue. The thumb moves over `--st-duration-base` with `--st-ease-standard`, and at once under reduced motion. `role="switch"`; Space and Enter toggle, and the change applies at once (§7). | Outline against the surface 3.53 / 3.12 / 10.13 / 12.19 | n/a |
| Segmented control | 2 to 5 segments in a `--st-color-bg-subtle` track, `--st-radius-md`, with 2 px padding; segments `--st-radius-sm`, so nested radii differ (§3). The selected segment: `--st-color-accent-subtle` fill, `--st-color-accent` label at weight 600, the weight being the non-colour cue. `role="radiogroup"` of `role="radio"`, with a roving tab stop: Tab enters at the selected segment, and the arrows move and select. | Selected label 6.27 / 5.97 / 10.80 / 7.23; others `text-secondary` on subtle 6.41 / 6.51 / 11.86 / 12.12 | The selected segment as a raised surface with elevation 1. |
| Slider | A 2 px track in `--st-color-border-control`, filled to the value in `--st-color-accent`, with a 12 px thumb: surface fill and a 2 px accent ring, as the scrubber's handle (§7). Stepped sliders show 1 x 6 px ticks in `--st-color-border-control`. `role="slider"` with `aria-valuenow`, `-min`, `-max` and `aria-valuetext` in the unit. Arrows move one step, Shift+Arrow ten, as the scrubber does, Page Up and Page Down ten, and Home and End the ends. It pairs with 0503's unit input for exact values, inside the element. | Track 3.53 / 3.12 / 10.13 / 12.19; ring 7.10 / 6.84 / 12.24 / 10.72 | The pairing left to each use, such as the property grid. |
| Unit input | It shows the stored value in the field's own unit, with digit grouping, as §7's example says: `2s` in a millisecond field shows `2,000` with `ms` beside it, and stores 2000. A bare number takes the field's unit. Up and Down step by 1 in that unit, Shift by 10. Parsing and formatting go through the facade, which re-exports core's `parseQuantity` and `formatQuantity` with help metadata. | n/a | Show `formatQuantity`'s form after a commit (`2 s`), unlike §7's example. |
| `BASE_CSS` | Kit controls set `static baseCss = ''` and carry their own CSS, so `BASE_CSS`'s control rules (6 px radius, accent hover border, 1 px focus offset, opacity, raised fields, upper-case headings) stop at the elements that use them today, until they move onto the kit (0505 onwards). | n/a | Fix `BASE_CSS` now, which restyles today's shell before the kit replaces its parts. |
| Keys the app reads | A kit control stops the keys it handles from reaching the app's shortcuts (§9: shortcuts never fire while typing). | n/a | Widen the app's typing guard to every kit control. |

## Decision outcome

Chosen option: 1, as the table gives it, decided by the human on 2026-12-21.

## Consequences

- Good: every snapshot follows a written rule, and every state passes §3 and §10 in all four themes.
- Good: three new tokens only (`control-large`, `color-danger-hover`, `stroke-control`); the rest reuses what exists.
- Bad: design system §3, §7 and §10 change, and the danger button no longer uses `color-danger-fill`.
- Bad: the facade gains `parseQuantity` and `formatQuantity`, which become public API with help metadata.
- Follow-up tasks: 0503 adds the tokens to `tokens.json`, regenerates them, and updates §3, §7 and §10 with these rules before its snapshots are made.

## Pros and cons of the options

### Option 1: the proposals

- Good, because they keep §7 as written (32 px buttons, a filled danger button, `2,000 ms`) and close each gap with a token.
- Bad, because they add tokens, and the contrast theme's 2 px borders change its look.

### Option 2: change the design system where it can absorb the gap

- Good, because it adds no tokens.
- Bad, because it rewrites §7 (button heights, the danger button's look), hides disabled reasons from keyboard users, and leaves §10's 2 px contrast borders unmet.
