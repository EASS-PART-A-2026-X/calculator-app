# Calculator color system

The interface uses semantic CSS custom properties so each surface and state has
one deliberate role. The default theme is midnight ink with a pearl display;
light mode remaps the same roles to high-contrast pale surfaces.

| Role | Token | Usage |
| --- | --- | --- |
| Canvas | `--color-canvas` | Page background and ambient fallback |
| Primary surface | `--color-surface-primary` | Calculator workspace |
| Secondary surface | `--color-surface-secondary` | History and supporting content |
| Display | `--color-surface-display` | Result hero; brightest surface |
| Control | `--color-surface-control` | Neutral keypad keys |
| Operator | `--color-surface-operator` | Arithmetic operators only |
| Success/action | `--color-surface-success` | Equals and positive action |
| Focus | `--color-focus` | Keyboard focus ring and ready indicator |
| Error | `--color-text-error` | Error copy, paired with explicit text |

State roles (`--color-state-success`, `--color-state-warning`,
`--color-state-error`, and `--color-state-offline`) are reserved for future
status components and keep status meaning separate from decorative accents.

Gradients, glow, and shadows are enhancement only; every critical surface has
a solid `background-color` fallback. Red and green are never the only status
signal: errors include explanatory copy, while success is identified by the
equals/action label. Forced-colors mode removes decorative effects and uses
system colors. Users who prefer reduced motion receive no keypad transforms or
nonessential transitions.
