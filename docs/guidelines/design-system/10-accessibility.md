# 10. Accessibility

Strata targets WCAG 2.2 AA across the app, including the canvas.

## Canvas

- The canvas is a focusable region with `role="application"` and `aria-roledescription="architecture diagram"`.
- Tab moves between regions. Inside the canvas, arrow keys move focus to the nearest node in that direction, and E cycles through the focused node's connections.
- A polite live region announces focus: "Orders service, service, 2 inputs, 3 outputs, 1 open comment, utilisation 82%."
- **Outline view** (Mod+Shift+O) is the full accessible equivalent of the diagram: a tree of systems, nodes and connections supporting the same actions, including drill-in, rename, comment and delete.

## Everywhere

- Focus is always visible: a 2 px focus-token ring with a 2 px offset, never removed. Tabs draw it inset, since a scrolling strip would clip it ([ADR 0030](../../adr/0030-dialog-tabs-and-count-badge.md)), and so do an option a key has made active, which never takes focus itself, and the unit input's unit trigger ([ADR 0031](../../adr/0031-select-combobox-unit-dropdown-and-icon-button.md)).
- Pointer targets are at least 24 x 24 px, including ports and handles, whose hit areas exceed their drawn size.
- Status, heat and connection kinds never rely on colour alone; icons, line styles and text carry the same meaning.
- The interface works at 200% browser zoom and with text spacing overrides.
- `forced-colors` mode maps borders, focus and selection to system colours.
- A high-contrast theme raises text to 7:1 and control outlines to 2 px (`--st-stroke-control`, [ADR 0028](../../adr/0028-control-visuals-and-tokens-for-the-kit.md)).
- Every panel has a heading, landmark roles and a logical tab order. Dialogs trap focus and return it on close.
- Overlays live in the top layer beside what opens them, so their tab order follows it, and Escape closes the topmost first. Popovers give focus back to their trigger. Tooltips can be hovered, dismissed with Escape without moving focus, and persist while hovered or focused (WCAG 1.4.13); each is its anchor's accessible description, and a disabled control's reason is one, never a `title` ([ADR 0029](../../adr/0029-overlays-in-the-top-layer.md)). An icon button's own tooltip is the exception: it shows the label and shortcut, the label is the name, and the description carries the shortcut, or the reason and the shortcut ([ADR 0031](../../adr/0031-select-combobox-unit-dropdown-and-icon-button.md)).
- Run state changes (playing, paused, stopped, finished, breakpoint hit) are announced. The scrubber is a slider whose value text gives the simulated time and event number.

---
Part of the [Strata UI/UX Design System](README.md).
