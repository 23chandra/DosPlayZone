---
version: alpha
name: Ankergames
description: |
  AnkerGames operates in a bold, gaming-centric design landscape with a deep
  dark foundation and vibrant cyan-blue accents that evoke energy, speed, and
  digital immersion. The visual language celebrates indie game culture through
  layered, card-driven layouts where cover art and promotional imagery dominate
  the user's visual journey. Typography pairs a modern, clean sans-serif (Inter)
  with occasional oversized geometric display fonts that command attention. The
  overall mood is approachable yet authoritative—this is a platform designed for
  gamers who value discovery and direct access. Depth comes primarily through
  color blocking and selective micro-shadows rather than heavy elevation,
  creating a sense of flatness that feels contemporary and web-native. The
  design balances informational density with breathing room, using consistent
  spacing rhythms to anchor the eye as users scan through game catalogues,
  trending sections, and social integration panels.
source:
  url: "https://ankergames.net/"
  pagesAnalyzed: 1
  extractedAt: 2026-11-08
  tokensMeasured: true
colors:
  primary: "#2AA9E0"
  on-primary: "#222222"
  ink: "#FFFFFF"
  neutral-1: "#000000"
typography:
  display:
    fontFamily: MOONTANK
    fontSize: 76px
    fontWeight: 400
    lineHeight: 1
    letterSpacing: -2.28px
    textTransform: uppercase
  heading-xl:
    fontFamily: Inter
    fontSize: 36px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: 0px
  heading-lg:
    fontFamily: Inter
    fontSize: 30px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 6px
  heading-md:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0px
    textTransform: capitalize
  heading-sm:
    fontFamily: Inter
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.02
    letterSpacing: -0.17px
  heading-xs:
    fontFamily: Inter
    fontSize: 15px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.15px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0px
  body-lg-loose:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.63
    letterSpacing: 0px
  body-lg-strong:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: 0px
  body-md:
    fontFamily: Inter
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.63
    letterSpacing: 0px
  body-sm:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.43
    letterSpacing: 0px
  body-xs:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: 1.54px
    textTransform: uppercase
  button:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.43
    letterSpacing: 0px
  caption-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.33
    letterSpacing: 0px
  caption-sm-loose:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0px
  caption-sm-strong:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.25
    letterSpacing: 0px
  caption-sm-2:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.33
    letterSpacing: 0.3px
  caption-xs:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: 600
    lineHeight: 1.5
    letterSpacing: -0.11px
  caption-xs-strong:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: 700
    lineHeight: 1.5
    letterSpacing: 0.55px
    textTransform: uppercase
rounded:
  none: 0px
  xs: 8px
  full: 9999px
spacing:
  xxs: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 20px
  xl: 24px
  xxl: 32px
  xxxl: 48px
  section: 80px
  band: 96px
shadows:
  sm: "rgba(0, 0, 0, 0.1) 0px 1px 3px 0px, rgba(0, 0, 0, 0.1) 0px 1px 2px -1px"
  md: "oklab(0.208 -0.00295807 -0.0398905 / 0.1) 0px 25px 50px -12px"
  lg: "rgba(0, 0, 0, 0.1) 0px 10px 15px -3px, rgba(0, 0, 0, 0.1) 0px 4px 6px -4px"
  xl: "oklab(0.723 -0.18885 0.110891 / 0.25) 0px 10px 15px -3px, oklab(0.723 -0.18885 0.110891 / 0.25) 0px 4px 6px -4px"
elevationStrategy: layered-micro
themes:
  derived: light   # the other theme is the site's measured palette
  light:
    bg: "#F8FCFE"
    surface: "#EEF2F4"
    surfaceRaised: "#E7EAEC"
    text: "#12191B"
    textMuted: "#696E6F"
    border: "#D5D9DA"
    accent: "#1777A1"
    accentFg: "#FFFFFF"
    focusRing: "#1D92C5"
    elevation: shadow
  dark:
    bg: "#0F1011"
    surface: "#0F1010"
    surfaceRaised: "#222323"
    text: "#FFFFFF"
    textMuted: "#ABABAC"
    border: "#2C2D2E"
    accent: "#2AA9E0"
    accentFg: "#0B0B0C"
    focusRing: "#2AA9E0"
    elevation: "border+surface"
components:
  button-primary:
    typography: "{typography.body-sm}"
    textColor: "{colors.ink}"
    height: 44px
    padding: "12px 24px 12px 24px"
    boxShadow: "rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0.1) 0px 1px 3px 0px, rgba(0, 0, 0, 0.1) 0px 1px 2px -1px"
    rounded: "{rounded.xs}"
    backgroundColor: "{colors.primary}"
  button-outline:
    textColor: "oklch(0.968 0.007 248.084)"
    border: "1px solid oklch(0.446 0.037 257.291)"
    height: 38px
    padding: "8px 12px 8px 12px"
    fontSize: 14px
    fontFamily: Inter
    fontWeight: 500
    lineHeight: 1.43
    rounded: "{rounded.xs}"
  button-text:
    typography: "{typography.button}"
    textColor: "oklch(0.869 0.02 252.937)"
    height: 40px
    padding: "10px 14px 10px 14px"
  button-icon:
    typography: "{typography.button}"
    textColor: "oklch(0.711 0.035 256.803)"
    height: 36px
    padding: "8px 8px 8px 8px"
    rounded: "{rounded.xs}"
  button-icon-sm:
    typography: "{typography.button}"
    textColor: "oklch(0.711 0.035 256.803)"
    height: 20px
    rounded: "3.35544e+07px"
  card:
    typography: "{typography.body-lg}"
    textColor: "{colors.neutral-1}"
  navigation:
    typography: "{typography.body-lg}"
    textColor: "{colors.neutral-1}"
    height: 40px
  footer:
    typography: "{typography.body-lg}"
    textColor: "{colors.neutral-1}"
    padding: "40px 24px 40px 24px"
  link:
    typography: "{typography.body-lg}"
    textColor: "{colors.neutral-1}"
    rounded: 6px
  link-sm:
    typography: "{typography.body-lg}"
    textColor: "oklch(0.869 0.02 252.937)"
    padding: "10px 16px 10px 16px"
states:
  input-focus:
    target: input
    state: focus
    outline: "rgba(0, 0, 0, 0) solid 2px"
    borderColor: "oklch(0.546 0.245 262.881)"
    outlineColor: "rgba(0, 0, 0, 0)"
    outlineWidth: 2px
  input-hover:
    target: input
    state: hover
    borderColor: "rgba(0, 0, 0, 0)"
    backgroundColor: currentcolor
  link-hover:
    target: link
    state: hover
    opacity: 0.8
  other-hover:
    target: other
    state: hover
    backgroundColor: "rgba(0, 187, 127, 0.3)"
  card-hover:
    target: card
    state: hover
    opacity: 0.8
  nav-hover:
    target: nav
    state: hover
    borderColor: currentcolor
breakpoints:
  - width: 375
    containerWidth: 375
    gridColumns: 4
    navLinksVisible: 26
    menuToggleVisible: true
    headingPx: 20
    bodyPx: 16
    sectionPaddingX: 24
  - width: 768
    containerWidth: 768
    gridColumns: 7
    navLinksVisible: 27
    menuToggleVisible: true
    headingPx: 30
    bodyPx: 16
    sectionPaddingX: 24
  - width: 1024
    containerWidth: 1024
    gridColumns: 5
    navLinksVisible: 31
    menuToggleVisible: true
    headingPx: 36
    bodyPx: 16
    sectionPaddingX: 24
  - width: 1280
    containerWidth: 1232
    gridColumns: 7
    navLinksVisible: 33
    menuToggleVisible: true
    headingPx: 36
    bodyPx: 16
    sectionPaddingX: 24
  - width: 1440
    containerWidth: 1280
    gridColumns: 7
    navLinksVisible: 33
    menuToggleVisible: true
    headingPx: 36
    bodyPx: 16
    sectionPaddingX: 24
coverage:
  statesFound: 62
  gradientsFound: 0
  rolesUnassigned: 1
  archetypesUnnamed: 0
  archetypesDetected: 0
  responsiveMeasured: true
  stylesheetsBlocked: false
  semanticRampDeclared: false
---

# Design System Inspired by AnkerGames

## 1. Visual Theme & Atmosphere

AnkerGames operates in a bold, gaming-centric design landscape with a deep dark foundation and vibrant cyan-blue accents that evoke energy, speed, and digital immersion. The visual language celebrates indie game culture through layered, card-driven layouts where cover art and promotional imagery dominate the user's visual journey. Typography pairs a modern, clean sans-serif (Inter) with occasional oversized geometric display fonts that command attention. The overall mood is approachable yet authoritative—this is a platform designed for gamers who value discovery and direct access. Depth comes primarily through color blocking and selective micro-shadows rather than heavy elevation, creating a sense of flatness that feels contemporary and web-native. The design balances informational density with breathing room, using consistent spacing rhythms to anchor the eye as users scan through game catalogues, trending sections, and social integration panels.

### Key Characteristics

- Deep dark foundation (`#000000`) with pure white text for stark contrast and legibility
- Cyan-blue (`#2AA9E0`) primary accent used for CTAs, active states, and brand moments
- Minimal shadows; elevation relies on color separation and micro-layering
- Pill-shaped button geometry (`{rounded.full}`) contrasts with sharp card edges (`{rounded.none}`)
- Generous spacing scale enabling both dense grids and spacious hero sections
- Display-weight typography at large sizes creates visual hierarchy without hierarchy clutter
- Gaming-forward color palette in content (game covers) anchors discovery while UI remains neutral

## 2. Color Palette & Roles

### Primary

- **Primary Brand** (`{colors.primary}` — `#2AA9E0`): Used for primary CTAs ("Download Now", "Sign up"), active navigation indicators, accent strokes, and interactive state feedback. The brand's dominant accent, consistently applied across all actionable elements.

### Neutral Scale

- **Ink** (`{colors.ink}` — `#FFFFFF`): Primary text and headings on dark backgrounds. The dominant typographic color throughout the platform.
- **On Primary** (`{colors.on-primary}` — `#222222`): Label and secondary text color, primarily used for descriptive content and supporting information.
- **Neutral Base** (`{colors.neutral-1}` — `#000000`): Deep black surface color forming the page background and foundation layer. Creates maximum contrast with white text.

## 3. Typography Rules

### Font Family

**Primary:** Inter (sans-serif)

- Fallback stack: `Inter, system-ui, -apple-system, sans-serif`

**Display:** MOONTANK (decorative, display-weight)

- Fallback stack: `MOONTANK, serif`

### Hierarchy

| Role | Font | Size | Weight | Line Height | Letter Spacing | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| Display | MOONTANK | 76px | 400 | 1.0 | -2.28px | Uppercase; hero-scale branding or section headers |
| Heading XL | Inter | 36px | 700 | 1.25 | 0px | Main content headings; measured on h2 |
| Heading LG | Inter | 30px | 700 | 1.2 | 6px | Large section headings; tight tracking |
| Heading MD | Inter | 20px | 600 | 1.4 | 0px | Capitalized; card titles and subsections |
| Heading SM | Inter | 17px | 700 | 1.02 | -0.17px | Compact headings; tight tracking |
| Heading XS | Inter | 15px | 700 | 1.2 | -0.15px | Small labels and badges |
| Body LG | Inter | 16px | 400 | 1.5 | 0px | Primary body text and links |
| Body LG Loose | Inter | 16px | 400 | 1.63 | 0px | Body text with expanded line spacing |
| Body LG Strong | Inter | 16px | 500 | 1.5 | 0px | Emphasized body text |
| Body MD | Inter | 15px | 400 | 1.63 | 0px | Secondary body text |
| Body SM | Inter | 14px | 600 | 1.43 | 0px | Compact body; medium weight |
| Button | Inter | 14px | 400 | 1.43 | 0px | CTA button labels |
| Caption SM | Inter | 12px | 400 | 1.33 | 0px | Small supplementary text |
| Caption SM Loose | Inter | 12px | 400 | 1.5 | 0px | Small text with expanded line spacing |
| Caption SM Strong | Inter | 12px | 500 | 1.25 | 0px | Small emphasized text |
| Caption SM Spacing | Inter | 12px | 500 | 1.33 | 0.3px | Small text with tracking |
| Caption XS | Inter | 11px | 600 | 1.5 | -0.11px | Tiny labels; semi-bold weight |
| Caption XS Strong | Inter | 11px | 700 | 1.5 | 0.55px | Uppercase tiny labels; bold weight |
| Body XS | Inter | 11px | 500 | 1.5 | 0.28px | Uppercase; compact metadata |

### Principles

- **Contrast-driven:** White text on black backgrounds ensures readability without compromise; headings and CTAs scale to command visual attention.
- **Tracking discipline:** Negative letter-spacing on larger display and heading sizes (down to -2.28px) adds geometric precision and gaming-forward energy.
- **Hierarchy through scale and weight:** Body text remains at 14–16px; headings jump to 17px and above. Weight variation (400 normal, 500 medium, 600–700 bold) reinforces importance.
- **Line height breathing:** Body text enjoys 1.5–1.63 line height for readability; headings compress to 1.0–1.25 for visual punch.
- **Uppercase for metadata:** Small captions and labels use uppercase with generous letter-spacing to signal secondary information.

## 4. Component Stylings

### Buttons

#### Primary Button

- **Background:** `{colors.primary}` (`#2AA9E0`)
- **Text Color:** `{colors.ink}` (`#FFFFFF`)
- **Padding:** `{spacing.md}` 24px / `{spacing.sm}` 12px (horizontal / vertical)
- **Height:** 44px
- **Font:** `{typography.button}` (14px, 400, 1.43 line-height)
- **Border Radius:** `{rounded.full}` (9999px — pill shape)
- **Border:** None
- **Box Shadow:** `rgba(0, 0, 0, 0.1) 0px 1px 3px 0px, rgba(0, 0, 0, 0.1) 0px 1px 2px -1px`
- **Hover State:** Filter applied (brightness adjustment); opacity reduces to 0.8

#### Outline Button

- **Background:** Transparent (`rgba(0, 0, 0, 0)`)
- **Text Color:** `oklch(0.968 0.007 248.084)` (near-white)
- **Padding:** `{spacing.xs}` 8px / 12px (horizontal / vertical)
- **Height:** 38px
- **Font:** `{typography.button}` (14px, 500, 1.43 line-height)
- **Border Radius:** `{rounded.xs}` (8px)
- **Border:** 1px solid `oklch(0.446 0.037 257.291)` (dark blue-gray)

#### Text Button

- **Background:** Transparent (`rgba(0, 0, 0, 0)`)
- **Text Color:** `oklch(0.869 0.02 252.937)` (light blue)
- **Padding:** 10px 14px (horizontal / vertical)
- **Height:** 40px
- **Font:** `{typography.button}` (14px, 400, 1.43 line-height)
- **Border Radius:** `{rounded.none}` (0px — sharp)
- **Border:** None

#### Icon Button

- **Background:** Transparent (`rgba(0, 0, 0, 0)`)
- **Text Color / Icon Color:** `oklch(0.711 0.035 256.803)` (medium blue)
- **Width / Height:** 36px
- **Padding:** `{spacing.xs}` (8px on all sides)
- **Border Radius:** `{rounded.xs}` (8px)
- **Border:** None

#### Small Icon Button

- **Background:** Transparent (`rgba(0, 0, 0, 0)`)
- **Icon Color:** `oklch(0.711 0.035 256.803)`
- **Width / Height:** 20px
- **Padding:** 0px (icon centered)
- **Border Radius:** `{rounded.full}` (9999px — circular)
- **Border:** None

### Cards & Containers

#### Game Card (Default)

- **Background:** `rgba(0, 0, 0, 0)` (transparent; imagery and border define card)
- **Border Radius:** `{rounded.none}` (0px — sharp corners)
- **Border:** None
- **Shadow:** None (flat)
- **Padding:** 0px (imagery edge-to-edge)
- **Hover State:** Opacity transitions to 0.8; card does not lift

#### Community / Social Card (Promo Banner)

- **Background:** Solid color (e.g., brand blue, orange, green, purple per role — derived from hero CTAs and social sections)
- **Text Color:** `{colors.ink}` (`#FFFFFF`)
- **Border Radius:** `{rounded.xs}` (8px)
- **Padding:** `{spacing.lg}` (20px) horizontally, `{spacing.md}` (16px) vertically
- **Font:** `{typography.body-lg}` (16px, 400, 1.5)
- **Shadow:** None (flat, color-blocked elevation)
- **Hover State:** Background shifts slightly; text remains white

### Inputs & Forms

#### Text Input (Focus State)

- **Border Color:** `oklch(0.546 0.245 262.881)` (bright blue ring)
- **Outline:** 2px solid, transparent offset
- **Box Shadow:** Ring shadow applied (browser focus ring)
- **Background:** Default (no fill change on focus)

### Navigation

#### Primary Navigation

- **Background:** Transparent on light/dark contexts; hover applies color-mix overlay
- **Text Color:** `{colors.ink}` or `{colors.on-primary}` depending on context
- **Font:** `{typography.body-lg}` (16px, 400, 1.5)
- **Height:** 40px
- **Padding:** Horizontal spacing per link; no vertical padding (text-aligned)
- **Border Radius:** `{rounded.none}` (0px — sharp)
- **Border:** None
- **Hover State:** Background becomes `color-mix(in oklab, var(--primary-color) 10%, transparent)` or `20%` depending on variant; text color may shift to primary brand

## 5. Layout Principles

### Spacing System

Base unit: `{spacing.xs}` = 8px

**Scale:**

- `{spacing.xxs}` = 4px (micro-spacing, borders)
- `{spacing.xs}` = 8px (tight spacing, inline elements)
- `{spacing.sm}` = 12px (small spacing, label-to-element)
- `{spacing.md}` = 16px (default padding/margins)
- `{spacing.lg}` = 20px (comfortable spacing, card padding)
- `{spacing.xl}` = 24px (button padding, section margins)
- `{spacing.xxl}` = 32px (section breaks, grid gaps)
- `{spacing.xxxl}` = 48px (major section separation)
- `{spacing.section}` = 80px (page section vertical spacing)
- `{spacing.band}` = 96px (hero/band vertical spacing)

**Usage Context:**

- Inline elements and badges: `{spacing.xs}` to `{spacing.sm}`
- Card padding, button CTA padding: `{spacing.md}` to `{spacing.lg}`
- Section margins, grid gaps: `{spacing.xl}` to `{spacing.xxxl}`
- Hero sections and full-width bands: `{spacing.section}` to `{spacing.band}`

### Grid & Container

- **Max Width Container:** 1280px (measured at 1440px viewport; constrained to 1232px at 1280px viewport)
- **Mobile Container:** Full width with `{spacing.xl}` (24px) padding on left/right
- **Column Strategy:**
  - 375px (mobile): 4 columns with flexible spanning
  - 768px (tablet): 7 columns
  - 1024px (desktop): 5 columns
  - 1280px+ (large desktop): 7 columns
- **Game Grid:** 6-column card layout at desktop; 2–3 columns at tablet; 1 column mobile
- **Hero Section:** Full-width bleed with content overlay; no container constraint on background imagery
- **Section Pattern:** Left-aligned content at `{spacing.xl}` (24px) horizontal padding; sections stack vertically at `{spacing.section}` (80px) and `{spacing.band}` (96px)

### Whitespace Philosophy

The design embraces negative space as a tool for focus and rhythm. Game cards sit in generous gutters, allowing imagery to breathe and preventing visual clutter. Hero sections use full-height vertical breathing (`{spacing.band}` = 96px top/bottom) to anchor narrative moments. Between sections, `{spacing.section}` (80px) creates a measurable pause for user scanning. Inline text maintains healthy line-height ratios (1.5–1.63) to avoid cramping; headings compress slightly (1.2–1.25) for visual weight. Buttons and form elements receive consistent `{spacing.md}` internal padding, ensuring touch-friendly targets and visual clarity.

### Border Radius Scale

- **Sharp / Flat:** `{rounded.none}` = 0px (game cards, containers, text buttons)
- **Subtle Rounding:** `{rounded.xs}` = 8px (input fields, icon buttons, secondary buttons, small promo cards)
- **Pill / Circular:** `{rounded.full}` = 9999px (primary CTA buttons, small icon buttons, circular avatars)

**Component Assignments:**

- Game card images: `{rounded.none}`
- Primary buttons: `{rounded.full}`
- Secondary/outline buttons: `{rounded.xs}`
- Input fields: `{rounded.xs}`
- Icon buttons (large): `{rounded.xs}`
- Icon buttons (small): `{rounded.full}`
- Text buttons: `{rounded.none}`

### Border Widths

- **Hairline:** 1px (outline buttons, input focus ring)
- **Standard:** Not independently used; all borders are 1px or 0px (none)

## 6. Depth & Elevation

| Level | Treatment | Use |
| --- | --- | --- |
| Flat | No shadow, no elevation; relies on color and typography | Game cards, background surfaces, text elements |
| Micro | `rgba(0, 0, 0, 0.1) 0px 1px 3px 0px, rgba(0, 0, 0, 0.1) 0px 1px 2px -1px` | Primary buttons (subtle shadow for tactile feedback) |
| Custom MD | `oklab(0.208 -0.00295807 -0.0398905 / 0.1) 0px 25px 50px -12px` | Hover states, interactive lift (custom color space) |
| Custom LG | `rgba(0, 0, 0, 0.1) 0px 10px 15px -3px, rgba(0, 0, 0, 0.1) 0px 4px 6px -4px` | Modals, dropdowns, overlays |
| Custom XL | `oklab(0.723 -0.18885 0.110891 / 0.25) 0px 10px 15px -3px, oklab(0.723 -0.18885 0.110891 / 0.25) 0px 4px 6px -4px` | Floating elements, tooltips, focus states |

**Shadow Philosophy:**

The elevation strategy is **layered-micro**, favoring near-transparent shadow layers stacked for barely-there depth rather than heavy dramatic shadows. Buttons receive a single-tier micro-shadow (1px / 3px blur) to signal clickability without dominating the layout. Hover and interactive states introduce subtle custom shadows in oklab color space, adding depth without lifting elements dramatically off the page. The system avoids harsh, long-distance shadows; instead, depth emerges from color blocking (dark background vs. light cards), typography weight, and opacity shifts. This approach keeps the interface feeling flat, modern, and web-native while maintaining visual hierarchy.

### Opacity Levels

- **3%** (0.03) — Minimal overlay or translucence; almost imperceptible
- **12%** (0.12) — Light shadow or tint; used in hover states
- **60%** (0.60) — Medium emphasis; disabled or secondary states
- **70%** (0.70) — Significant opacity; focus or highlight states
- **80%** (0.80) — High visibility; hover on cards and links reduces to this
- **95%** (0.95) — Near-opaque; slight translucence for glass-morphic effects

### Z-index / Layering

- **Base / Content:** z-index 1, 2, 3, 4 (standard stacking for layout flows)
- **Dropdown / Menus:** z-index 10, 20, 30, 40 (progressive layering for nested menus and overlays)

Dropdowns and popover menus layer above base content via z-index escalation; multiple nested levels (10, 20, 30, 40) ensure predictable stacking when multiple dropdowns or modals coexist.

## 7. Do's and Don'ts

### Do

- **Use the primary brand blue (`#2AA9E0`) for all primary CTAs.** Every "Download Now," "Sign up," or main action button should use this color to reinforce brand recognition and drive user action.
- **Maintain sharp card corners (`{rounded.none}` = 0px) for game cards and containers.** Sharpness reflects the gaming and tech culture AnkerGames serves; it feels intentional, not soft.
- **Apply pill-shaped buttons (`{rounded.full}`) for all primary and high-emphasis CTAs.** The circular geometry reads as modern, friendly, and distinctly different from text links.
- **Space sections vertically using `{spacing.section}` (80px) and `{spacing.band}` (96px) multiples.** This rhythm creates a measurable, predictable flow that feels intentional and professional.
- **Keep text contrast high.** White (`#FFFFFF`) on black (`#000000`) is the default; never soften this unless explicitly layering translucent overlays.
- **Use uppercase sparingly for small labels and metadata.** All-caps body text is hard to scan; reserve uppercase for badges, captions, and system-level information.
- **Layer shadows subtly.** Multi-layer micro-shadows (the sm/md/lg shadow tokens) create depth without drama; use them on interactive elements (buttons, hover states, modals).
- **Align buttons, inputs, and interactive elements to the `{spacing.xs}` / `{spacing.md}` padding grid.** Consistency in touch targets (min 44px height for buttons) ensures mobile usability.

### Don't

- **Don't use soft, low-contrast text colors for body copy.** Avoid grays or subdued hues; stick to white or high-contrast neutrals on the dark background.
- **Don't round card corners on game imagery.** Cards are sharp (`{rounded.none}`); only apply rounding to buttons and input fields.
- **Don't mix border-radius strategies within a single component group.** If text buttons are sharp, keep all text buttons sharp; if secondary buttons are 8px radius, keep that consistent.
- **Don't add semantic color roles (error red, success green) that aren't measured in the design system.** The system declares no explicit error/success/warning states; avoid inventing a status palette.
- **Don't exceed the max-width container (1280px) on desktop layouts.** Content should center and constrain at large viewports to maintain readability and visual hierarchy.
- **Don't use heavy shadows for depth.** The system favors color blocking and micro-layers over dramatic drop shadows; avoid 20px+ blur distances or high opacity shadows.
- **Don't compress line-height below 1.2 on body text.** Headings can compress to 1.0–1.2, but body text needs 1.5+ for readability on dark backgrounds.
- **Don't apply the MOONTANK display font to anything smaller than 30px or for body content.** It's a hero-scale, decorative typeface; Inter is the workhouse for all functional text.

## 8. Responsive Behavior

### Breakpoints

| Viewport | Max Content Width | Grid Columns | Nav Visible Links | Menu Toggle | Display Size | Body Size | Section Padding X |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 375px | 375px | 4 | 26 visible | Yes | 20px | 16px | 24px |
| 768px | 768px | 7 | 27 visible | Yes | 30px | 16px | 24px |
| 1024px | 1024px | 5 | 31 visible | Yes | 36px | 16px | 24px |
| 1280px | 1232px | 7 | 33 visible | Yes | 36px | 16px | 24px |
| 1440px | 1280px | 7 | 33 visible | Yes | 36px | 16px | 24px |

**Key Changes:**

- **Mobile (375px):** Single-column game grids; hero text compressed; navigation menu toggle active.
- **Tablet (768px):** Expands to 2–3 column game grids; heading size increases to 30px; navigation still visible but compressed.
- **Desktop (1024px):** Full 5–7 column grids; heading size stabilizes at 36px; navigation fully expanded.
- **Large Desktop (1280px+):** Content constrains to max-width; column count increases to 7; heading and body text remain at ceiling sizes.

### Touch Targets

- **Minimum button height:** 44px (primary CTA standard)
- **Minimum button width:** 40px (secondary buttons, icon buttons)
- **Minimum link tap area:** 44px × 44px (derived from button heights)
- **Spacing between interactive elements:** `{spacing.md}` (16px minimum) to prevent accidental taps
- **Game card touch area:** Full card is tappable; minimum card height ~200px on mobile, ~300px on desktop

### Collapsing Strategy

- **Hero text scaling:** Largest headings reduce from 36px (desktop) to 30px (tablet) to 20px (mobile), maintaining readable proportions.
- **Navigation collapse:** At 375px, navigation menu toggles to a hamburger or dropdown; at 768px+, inline navigation appears with visible link count increasing with viewport width.
- **Grid column reduction:** Game cards stack from 5–7 columns (desktop) to 3 columns (tablet) to 1–2 columns (mobile) to maintain readable card proportions.
- **Padding reduction:** Section horizontal padding remains consistent at `{spacing.xl}` (24px) across breakpoints; vertical spacing maintains multiples of `{spacing.section}` (80px).
- **Card image scaling:** Full-width on mobile; constrained to grid column width on desktop.
- **Social promo cards:** Horizontal stacking on desktop; single-column stack on mobile; promo banners may shrink text size but maintain color and impact.

## 9. Agent Prompt Guide

### Quick Color Reference

- **Primary CTA:** Primary Brand (`#2AA9E0`) — Use for "Download Now," "Sign up," and all main action buttons
- **Background / Canvas:** Neutral Base (`#000000`) — Page foundation and deep surfaces
- **Heading & Primary Text:** Ink (`#FFFFFF`) — All major headings and primary body text
- **Secondary Text / Labels:** On Primary (`#222222`) — Descriptive copy, metadata, and supporting information
- **Decorative / Neutral:** Neutral Base (`#000000`) — No assigned semantic role; used as base or visual anchor

### Iteration Guide

1. **All primary CTAs must use `#2AA9E0` with pill-shaped borders (`{rounded.full}`).** This is the signature interaction pattern; deviations break brand consistency.

2. **Game cards stay sharp (`{rounded.none}` = 0px) and receive no shadow.** Only outline borders or color blocks define card edges; hover reduces card opacity to 0.8.

3. **Body text is always white (`#FFFFFF`) on black (`#000000`) backgrounds.** Do not soften contrast; use high-contrast combinations for primary readability.

4. **Headings use Inter bold or semi-bold (700 or 600 weight) in sizes 17px–36px.** The MOONTANK display font (`{typography.display}` = 76px) is hero-only; smaller headings are always Inter.

5. **Buttons use `{spacing.md}` (16px) horizontal padding and `{spacing.sm}` (12px) vertical padding, for a 44px total height.** Secondary buttons shrink to 38px; icon buttons adapt to 20px or 36px.

6. **Sections vertically space with `{spacing.section}` (80px) or `{spacing.band}` (96px).** This rhythm is fundamental to layout flow; maintain it across all screen sizes.

7. **Shadows are subtle and multi-layered; avoid single drop-shadows over 5px blur.** Use the provided shadow tokens (sm, md, lg, xl); they stack near-transparent layers for depth without drama.

8. **Navigation collapses at 375px; menu toggle appears.** At 768px+, nav links become visible; the count increases with viewport width (26 → 27 → 31 → 33 links visible).

9. **Game grids scale responsively: 1–2 columns mobile, 3 columns tablet, 5–7 columns desktop.** Maintain consistent card aspect ratios and padding between cards.

10. **All interactive elements (buttons, inputs, links) are keyboard-accessible with visible focus states.** Focus states apply outline or border-color shifts (e.g., blue ring on input focus).

## 10. Known Gaps

- **No semantic status colors extracted.** The site does not expose error, success, or warning color states in its measured styles. A status colour ramp (red/yellow/green) does not exist in this system; do not invent one.

- **No gradients or decorative mesh backgrounds measured.** The system relies entirely on solid colors, typography, and imagery for visual interest; gradient overlays or color meshes are not part of the extracted palette.

- **One unassigned neutral color (`#000000`) included for reference.** This color serves as the page background and has no additional semantic role; it is decorative only.

- **Hover / active / disabled state detail incomplete.** Interaction states were partially extracted from stylesheets (opacity shifts, filter effects, border-color changes on hover), but not all components' full focus / active / disabled states are documented. Implement standard browser focus-visible defaults where states are absent.

- **Dark mode / light mode not measured.** Only one theme was sampled (dark foundation with white text); if a light mode exists on the site, it was not analyzed. The system as documented covers the dark theme only.

- **Surfaces behind authentication not visited.** Only the public homepage and game discovery sections were analyzed. User dashboards, account settings, or gated content may have different styling not captured here.

- **Gradient overlays on hero imagery not systematized.** The hero section features gradient overlays (dark-to-transparent) on game cover art, but these are content-dependent and not part of the component palette.

- **Animation and transition timings not extracted.** The design system addresses static styling only; micro-interactions, fade durations, and entrance animations are not documented.

- **Custom oklab() color-space shadows included but may require normalization.** Some shadow values use oklab color notation (e.g., `oklab(0.208 -0.00295807 -0.0398905 / 0.1)`); ensure browser compatibility or convert to `rgba()` equivalents for production.
