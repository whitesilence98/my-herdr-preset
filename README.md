# herdr-presets

Personal Windows 11 preset repository for [Herdr Desktop App](https://herdr.dev) (`herdr-app`).

## Included Presets

All presets share a sharp `0px` corner, `1px` hairline border, zero-shadow monospace design system:

- **`dark-glass-cockpit`** *(default)* — Translucent dark-glass panels (`window_blur`), collapsible left sidebar (machine → space → agent status), compact top tab bar with elapsed working timer, hidden-by-default Files/Changes panels.
- **`clean-white-studio`** — Matte-white daylight counterpart with identical panel layout and ergonomics for zero-friction `Ctrl+Shift+L` switching.
- **`zen-focus-rail`** — Full-bleed split terminals with a thin bottom multi-agent status rail (click-to-focus + prominent red `BLOCKED` indicator only when an agent needs input).

## Key Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl+Shift+L` | Cycle layouts |
| `Ctrl+Shift+B` | Toggle sidebar |
| `Alt+E` | Toggle Files panel |
| `Alt+G` | Toggle Changes panel |
| `Alt+H/J/K/L` | Focus pane left/down/up/right |
| `Alt+1..9` | Select space 1–9 |
| `Ctrl+1..9` / `Ctrl+Tab` | Select / cycle tabs |
| `Alt+Up/Down` | Previous / next agent |
| `Ctrl+Shift+O` / `Ctrl+Shift+E` | Split pane right / down |

## Sync on Another Windows 11 Machine

```powershell
git clone <repo-url> D:\Projects\herdr-presets
cd D:\Projects\herdr-presets
.\sync.ps1
# Optional (requires Developer Mode or Admin):
.\sync.ps1 -Symlink
```
