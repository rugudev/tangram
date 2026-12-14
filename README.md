# Tangram

A browser-based Tangram platform for both digital play and physical Tangram sets.

**Play live:** [https://rugudev.github.io/tangram/](https://rugudev.github.io/tangram/) *(installable offline PWA for iOS, Android, and desktop)*

## Features

- **90 verified puzzles** (`TG-001`–`TG-090`) rated from `1.0` to `5.0` (in `0.5` steps) across Beginner, Intermediate, and Advanced tiers, with local progress tracking and no account required.
- **Digital & Physical modes** — solve interactively in the browser or use the app as a desk reference alongside your physical set.
- **Customizable themes** — match piece colors to your real-world Tangram sets and save multiple palettes locally.
- **Single-piece outline hints** — board-aware hints supporting multiple valid solutions and symmetries.
- **Parametric 3D STL export** — generate custom-sized, watertight trays, stencils, and piece sets with an interactive 3D preview.
- **On-device photo verification** — verify physical puzzle solutions using your phone or desktop camera with no server upload.

## Development

Requires Node.js 20+.

```bash
npm install
npm run dev        # Start local dev server
npm test           # Run test suite
npm run typecheck  # Type-check
npm run build      # Build production bundle
```

For architectural notes and design decisions, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
