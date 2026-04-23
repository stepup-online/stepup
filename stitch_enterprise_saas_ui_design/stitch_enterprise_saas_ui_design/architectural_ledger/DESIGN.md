# Design System Document: The Architectural Ledger

## 1. Overview & Creative North Star
The Creative North Star for this design system is **"The Architectural Ledger."** 

Unlike traditional SaaS platforms that rely on rigid grids and heavy borders, this system treats the interface as a physical workspace of stacked, premium materials. It combines the structural authority of a financial ledger with the airy, sophisticated layout of a high-end architectural monograph. 

We move beyond "standard UI" by embracing **intentional asymmetry**. Layouts should feel curated rather than templated, utilizing generous negative space to let data breathe. By shifting the focus from containment to layering, we create a premium experience that feels authoritative, meticulous, and calm.

---

## 2. Colors & Tonal Depth
Our palette is rooted in deep architectural blues and sophisticated neutrals. The goal is to move away from "flat" design toward a world of perceived physical depth.

### The "No-Line" Rule
**Borders are prohibited for sectioning.** To define the end of one zone and the start of another, use tonal shifts between surface tokens. 
*   *Example:* A navigation sidebar using `surface_container_low` against a main content area of `surface`.
*   *Example:* A data table header using `surface_container_high` to distinguish it from the `surface_container` body.

### Surface Hierarchy & Nesting
Treat the UI as a series of nested planes. Use the following hierarchy to "lift" or "sink" elements:
1.  **Base Layer:** `surface` (#f8f9fa) or `background` (#f8f9fa).
2.  **De-emphasized Areas:** `surface_container_low` (#f3f4f5).
3.  **Standard Containers:** `surface_container` (#edeeef).
4.  **Elevated Content:** `surface_container_lowest` (#ffffff) — Use this for primary cards to make them "pop" against darker backgrounds.

### Signature Texture & Glass
*   **The Signature Gradient:** For primary actions and hero moments, use a 135° linear gradient from `primary_container` (#2036bd) to `secondary_container` (#5467ea). This provides a "visual soul" that flat color lacks.
*   **Glassmorphism:** For overlays, modals, or floating navigation, use `surface_container_lowest` at 70% opacity with a `24px` backdrop-blur. This ensures the UI feels integrated into the environment rather than a detached pop-up.

---

## 3. Typographic Authority
We use **Public Sans** exclusively. The identity is driven by **Dramatic Scale Shifts**—the juxtaposition of very large display type with tiny, high-contrast labels.

*   **Display (lg/md):** Use for high-impact data points or page headers. These should feel like titles in a premium magazine.
*   **Headline (sm/md):** Authoritative and bold. Use to anchor sections.
*   **Label (sm/md):** Use `on_surface_variant` (#454654) for metadata. 
*   **The Power of Scale:** Pair a `display-lg` metric (e.g., "$4.2M") with a `label-sm` descriptor ("TOTAL ASSETS UNDER MANAGEMENT") in all-caps with 5% letter spacing to evoke architectural precision.

---

## 4. Elevation & Depth
Depth is a functional tool, not a decoration.

*   **The Layering Principle:** Avoid shadows for static elements. Instead, stack `surface_container_lowest` (#ffffff) on top of `surface_container_low` (#f3f4f5) to create a natural, soft lift.
*   **Ambient Shadows:** When an element must "float" (e.g., a dropdown or a dragged item), use a shadow with a 32px blur, 0px offset, and 6% opacity using `on_surface`. The shadow must feel like ambient light, not a dark smudge.
*   **The "Ghost Border" Fallback:** If accessibility requires a stroke (e.g., in high-density ERP tables), use `outline_variant` (#c5c5d7) at **15% opacity**. It should be felt, not seen.

---

## 5. Components

### Buttons
*   **Primary:** Features the **Signature Gradient**. Roundedness: `md` (0.375rem). Use `on_primary` (#ffffff) for text.
*   **Secondary:** `surface_container_highest` background with `primary` text. No border.
*   **Tertiary:** Text-only with an underline appearing only on hover.

### Chips & Tags
*   **Style:** Full roundedness (`full`).
*   **Context:** Use `secondary_fixed` (#dfe0ff) for status indicators to keep the interface professional and "chilly."

### Input Fields
*   **Style:** `md` roundedness (0.375rem). 
*   **Tone:** Use `surface_container_lowest` as the fill. Define the field boundary by the contrast against the `surface` background. On focus, transition the background to `surface_bright`.

### Cards & ERP Lists
*   **The "No-Divider" Rule:** In tables and lists, remove all horizontal lines. Separate rows using a 4px vertical gap or by alternating background tones (`surface` to `surface_container_low`).
*   **Density:** For ERP views, use `body-sm` typography and `label-md` for headers to maximize data density while maintaining an editorial layout.

### Floating Action Surfaces
*   Use Glassmorphism (`surface` at 80% + blur) for "sticky" headers or bottom bars to maintain the "Architectural Ledger" feel—seeing the data scroll underneath the structural elements.

---

## 6. Do’s and Don’ts

### Do
*   **Do** use asymmetrical margins. For example, a wider left margin for headers than for the body text to create a rhythmic, editorial flow.
*   **Do** use `primary` (#001c9d) sparingly for emphasis; let the neutral tones do the heavy lifting.
*   **Do** rely on `title-lg` for card titles to maintain an authoritative voice.

### Don't
*   **Don't** ever use a 1px solid black or grey border to separate sections.
*   **Don't** use standard "drop shadows" with high opacity or small blur radii.
*   **Don't** crowd the interface. If a screen feels busy, increase the negative space rather than adding dividers.
*   **Don't** use pure black (#000000). Always use `on_surface` (#191c1d) for text to keep the "ink-on-paper" feel.