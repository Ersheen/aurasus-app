---
name: AURASUS
colors:
  surface: '#131313'
  surface-dim: '#131313'
  surface-bright: '#3a3939'
  surface-container-lowest: '#0e0e0e'
  surface-container-low: '#1c1b1b'
  surface-container: '#201f1f'
  surface-container-high: '#2a2a2a'
  surface-container-highest: '#353534'
  on-surface: '#e5e2e1'
  on-surface-variant: '#c2caad'
  inverse-surface: '#e5e2e1'
  inverse-on-surface: '#313030'
  outline: '#8c9479'
  outline-variant: '#424933'
  surface-tint: '#9fd800'
  primary: '#ffffff'
  on-primary: '#253600'
  primary-container: '#b6f700'
  on-primary-container: '#4f6e00'
  inverse-primary: '#4a6700'
  secondary: '#ecb2ff'
  on-secondary: '#520071'
  secondary-container: '#cf5cff'
  on-secondary-container: '#480063'
  tertiary: '#ffffff'
  on-tertiary: '#00363a'
  tertiary-container: '#7df4ff'
  on-tertiary-container: '#006f77'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#b6f700'
  primary-fixed-dim: '#9fd800'
  on-primary-fixed: '#141f00'
  on-primary-fixed-variant: '#374e00'
  secondary-fixed: '#f8d8ff'
  secondary-fixed-dim: '#ecb2ff'
  on-secondary-fixed: '#320047'
  on-secondary-fixed-variant: '#74009f'
  tertiary-fixed: '#7df4ff'
  tertiary-fixed-dim: '#00dbe9'
  on-tertiary-fixed: '#002022'
  on-tertiary-fixed-variant: '#004f54'
  background: '#131313'
  on-background: '#e5e2e1'
  surface-variant: '#353534'
typography:
  headline-xl:
    fontFamily: Space Grotesk
    fontSize: 48px
    fontWeight: '700'
    lineHeight: 52px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Space Grotesk
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 36px
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: Space Grotesk
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 32px
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-sm:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-mono:
    fontFamily: Space Mono
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.05em
  label-data:
    fontFamily: Space Mono
    fontSize: 10px
    fontWeight: '400'
    lineHeight: 12px
spacing:
  unit: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 40px
  container-max: 1200px
  gutter: 16px
---

## Brand & Style
The design system targets an edgy, Gen-Z audience seeking an anonymous digital sanctuary. The aesthetic combines **Cyber-security/Incognito** utility with **Vapor-Brutalist** energy. It is a high-contrast environment where raw data meets emotive expression.

The visual narrative is "Anonymous but Expressive." We achieve this through:
- **Dark-First Immersion:** A foundation of deep blacks to provide a sense of security and "incognito" browsing.
- **Neon Pulse:** High-energy accents that act as thermal heat maps for activity and emotion.
- **Digital Artifacts:** Monospaced data readouts and subtle scan-line textures that reinforce the technical, "hacker-lite" persona.
- **Fluid Anonymity:** Replacing human identity with abstract "Aura" glyphs—generative, geometric shapes that shift and glow based on user sentiment.

## Colors
This design system utilizes a high-contrast, "void" palette. The background is pinned to absolute black to allow neon accents to appear as if they are emitting light.

- **Primary (Acid Green):** Used for primary actions, success states, and "Active" aura signals.
- **Secondary (Electric Purple):** Used for deep emotive threads, notifications, and "Intense" aura signals.
- **Tertiary (Neon Cyan):** Used for audio-visualizers, links, and "Cool/Calm" aura signals.
- **Neutral/Surface:** Dark grays create depth without breaking the dark-mode immersion. Use `#1A1A1A` for cards and `#262626` for subtle borders or hover states.

## Typography
The typographic hierarchy creates a tension between bold, expressive headlines and cold, clinical metadata.

- **Space Grotesk** is used for headlines to provide a modern, slightly "off-beat" geometric look that feels aggressive and fresh.
- **Inter** provides high legibility for long-form text confessions and comments, ensuring the "unfiltered" content remains readable.
- **Space Mono** is reserved for UI labels, timestamps, and "system" data. All technical information should be set in Mono to reinforce the incognito aesthetic.

## Layout & Spacing
The layout follows a tight 4px baseline grid. Content is organized into a fluid 12-column grid for desktop, collapsing to a single column with 16px margins on mobile.

- **Asymmetry:** Occasionally break the grid with offset "glitch" elements or overlapping "Aura" glyphs to prevent the UI from feeling too corporate.
- **Density:** High density is preferred for "feed" views to mimic terminal outputs.
- **Safe Areas:** Ensure interactive neon elements have at least 12px of internal padding to prevent visual bleeding.

## Elevation & Depth
In this design system, depth is not created with traditional soft shadows, but through **Tonal Stacking** and **Luminescence**.

- **Z-0 (Background):** `#0A0A0A`.
- **Z-1 (Cards):** Glassmorphic surfaces using `#1A1A1A` at 80% opacity with a 12px backdrop blur.
- **Z-2 (Overlays):** Absolute black with a 1px border of Acid Green or Electric Purple at 30% opacity.
- **Glow (Lighting):** Instead of drop shadows, use `box-shadow: 0 0 15px [accent_color]40` to create a neon "halo" effect for active states and critical buttons.

## Shapes
The design system uses a **Hard-Edge (0px)** philosophy to emphasize the "brutalist/cyber" nature of the platform.

- **Buttons & Inputs:** Strict 90-degree angles.
- **Cards:** 0px radius, but may feature "clipped corners" (45-degree chamfers) on the top-right to indicate technical precision.
- **Aura Glyphs:** The only exception. Auras are generative, fluid, and circular or blob-like to represent the "human soul" trapped in the machine.

## Components

### Buttons
- **Primary:** Solid `#BCFF00` background, black text, 0px radius. On hover, apply a "glitch" offset (2px shift) and a neon glow.
- **Secondary:** Transparent background, 2px border of `#00F0FF`, cyan text.

### Glass Cards
- Used for feed items. Background: `rgba(26, 26, 26, 0.8)`. 1px border: `rgba(255, 255, 255, 0.1)`. Backdrop blur: `16px`.

### Audio Visualizers
- Replace standard "play" bars with vertical neon frequency bars. Use a gradient from Cyan to Purple.

### Aura Glyphs
- Instead of profile pictures, every user has an "Aura." This is a blurred, glowing gradient circle that pulses in time with audio playback.

### Input Fields
- Underlined-style only or full-box with `0px` radius. Use monospaced font for placeholder text. The cursor should be a solid block (Terminal-style).

### Lists
- Separated by 1px solid lines in `#262626`. Each list item should have a monospaced "index number" (e.g., 001, 002) in the left margin.