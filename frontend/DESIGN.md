# Calculator visual direction

## Brand system

The interface uses a quiet **midnight ink** canvas with a warm **coral** ambient glow
and a **pear** action color. Ivory display surfaces keep the result legible and make
the calculation the visual anchor. The hierarchy is intentionally:

1. result and expression
2. keypad actions
3. session history

Tokens live at the top of `src/styles.css`. Components should use semantic tokens
(`--color-surface-*`, `--color-text-*`, and the spacing/radius/elevation scales)
instead of introducing one-off colors or shadows.

## State and accessibility examples

- **Default:** restrained ink controls and a clear ivory display.
- **Hover / pressed:** controls brighten on hover and compress on press.
- **Focus:** a pear, three-pixel-offset outline is reserved for keyboard focus.
- **Disabled:** use the dedicated `--color-surface-disabled` and
  `--color-text-disabled` tokens, remove hover movement, and retain readable
  contrast.
- **Error:** the display uses the semantic error token without changing layout.
- **Empty:** history uses the small constellation-like `⌁` motif and a warm message.
- **Loading / offline:** preserve the same layout and use status text or the existing
  status dot; do not hide the calculator behind a blocking overlay.

Light mode remaps the same semantic roles, forced-colors mode falls back to system
colors, and reduced-motion mode removes transform feedback. The remote Google Fonts
import is enhancement-only: the declared system fallbacks keep the UI usable when
font loading or network access is unavailable.

## Rejected directions

- **Purple glass everywhere:** too close to generic dashboard styling and reduced
  hierarchy by making every surface compete for attention.
- **Large hero illustration:** would push the calculator below the fold and conflicts
  with the product's task-first purpose.
- **Copied entertainment branding:** recognizable logos, characters, or trade-dress
  palettes would be neither original nor necessary to create warmth.
