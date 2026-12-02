# Opero brand guidelines

**Personality:** premium, competent, calm, modern. A trusted operator, not a gadget.
**Tagline (editable):** *Your business, handled.*

## Concepts explored
Rendered side by side at app-icon size, at an actual 24 px and in monochrome: `assets/brand/concepts/concept-comparison.png` (regenerate with `node scripts/brand/concepts.mjs`; SVG masters `loop.svg`, `ledger.svg`, `fold.svg`).

| Concept | Idea | 24 px | Mono | Similarity risk | Verdict |
|---|---|---|---|---|---|
| **A · The Loop** | Open ring = a lowercase *o* and "closing the loop"; signal dot = the captured moment | Distinct | Works | Low (no common app glyph) | **Selected** |
| B · Open ledger | Two facing pages with ruled lines | Lines merge into a block | Works | Medium (books / reading apps) | Rejected |
| C · Folded document | Page with folded corner and a check | Readable but generic | Works | High (many file, task and invoice apps) | Rejected |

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
### App palette — "working ledger" (premium build guide §3)
Warm paper, deep ink, one petrol-green action colour, rules instead of shadows. Source: `src/theme/colors.ts`.

| Role | Light | Dark |
|---|---|---|
| Canvas / surface | `#F6F5EF` / `#FFFFFF` | `#101B19` / `#182823` |
| Text / secondary | `#142922` / `#52645B` | `#F0F5EF` / `#B4C5BA` |
| Action / on-action | `#0D6150` / `#FFFFFF` | `#9EDFC4` / `#10271D` (contrast reverses) |
| Selected surface / divider | `#E1F1E8` / `#CFD8D0` | `#203B31` / `#3B5146` |
| Essential stroke (inputs) | `#7D8C84` (≥3:1) | `#6C8478` (≥3:1) |
| Hero card | `#173D33` | `#1D3A31` |
| Warning / destructive | `#815110` / `#9E3438` | `#F5CC86` / `#FFB4AE` |

Status always pairs text with an icon (never colour alone). PDFs stay white in dark mode.

### Brand marks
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
- **Instrument Sans** (SIL OFL 1.1) — all UI, with tabular numerals for money.
- **Instrument Serif** (SIL OFL 1.1) — welcome statement and the live transcript.
- **Fraunces SemiBold** (SIL OFL 1.1) — the *opero* wordmark only.
Scale: 34/40 screen heading · 26/32 financial total · 20/26 section · 17/24 body & fields · 15/20 metadata · 13/18 labels · 12 caps overline. Native text scaling is respected with per-role caps; labels stay visible above fields.

## Layout & components
4-unit grid, 20-unit page gutters, 12-unit control radii, 16-unit card/sheet radii, 48 pt minimum touch targets. Money lists are full-width rules with a date and a right-aligned figure (`src/components/ledger.tsx`), not stacks of shadowed cards. The strongest filled button is reserved for the next consequential action; secondary actions are text links beneath it. Components: `src/components/` — PageHeader, SectionTitle, LedgerRow, SummaryRow, HeroCard, InfoNote, Avatar, RadioOption, TextLink, HeaderAction (`ledger.tsx`); Button (primary, secondary, link, danger, accent, inverse), TextField, SelectField/OptionSheet, DateField/DateTimeField, Segmented/FilterChips, StatusPill (text + icon), Banner, EmptyState, TabBar, Logo/Wordmark; Capture's ActionCard (`src/screens/capture/action-card.tsx`).

## Iconography
Ionicons outline set (MIT), 20–23 pt, filled variant only for the active tab. No robot heads, sparkles or stock "AI" glyphs.

## Motion
Short: 160–200 ms; one fade on the welcome screen; the recording waveform follows the real microphone level and becomes static with Reduce Motion. Haptics (toggle in Appearance): selection on primary actions, success on a confirmed capture.

## Voice & tone
Plain, warm, brief. Say what happened and what's next. Never overpromise ("may be delayed by your device settings"), never blame the user, never claim legal/tax compliance.
- ✅ "Handled. Saved 3 records." · "No time given — set for 9:00."
- ❌ "AI magic complete!" · "Your invoice was sent!" (Opero never sends).
