# Opero brand guidelines

**Personality:** premium, competent, calm, modern. A trusted operator, not a gadget.
**Tagline (editable):** *Your business, handled.*

## Concepts explored
1. **The Loop (chosen).** An open ring — a lowercase *o*, and the idea of closing the loop on follow-through — with a signal-amber dot resting in the opening: the captured moment. Simple geometry that survives 16 px, works in one color, and is ownable. Deep spruce green reads as money-adjacent and calm without copying fintech blues.
2. **The Ledger Mark.** A stacked *o* built from three horizontal strokes (records, lines on an invoice). Strong for documents but felt accountant-like and lost legibility under 24 px.
3. **Speech Fold.** A speech-bubble corner folded into a document corner. Communicated "voice → paperwork" literally, but drifted toward generic chat-app iconography the brief asks us to avoid.

Concept 1 was chosen for legibility, distinctiveness and emotional fit (calm completion rather than "AI magic"). Concepts 2 and 3 were evaluated as written sketches only; no files were produced for them.

## Assets
All generated from code: `npm run brand` (`scripts/brand/build-brand.mjs`). Edit geometry or `assets/brand/palette.json`, then regenerate.

| File | Use |
|---|---|
| `assets/brand/svg/opero-symbol.svg` | Primary symbol (spruce ring, signal dot) |
| `opero-symbol-on-dark.svg` | Paper ring for dark backgrounds |
| `opero-symbol-mono-dark.svg` / `-mono-light.svg` | Single-color (fax, emboss, watermark) |
| `opero-wordmark.svg` / `-light.svg` | Wordmark only (Fraunces SemiBold outlines) |
| `opero-lockup.svg` / `-on-dark.svg` / `-mono-*.svg` | Horizontal lockup |
| `app-icon-master.svg` → `assets/images/icon.png` | 1024 px, full-bleed, **no baked-in corners** |
| `android-adaptive-foreground/background/monochrome.svg` | Adaptive icon layers; symbol sits inside the 66/108 safe zone |
| `splash-icon.svg` / `splash-icon-dark.svg` | Splash marks (light/dark) |
| `play-feature-graphic.svg` → `png/play-feature-graphic-1024x500.png` | Google Play feature graphic |
| `png/app-store-icon-1024.png`, `png/play-store-icon-512.png` | Store icons |
| `png/icon-check-16/29/40.png` | Small-size legibility checks |

**Usage rules:** clear space around the lockup = the symbol's dot diameter × 2. Minimum symbol size 16 px (digital). Do not recolor the dot except in mono versions; do not rotate, outline, add effects or place on busy photography. The wordmark is always lowercase.

## Color
| Token | Hex | Role |
|---|---|---|
| Spruce | `#1D5C4C` | Primary brand / light-mode primary |
| Spruce Deep | `#133F34` | App icon, deep surfaces |
| Spruce Ink | `#0E2A23` | Gradients, marketing |
| Mint | `#6FC2A4` | Dark-mode primary, accents on spruce |
| Signal | `#F0A23B` | The dot; sparing accent, never for body text on light |
| Ink | `#14201C` | Text (light mode) |
| Paper | `#F7F5F0` | Background (light mode) |
| Night | `#0C1311` | Background (dark mode) |

Semantic UI roles (success, warning, danger, info and their soft fills) live in `src/theme/colors.ts`. **Every text/background pairing is unit-tested for WCAG AA** (`src/theme/colors.test.ts`): 4.5:1 for text, 3:1 for large/graphic elements.

## Typography
- **Fraunces** (SIL OFL 1.1) — display: titles, amounts, wordmark. Soft, editorial, premium.
- **Inter** (SIL OFL 1.1) — UI and body; tabular numerals for money.
Both are free for commercial use, bundled via `@expo-google-fonts`. Scale in `src/theme/tokens.ts` (hero 34 → caption 12). Dynamic Type is respected with per-role caps.

## Layout & components
4-pt spacing scale; radii 8/12/16/22; 48 pt minimum touch targets; hairline borders and very soft shadows (none in dark mode). Components: `src/components/` — Button (primary, secondary, ghost, danger, accent, inverse), Card, Group/ListRow, TextField, SelectField/OptionSheet, DateField/DateTimeField, Segmented/FilterChips, StatusPill/Tag, Banner, EmptyState, TabBar, Logo.

## Iconography
Ionicons outline set (MIT), 20–23 pt, filled variant only for the active tab. No robot heads, sparkles or stock "AI" glyphs.

## Motion
Restrained: 140 ms (fast), 220 ms (base), 360 ms (slow). Onboarding fades/rises once; reduced-motion users get no movement. Haptics: selection on buttons, success on confirm/complete.

## Voice & tone
Plain, warm, brief. Say what happened and what's next. Never overpromise ("may be delayed by your device settings"), never blame the user, never claim legal/tax compliance.
- ✅ "Handled. Saved 3 records." · "No time given — set for 9:00."
- ❌ "AI magic complete!" · "Your invoice was sent!" (Opero never sends).
