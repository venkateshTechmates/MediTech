---
name: Meditech
colors:
  surface: '#f5faf8'
  surface-dim: '#d6dbd9'
  surface-bright: '#f5faf8'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f0f5f2'
  surface-container: '#eaefed'
  surface-container-high: '#e4e9e7'
  surface-container-highest: '#dee4e1'
  on-surface: '#171d1c'
  on-surface-variant: '#3d4947'
  inverse-surface: '#2c3130'
  inverse-on-surface: '#edf2f0'
  outline: '#6d7a77'
  outline-variant: '#bcc9c6'
  surface-tint: '#006a61'
  primary: '#00685f'
  on-primary: '#ffffff'
  primary-container: '#008378'
  on-primary-container: '#f4fffc'
  inverse-primary: '#6bd8cb'
  secondary: '#565e74'
  on-secondary: '#ffffff'
  secondary-container: '#dae2fd'
  on-secondary-container: '#5c647a'
  tertiary: '#924628'
  on-tertiary: '#ffffff'
  tertiary-container: '#b05e3d'
  on-tertiary-container: '#fffbff'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#89f5e7'
  primary-fixed-dim: '#6bd8cb'
  on-primary-fixed: '#00201d'
  on-primary-fixed-variant: '#005049'
  secondary-fixed: '#dae2fd'
  secondary-fixed-dim: '#bec6e0'
  on-secondary-fixed: '#131b2e'
  on-secondary-fixed-variant: '#3f465c'
  tertiary-fixed: '#ffdbce'
  tertiary-fixed-dim: '#ffb59a'
  on-tertiary-fixed: '#370e00'
  on-tertiary-fixed-variant: '#773215'
  background: '#f5faf8'
  on-background: '#171d1c'
  surface-variant: '#dee4e1'
typography:
  display-lg:
    fontFamily: Manrope
    fontSize: 30px
    fontWeight: '700'
    lineHeight: 38px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Manrope
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  body-base:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  data-point:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.01em
  label-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  container-padding: 24px
  gutter: 20px
  card-padding: 20px
  stack-sm: 8px
  stack-md: 16px
---

## Brand & Style

This design system is built for high-stakes healthcare environments where clarity, speed of cognition, and professional trust are paramount. The aesthetic follows a **Corporate / Modern** movement, leaning heavily into a clinical-minimalist philosophy. It prioritizes information density without sacrificing the "airy" feel necessary to reduce user fatigue.

The brand personality is authoritative yet empathetic. It achieves this by balancing cold, precise technical elements (thin-stroke icons, grid-based layouts) with soft, approachable UI treatments (rounded corners, subtle shadows). The target audience consists of medical practitioners and administrators who require a data-rich interface that remains calm under pressure.

## Colors

The palette is anchored by a sophisticated Teal-600, chosen for its psychological association with medical hygiene and digital efficiency. This primary hue is reserved for active navigation states, primary buttons, and critical interactive components.

The background system uses a cool-toned off-white to maintain a spacious, "medical" environment. Status indicators are calibrated for high legibility against white surfaces:
- **Success/Stable:** A vibrant emerald green.
- **Pending/Caution:** A warm amber for high visibility.
- **Urgent/Critical:** A soft yet distinct red to denote immediate priority without inducing panic.

Neutral tones are pulled from a slate palette to ensure that text maintains a high contrast ratio while avoiding the harshness of pure black.

## Typography

This design system utilizes a dual-font strategy to maximize both character and utility. **Manrope** is used for headlines and page titles, providing a modern, refined geometric structure that feels professional. **Inter** is the workhorse for all data points and body text, selected for its exceptional readability at small sizes and its neutral, utilitarian personality.

Hierarchy is established through weight and scale rather than color shifts. Large data points (e.g., patient counts, revenue) use a semi-bold Inter to ensure they are the first thing a user sees within a card, while labels use a slightly tracked-out uppercase style to provide context without competing for attention.

## Layout & Spacing

The layout utilizes a **fluid grid system** designed to adapt to various monitor sizes found in clinical settings. A 12-column structure is the standard, with elements typically spanning 3, 4, 6, or 12 columns depending on data complexity.

Spacing follows an 8px rhythmic scale to maintain mathematical consistency. The "airy" feel is achieved by using generous external margins (24px) and significant internal card padding (20px). Elements within cards should use tight vertical stacks (8px or 12px) to keep related data points grouped logically, allowing the whitespace to act as a functional separator between distinct tasks.

## Elevation & Depth

Depth in this design system is conveyed through **Low-Contrast Outlines** supplemented by **Ambient Shadows**. 

Cards and containers sit on the light gray background with a 1px border colored in a very light slate (#E2E8F0). To add a sense of soft elevation, a highly diffused shadow (Blur: 12px, Y: 4px, Opacity: 4%) is applied. This creates a "layering" effect where the workspace feels physical and organized, but not cluttered. Active elements, such as dropdowns or modals, utilize a more pronounced shadow to pull them into the foreground, while secondary surfaces like sidebars use tonal shifts rather than shadows to define their boundaries.

## Shapes

The shape language is consistently **Rounded**, using a 0.5rem (8px) base radius. This softens the clinical nature of the interface, making the software feel more approachable and modern. 

- **Standard Buttons & Inputs:** 8px (rounded)
- **Cards & Large Containers:** 16px (rounded-lg)
- **Status Tags & Chips:** 9999px (pill-shaped) to distinguish them from interactive buttons.

This variation in corner radius helps the user subconsciously categorize elements: sharp enough to feel precise, but rounded enough to feel safe.

## Components

### Buttons
Primary buttons use the medical teal background with white text. Secondary buttons use a light teal tint or a ghost style with a subtle border. All buttons feature a subtle 150ms transition on hover for tactile feedback.

### Cards
Cards are the primary organizational unit. They must have a white background, the standard elevation shadow, and a 1px border. Header areas within cards should be clearly defined by typography rather than heavy dividers.

### Inputs & Fields
Input fields use a light gray stroke that thickens and changes to the primary teal on focus. Labels are positioned above the field in the `label-sm` typographic style.

### Chips & Status Indicators
Status indicators are pill-shaped with a light background tint (10-15% opacity) and a high-contrast text color of the same hue. They should include a small leading dot for immediate visual recognition.

### Icons
Use a consistent 2px or 1.5px stroke weight for all icons. Icons should never be filled unless they represent an active, "selected" state. This maintains the "clean and thin" visual narrative.

### Data Tables
Tables should avoid vertical borders. Horizontal borders should be thin and light. Row hover states should use a very faint teal tint to help with eye-tracking across data-heavy views.