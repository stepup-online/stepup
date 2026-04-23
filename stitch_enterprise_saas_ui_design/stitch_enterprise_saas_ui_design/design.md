# Design System Specification: Precision & Depth

## 1. Overview & Creative North Star: "The Architectural Ledger"

This design system is built upon the North Star of **"The Architectural Ledger."** We are moving away from the "boxy" nature of traditional enterprise software. Instead, we treat the digital interface as a high-end editorial publication—clean, authoritative, and meticulously layered.

The "Architectural Ledger" philosophy means every pixel serves a structural purpose. We replace loud, aggressive containers with subtle tonal shifts. We exchange rigid lines for generous negative space. The result is a "clean productivity" environment that feels like a premium workspace—intentional, quiet, and profoundly efficient.

### The Signature Look
*   **Asymmetric Balance:** We break the monotony of the grid by using intentional white space to guide the eye toward critical actions.
*   **Tonal Depth:** We define hierarchy through "Atmospheric Perspective" (layering colors) rather than "Graphic Outlining" (drawing borders).
*   **Typographic Authority:** Using dramatic scale shifts between `display` and `label` tiers to create a clear informational scent.

---

## 2. Color & Tonal Architecture

Color in this system is not decorative; it is functional infrastructure. We utilize a "No-Line" rule to maintain a high-end feel.

### The "No-Line" Rule
**Explicit Instruction:** Do not use 1px solid borders to section content. Boundaries must be defined solely through background color shifts. 
*   *Example:* Place a `surface_container_lowest` card on a `surface_container_low` background. The 2% shift in luminance is enough for the human eye to perceive a container without the visual "noise" of a border.

### Surface Hierarchy & Nesting
Treat the UI as a series of stacked, semi-translucent sheets. 
*   **Base Layer:** `background` (#faf8ff)
*   **Secondary Context (Sidebars/Nav):** `surface_container_low` (#f2f3ff)
*   **Primary Content Cards:** `surface_container_lowest` (#ffffff)
*   **Elevated Overlays (Modals/Popovers):** `surface_bright` (#faf8ff) with Glassmorphism.

### The "Glass & Gradient" Rule
To elevate the experience from "Standard SaaS" to "Premium Enterprise," main CTAs and Hero sections should utilize a subtle linear gradient:
*   **Signature Gradient:** Linear 135° from `primary` (#2036bd) to `primary_container` (#3e52d5).
*   **Floating Elements:** Use `surface_container_highest` with 80% opacity and a `24px` backdrop-blur to create a "frosted glass" effect for navigation bars and sticky headers.

---

## 3. Typography: Editorial Precision

We use **Public Sans** as our typeface. The goal is to maximize legibility in data-heavy environments while maintaining a bold, editorial stance in marketing views.

| Role | Token | Size | Weight | Intent |
| :--- | :--- | :--- | :--- | :--- |
| **Display** | `display-lg` | 3.5rem | 700 | Large-scale marketing impact. |
| **Headline** | `headline-md` | 1.75rem | 600 | Page titles and primary dashboard headers. |
| **Title** | `title-sm` | 1.0rem | 500 | Card titles and section groupings. |
| **Body** | `body-md` | 0.875rem | 400 | Primary reading and data entry. |
| **Label** | `label-sm` | 0.6875rem | 600 (Caps) | Metadata, tags, and table headers. |

**Editorial Note:** For complex ERP screens, prioritize `label-md` for headers to save vertical space, ensuring they are always paired with `on_surface_variant` (#454654) to create a clear secondary hierarchy.

---

## 4. Elevation & Depth: Tonal Layering

Traditional drop shadows are forbidden. We use **Ambient Shadows** and **Tonal Stacking**.

### The Layering Principle
Depth is achieved by stacking surface tokens. An inner element must always be "lighter" or "darker" than its parent by exactly one tier in the surface scale. This creates a soft, natural lift.

### Ambient Shadows
When a "floating" effect is required (e.g., a context menu):
*   **Color:** Use `on_surface` (#131b2e) at 6% opacity.
*   **Blur:** `32px` or higher.
*   **Spread:** `-4px`.
*   This mimics natural light rather than a legacy "Drop Shadow."

### The "Ghost Border" Fallback
If accessibility requirements (WCAG 2.1) demand a border:
*   **Token:** `outline_variant` (#c5c5d7).
*   **Opacity:** Must be set to **15%**.
*   **Rule:** Never use 100% opaque borders for decorative containment.

---

## 5. Components: The Primitive Building Blocks

### Buttons
*   **Primary:** Signature Gradient (`primary` to `primary_container`), white text, `md` (0.375rem) roundedness.
*   **Secondary:** `surface_container_high` background with `on_surface` text. No border.
*   **Tertiary:** Transparent background, `primary` text. Use for low-emphasis actions.

### Cards & Lists
*   **The Divider Prohibition:** Forbid 1px horizontal lines between list items. Use vertical white space (16px or 24px) or subtle background shifts (`surface_container_low`) on hover to define rows.
*   **Density:** For ERP views, use the `sm` (0.125rem) roundedness for cells to maintain a professional, sharp aesthetic.

### Input Fields
*   **State:** Default background is `surface_container_low`.
*   **Focus State:** Shift background to `surface_container_lowest` and add a 2px `primary` "Ghost Border" at 40% opacity.
*   **Shape:** `md` (0.375rem) corner radius.

### Signature Component: The "Breadcrumb Ledger"
A custom component for complex multi-app navigation. It uses a `surface_variant` background with a glassmorphism blur, allowing the user to see the "depth" of the app layers they have traveled through.

---

## 6. Do’s and Don’ts

### Do
*   **Do** use `surface_container_lowest` for the most important interactive cards.
*   **Do** use `tertiary` (#7e3100) sparingly for "Warning" states or "Premium" highlights.
*   **Do** allow 48px+ of white space between major sections to let the UI "breathe."
*   **Do** use `9999px` (Full) roundedness for Chips and Tags to differentiate them from square-ish Buttons.

### Don’t
*   **Don't** use pure black (#000000) for text. Always use `on_surface` (#131b2e).
*   **Don't** use high-contrast borders to separate sidebar from content; use the shift from `surface_container_low` to `surface`.
*   **Don't** use standard "Blue" for success. Use our semantic success tokens paired with the `on_surface` neutral scale for high readability.
*   **Don't** use shadows on buttons. Use color saturation to indicate depth and "press-ability."