# 0504c UI kit: menu and toast

| Milestone | Release | Status | Depends on |
| --- | --- | --- | --- |
| [M05 Shell](../ROADMAP.md#m05-shell) | R0 | todo | [0504a](../M05-shell/0504a-kit-overlays.md), [0504b](../M05-shell/0504b-kit-dialog-tabs.md), [0514](../M05-shell/0514-icons.md), [0515a](../M05-shell/0515a-kit-icon-button.md), [0515b](../M05-shell/0515b-kit-select.md) |

## Read first

- [Design system §7 Components](../../docs/guidelines/design-system/07-components.md): General components (`strata-menu`, `strata-toast`)
- [Design system §9 Keyboard map](../../docs/guidelines/design-system/09-keyboard-map.md)
- [ADR 0028 Control visuals and tokens for the kit](../../docs/adr/0028-control-visuals-and-tokens-for-the-kit.md), and 0503's `packages/ui/src/elements/kit/`

## Goal

The remaining overlays, on 0504a's layer. `strata-menu` comes as a dropdown, a menu button on a `strata-button`, and as a context menu, at the pointer or the focused element. It has 28 px items with an icon, a label and a shortcut, checkable items, and disabled items that give their reason through 0504a's tooltip; destructive items come last, after a separator. `strata-toast` and its region show info, success, warning and error toasts with 0514's status icons and words, at the bottom right, 360 px wide, three at most. They close after 5 s, except errors, hold while hovered or focused, carry Undo after destructive actions, and are announced. They reuse 0515b's type-ahead matcher and 0504b's roving helper. Split from 0504 by the human.

## Before it starts

- **ADR**, which the human decides before the snapshots. It settles:
  - the menu's hover and focus fill, icon column, shortcut look, destructive colour, checkable items and disabled look;
  - the toast's look (a status background, or a raised surface), its dismiss control, Undo, the fourth toast, and how errors are announced.
- **The human decides a keyboard conflict before the menu tests.** Design system §9 gives Shift+F10 to "Step back n", but Shift+F10 is the platforms' context-menu key, so §9 changes either way.
- The human approves the candidates the Candidate baselines workflow renders with CI's Chromium, as in 0503.

## Tests to write first

Write these tests first, in `packages/ui/test/kit-menu-toast.spec.js`. Run them and confirm each one fails for the reason it describes, not because of a syntax error or a missing file. Only then write the implementation.

- [ ] A dropdown's trigger has `aria-haspopup` and `aria-expanded`; Enter, Space or Down opens the menu at its first item and Up at its last; the arrows wrap and skip separators, and Home and End reach the ends; type-ahead moves to the matching item and clears after the ADR's timeout (`page.clock`); a disabled item can be reached and gives its reason but never activates; activating an item reports it, closes the menu and returns focus to the trigger; and Escape in a menu opened inside a dialog closes only the menu
- [ ] A context menu opens at the pointer, or at the focused element from the ContextMenu key, and shifts to stay inside the viewport; destructive items come last, after a separator; and each 28 px row shows its icon, label and shortcut
- [ ] With `page.clock`, toasts stack at the bottom right, 360 px wide, three at most, and a fourth does what the ADR says; info, success and warning close after 5 s (not at 4.999 s) and errors stay until dismissed; hovering or focusing holds the timer; Undo runs its action and closes the toast; each is announced; and a toast shown over a modal dialog can be seen and its Undo used
- [ ] Open dropdown and context menus, and a toast of each kind, pass axe with no serious violations in the four themes
- [ ] They match their visual snapshots in the four themes (8 baselines)

## Done when

- [ ] Every test above passes, and no test was weakened, skipped or deleted to get there
- [ ] `npm run check` passes
- [ ] New or changed public APIs have JSDoc, and facade methods have help metadata
- [ ] The [definition of done](../../docs/guidelines/engineering/23-definition-of-done.md) holds for this change
- [ ] Status above is `done`, the task is ticked in [ROADMAP.md](../ROADMAP.md), and a line is added to [LOG.md](../LOG.md)
