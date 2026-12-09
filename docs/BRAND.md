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
All generated from code: `npm run brand` (`scripts/brand/build-brand.mjs`). Edit geometry or `assets/brand/palette.json`, then regenerate — this also refreshes the website's logo, icon and social image in `site/assets/img/`.

| File | Use |
|---|---|
| `assets/brand/svg/opero-symbol.svg` | Primary symbol (cobalt ring, signal dot) |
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

## Color — "Opero Blue" (v0.3, D-042, 8 Dec 2026)
Clean white cards on a cool paper canvas, deep navy ink, **one cobalt action colour**, and an **orange signal** used sparingly (the logo dot, Pro highlights). Replaces the v0.2 green "working ledger" palette. Source: `src/theme/colors.ts`; brand marks: `assets/brand/palette.json`.

| Role | Light | Dark |
|---|---|---|
| Canvas / card surface | `#F5F7FB` / `#FFFFFF` | `#080D1A` / `#10182B` |
| Text / secondary | `#0B1630` / `#55627A` | `#EEF2FB` / `#A8B3C9` |
| Action / on-action | `#1F4BD6` (gradient top `#2F5BE6`) / `#FFFFFF` | `#8EAEFF` / `#0A1A47` |
| Selected surface / divider | `#E8EEFF` / `#E2E7F0` | `#16285A` / `#243049` |
| Essential stroke (inputs) | `#8490A5` (≥3:1) | `#66748F` (≥3:1) |
| Hero card (gradient) | `#0B1A3F` → `#1E3F9E` | `#10204A` → `#1A3580` |
| Signal (Pro, highlights) | `#FF7A1A` on-signal `#1A0E00` | `#FF8A33` |
| Success / warning / danger / info | `#0E7A4B` / `#8A5200` / `#C02639` / `#1D5FA8` | `#7FD9AE` / `#F5C67A` / `#FF9EA8` / `#9CC3F5` |

Status always pairs text with an icon (never colour alone). PDFs stay white in dark mode; the document title prints in cobalt.

### Brand marks
| Token | Hex | Role |
|---|---|---|
| Cobalt | `#1F4BD6` | Primary brand, light-mode action |
| Cobalt Deep | `#0F2A86` | App icon background, adaptive icon |
| Navy | `#0B1A3F` | Hero cards, marketing gradients |
| Sky | `#8EAEFF` | Dark-mode action, accents on navy |
| Signal | `#FF7A1A` | The dot; Pro badges; never body text on white |
| Ink | `#0B1630` | Text (light mode) |
| Paper | `#F5F7FB` | Canvas (light mode), ring on the icon |
| Night | `#080D1A` | Canvas (dark mode) |

Semantic roles live in `src/theme/colors.ts`. **Every text/background pairing is unit-tested for WCAG AA** (`src/theme/colors.test.ts`): 4.5:1 for text, 3:1 for large/graphic elements. Third-party app logos on the Send screen use their owners' colours (`src/theme/brands.ts`) and appear only to identify where a document goes.

### Buttons
- **Primary**: cobalt, top-lit gradient (`primaryHighlight` → `primary`), 14 pt radius, 56 pt tall at `lg`, soft cobalt lift. One per screen, for the next consequential action.
- **Accent**: orange gradient, only for Pro moments.
- **Secondary**: white card with hairline border and faint lift. **Link**: cobalt text under the primary button.
- Press: 0.97 scale spring; disabled 50% opacity. Haptic selection on primary/accent.

### Lists and grouping
Related rows sit on **white rounded cards** (`ListGroup`, 16 pt radius, hairline border, faint lift) with a small caps title above — e.g. More: *Get paid · Money & insights · Work · Your business · App · Plan & data · Support*. Inside a card, rows keep the ledger pattern: tinted icon tile, title, one line of meta, right-aligned figure.

## Typography
- **Instrument Sans** (SIL OFL 1.1) — all UI, with tabular numerals for money.
- **Instrument Serif** (SIL OFL 1.1) — welcome statement and the live transcript.
- **Fraunces SemiBold** (SIL OFL 1.1) — the *opero* wordmark only.
Scale: 34/40 screen heading · 26/32 financial total · 20/26 section · 17/24 body & fields · 15/20 metadata · 13/18 labels · 12 caps overline. Native text scaling is respected with per-role caps; labels stay visible above fields.

## Layout & components
4-unit grid, 20-unit page gutters, 12-unit control radii, 16-unit card/sheet radii, 48 pt minimum touch targets. Money lists use rows with a date and a right-aligned figure (`src/components/ledger.tsx`); related rows are grouped on white `ListGroup` cards. The strongest filled button is reserved for the next consequential action; secondary actions are text links beneath it. Components: `src/components/` — PageHeader, SectionTitle, LedgerRow, SummaryRow, HeroCard, InfoNote, Avatar, RadioOption, TextLink, HeaderAction (`ledger.tsx`); Button (primary, secondary, link, danger, accent, inverse), TextField, SelectField/OptionSheet, DateField/DateTimeField, Segmented/FilterChips, StatusPill (text + icon), Banner, EmptyState, TabBar, Logo/Wordmark; Capture's ActionCard (`src/screens/capture/action-card.tsx`).

## Iconography
Ionicons outline set (MIT), 20–23 pt, filled variant only for the active tab. No robot heads, sparkles or stock "AI" glyphs.

## Motion
Short: 160–200 ms; one fade on the welcome screen; the recording waveform follows the real microphone level and becomes static with Reduce Motion. Haptics (toggle in Appearance): selection on primary actions, success on a confirmed capture.

## Voice & tone
Plain, warm, brief. Say what happened and what's next. Never overpromise ("may be delayed by your device settings"), never blame the user, never claim legal/tax compliance.
- ✅ "Handled. Saved 3 records." · "No time given — set for 9:00."
- ❌ "AI magic complete!" · "Your invoice was sent!" (Opero never sends).

## Other apps' logos (Send)
The Send screen and the website show the logos of the apps a document is handed to — WhatsApp, WhatsApp Business, Gmail, Outlook, Telegram, Messages (SMS) and Slack — on tiles styled like each app's own icon: coloured tiles with a white mark for WhatsApp/Outlook/Messages, white tiles with the coloured mark for Gmail, Telegram and Slack. They only identify where the PDF goes, always next to the app's name, never as Opero's branding, and Opero isn't affiliated with these apps.
- App: `src/components/brand-logo.tsx` (colours in `src/theme/brands.ts`).
- Website: `scripts/site/app-logos.mjs` — the same glyphs, extracted from the app's icon fonts into `app-logos.json`.
- Sources and licences: Font Awesome Free brand icons (CC BY 4.0, https://fontawesome.com/license/free) for WhatsApp, Telegram and Slack; Material Design Icons (Apache 2.0) for Gmail, Outlook and the message bubble.

## Website screenshots (D-044)
The landing page shows real Opero screens, not drawings. They live in `site/assets/screens/<name>-light.webp` and `-dark.webp` (780×1688, 2×), and the page shows the one that matches the site theme.

How they were made (9 Dec 2026), so they can be redone after a visible UI change:
1. Temporary web build of the app (not committed): `npm install --no-save react-native-web @expo/metro-runtime`, add `"web"` to `platforms` in app.json, a `metro.config.js` that treats `.wasm` as an asset and stubs native-only modules (notifications, IAP, share, speech, mail) on web, then `npx expo export --platform web`. Restore app.json and delete the extra files afterwards.
2. Serve it with `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` (expo-sqlite needs them) and drive it with Playwright at 390×797, scale 2, light and dark.
3. Create the data through the app itself (Capture, line costs, issue, Send). Use example names, `example.com` emails and +44 7700 900xxx numbers (reserved for fiction). For the Send screen, report every chat app as installed so the list matches an Android phone that has them.
4. Add a 47 pt Android-style status bar (9:41, punch-hole camera, signal, wi-fi, battery) and save as WebP.

Don't edit screenshots by hand or show features the app doesn't have. The page footnote says they're example data.

## Website type
Headings: **Bricolage Grotesque** (SIL Open Font License, self-hosted at `site/assets/fonts/BricolageGrotesque-latin.woff2`). Body: Instrument Sans, the app's font. Accent words in headings are cobalt (`.serif` class, kept for compatibility).
