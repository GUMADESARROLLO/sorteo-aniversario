---
name: Grand Prix Tombola
colors:
  surface: '#0b1326'
  surface-dim: '#0b1326'
  surface-bright: '#31394d'
  surface-container-lowest: '#060e20'
  surface-container-low: '#131b2e'
  surface-container: '#171f33'
  surface-container-high: '#222a3d'
  surface-container-highest: '#2d3449'
  on-surface: '#dae2fd'
  on-surface-variant: '#d0c6ab'
  inverse-surface: '#dae2fd'
  inverse-on-surface: '#283044'
  outline: '#999077'
  outline-variant: '#4d4732'
  surface-tint: '#e9c400'
  primary: '#fff6df'
  on-primary: '#3a3000'
  primary-container: '#ffd700'
  on-primary-container: '#705e00'
  inverse-primary: '#705d00'
  secondary: '#b6c4ff'
  on-secondary: '#05297a'
  secondary-container: '#264191'
  on-secondary-container: '#9db2ff'
  tertiary: '#fff4f3'
  on-tertiary: '#68001a'
  tertiary-container: '#ffcecf'
  on-tertiary-container: '#bf0037'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#ffe16d'
  primary-fixed-dim: '#e9c400'
  on-primary-fixed: '#221b00'
  on-primary-fixed-variant: '#544600'
  secondary-fixed: '#dce1ff'
  secondary-fixed-dim: '#b6c4ff'
  on-secondary-fixed: '#00164e'
  on-secondary-fixed-variant: '#264191'
  tertiary-fixed: '#ffdada'
  tertiary-fixed-dim: '#ffb3b6'
  on-tertiary-fixed: '#40000c'
  on-tertiary-fixed-variant: '#920028'
  background: '#0b1326'
  on-background: '#dae2fd'
  surface-variant: '#2d3449'
typography:
  display-hero:
    fontFamily: Anybody
    fontSize: 72px
    fontWeight: '800'
    lineHeight: 80px
    letterSpacing: -0.04em
  display-hero-mobile:
    fontFamily: Anybody
    fontSize: 48px
    fontWeight: '800'
    lineHeight: 52px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Anybody
    fontSize: 40px
    fontWeight: '700'
    lineHeight: 48px
  headline-lg-mobile:
    fontFamily: Anybody
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 38px
  result-number:
    fontFamily: Space Grotesk
    fontSize: 56px
    fontWeight: '700'
    lineHeight: 60px
    letterSpacing: 0.1em
  body-lg:
    fontFamily: Hanken Grotesk
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Hanken Grotesk
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  label-caps:
    fontFamily: Space Grotesk
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.05em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 8px
  section-gap-desktop: 80px
  section-gap-mobile: 48px
  grid-margin: 24px
  grid-gutter: 20px
  container-max: 1280px
---

## Brand & Style
The brand personality is high-octane, celebratory, and premium. It targets an audience seeking the thrill of high-stakes rewards, blending the prestige of luxury automotive culture with the accessible excitement of a digital festival. The UI must evoke a "winner’s circle" atmosphere—vibrant, urgent, and prestigious.

The design style is **Glassmorphism mixed with High-Contrast / Bold** elements. We utilize deep, multi-layered backgrounds with frosted glass surfaces to create depth, while "winning" elements (prizes, numbers, call-to-actions) utilize glowing highlights and intense color pops to command attention. The interface should feel like a high-end physical event dashboard brought to life with digital fluidity.

## Colors
The palette is anchored in **Deep Blue (#1E3A8A)** to provide a professional, trustworthy, and night-sky-like backdrop. **Gold (#FFD700)** serves as the primary action color, symbolizing the grand prize and luxury. **Red (#E11D48)** is used strategically for urgency (countdown timers, limited tickets) and high-energy accents.

- **Primary (Gold):** Used for primary buttons, winning numbers, and trophy icons.
- **Secondary (Deep Blue):** Used for the main interface surfaces and deep shadows.
- **Tertiary (Red):** Used for notifications, live indicators, and "Sold Out" states.
- **Neutral:** A very dark slate/navy used for the base background to make the glass effects pop.

## Typography
The typography is designed for impact and clarity. **Anybody** provides a variable, expressive headline style that feels fast and modern. **Hanken Grotesk** offers a clean, contemporary feel for body text, ensuring readability during the registration process. **Space Grotesk** is reserved for technical data, ticket numbers, and labels to lean into the "precision engineering" aspect of the car prizes.

Large display sizes should use tighter letter spacing for a more aggressive, cinematic look. For the tombola results, use the `result-number` role to ensure winning digits are the most prominent visual element on the screen.

## Layout & Spacing
The layout follows a **12-column fluid grid** for desktop and a **4-column grid** for mobile. We use a generous 8px base unit to maintain a rhythmic, spacious feel that prevents the "vibrant" colors from becoming overwhelming.

- **Desktop:** Centralized content with wide margins. Use asymmetrical placements for car images to create a sense of movement.
- **Mobile:** Full-width glass cards with 16px horizontal padding.
- **Visual Rhythm:** Sections are separated by large gaps to allow background "glow" effects to breathe and define the visual hierarchy.

## Elevation & Depth
Depth is achieved through **Glassmorphism** rather than traditional shadows. 
- **Tier 1 (Base):** Deep neutral navy background with subtle radial gradients of blue and gold.
- **Tier 2 (Cards):** Translucent glass surfaces (`glass_background`) with a `20px` backdrop-blur and a thin, `1px` semi-transparent border (`glass_border`).
- **Tier 3 (Active/Winner):** Elements use outer glows (`accent_glow`) instead of dark shadows to simulate light emission. 

Animations should be "snappy yet smooth," using `cubic-bezier(0.34, 1.56, 0.64, 1)` for entrance transitions to give a tactile, springy feel to winning notifications.

## Shapes
We use a **Rounded** shape language to balance the technical "Space Grotesk" type with a friendly, accessible feel. 
- **Standard Cards:** 1rem (16px) corner radius.
- **Primary Buttons:** 0.5rem (8px) for a slightly sharper, more "action-oriented" look.
- **Ticket Tags:** Full pill-shaped (rounded-full) to mimic the look of a physical raffle ticket or entry pass.

## Components
- **Buttons:** The primary "Buy Ticket" button should have a Gold gradient, high-contrast black text, and a subtle pulsating glow.
- **Result Chips:** Used for drawn numbers. These should be circular glass orbs with a thick Gold border and centered `result-number` text.
- **Prize Cards:** Feature a large, high-resolution car image that breaks the top boundary of the card (z-index layering). The background of the card uses the frosted glass effect.
- **Countdown Timer:** Monospaced numbers using `Space Grotesk` inside small, dark semi-transparent boxes with a Red top-border to indicate urgency.
- **Live Feed List:** A vertical list of recent winners using low-opacity glass rows, with the "Gold" color reserved only for the winner's name and prize.
- **Input Fields:** Dark, recessed backgrounds with a `1px` border that glows Gold upon focus.