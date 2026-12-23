# Tangram

A browser-based Tangram app for both digital play and physical sets. Work through 90 puzzles (rated `1.0`–`5.0`) interactively or in Physical desk mode, with board-aware outline hints, customizable piece themes to match real-world sets, parametric 3D-printable STL exports (trays, stencils, and pieces), and on-device photo verification for physical builds. Progress and themes are saved locally with no account required, and can optionally sync between your devices, encrypted, after scanning a QR code.

**Play live:** [https://rugudev.github.io/tangram/](https://rugudev.github.io/tangram/) *(installable offline PWA for iOS, Android, and desktop)*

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
