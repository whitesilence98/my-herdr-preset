# Local Herdr Design System Rules

This machine uses custom presets synced from `herdr-presets`. Preserve these rules on every future edit:

## Core Visual Language
- **Geometry:** Strict `0px` corners everywhere. Do not add `radius`, `corners`, or `.rounded(...)` to custom layouts or mods.
- **Borders:** Crisp `1px` hairline borders using the semantic `border` token (and `accent` for active/focused state).
- **Elevation:** Zero drop shadows (`shadow` omitted everywhere).
- **Typography:** Clean monospace (`JetBrains Mono`) for terminals and UI chrome.
- **HUD Density:** Minimal chrome; keep Files and Changes panels hidden by default and toggleable via `Alt+E` / `Alt+G`.
- **Status Indicators:** High-contrast semantic colors for `working` (amber), `blocked` (red), `done` (green), and `idle` (slate).

## Presets & Mods
- `dark-glass-cockpit` (default daily driver): translucent dark glass (`window_blur: true`), collapsible left sidebar, top tab bar with elapsed working timer.
- `clean-white-studio`: matte white daylight mirror of `dark-glass-cockpit` with identical node IDs and ergonomics.
- `zen-focus-rail`: full-bleed terminals + thin bottom multi-agent status rail (`cockpit-kit` `part: "rail"`).
- `mods/cockpit-kit/`: strictly local-only QuickJS mod (no network calls, telemetry, or external scripts).

## Safety
- Never modify Herdr's shipped files (`layouts/main.json`, `layouts/terminals.json`, `layouts/win98.json`, or shipped mods).
- Make persistent changes in the `herdr-presets` repository and deploy via `.\sync.ps1`.
