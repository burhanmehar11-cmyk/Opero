# Plan: foldables and tablets (v8)

Status: **planned, not started.** Added to the v8 build by the founder on 23 Dec 2026. Decision D-046.
Ships in the same native build as Phase 1 of `docs/ACCOUNTS_SYNC_PLAN.md`. The build and the Play upload need founder approval.

## Why
- Today Opero is phone-only: `orientation: "portrait"` in `app.json` and no layout above phone width.
- On Android 16 and later, large screens (600 dp and wider) ignore orientation locks. So on an unfolded foldable or a tablet,
  the phone layout already stretches across the whole display.
- Google Play's foldable screenshots (1:1 and 4:3 unfolded, 10:16 folded) must show the real app on that device. We skipped
  them at launch because the stretched layout isn't worth showing, and drawn mock-ups would break Play's rules.

## Goal
Opero looks deliberate on every width: phone as today, a centred column on medium screens, and two panes on wide screens.
Then capture real foldable screenshots for Play.

## Size classes (Android window size classes)
| Class | Width | Layout |
|---|---|---|
| Compact | < 600 dp | Today's phone layout, unchanged. Outer screen of a foldable |
| Medium | 600–839 dp | Same screens in a centred content column (max about 640 dp), bigger margins |
| Expanded | ≥ 840 dp | Two panes where it helps: list on the left, the selected item on the right |

One hook (`useSizeClass()` in `src/theme/`, from `useWindowDimensions`) so every screen reads the same breakpoints.
It updates live when the device is folded or unfolded; form drafts must survive that change.

## Screens
- **Two panes (expanded):** Customers (list | customer), Documents (list | quote or invoice), Get paid (list | document), Tasks.
- **Centred column (medium and expanded):** Today, Capture and Review actions, Send, Settings, Business tools, Reports, Expenses.
- **Navigation:** bottom tabs on compact and medium; a side navigation rail on expanded.
- **Dialogs and sheets** (Send, record payment, pickers) open as centred panels, not full-width sheets.
- **PDF preview** fits the pane width.

## Orientation
- Change `app.json` `orientation` from `portrait` to `default` so large screens can rotate.
- Phones stay portrait: lock at runtime with `expo-screen-orientation` when the smallest width is under 600 dp.
  It's a native module, so it rides the v8 build.
- iOS `supportsTablet` stays `false` (iPhone app only) until an iPad decision.

## Tests and checks
- Unit: `useSizeClass` breakpoints; screens render the right layout at 400, 700 and 1000 dp (RNTL with mocked dimensions).
- Device: Android emulator Pixel Fold and Pixel Tablet profiles (free); fold and unfold mid-edit, rotate, split screen.
- Accessibility: largest font size and TalkBack on the two-pane screens.
- `npm run check` and `npx expo export` before the build.

## Play screenshots after the build
Captured from the real app at the sizes Play asks for, then styled like the phone set (`scripts/brand/store-screens/`):
1. Unfolded 1:1 (e.g. 1840 × 1840): Documents list with a quote open beside it.
2. Unfolded 4:3 (e.g. 2048 × 1536): Get paid list with an invoice open.
3. Folded outer screen 10:16 (e.g. 1080 × 1728): Review actions.
All PNG, each side 960–3,840 px, under 8 MB.

## Not included
- iPad layout (separate decision).
- Multi-window drag and drop, keyboard shortcuts, stylus.
