# Tangram

A browser-based Tangram app for both digital play and physical sets. Work through 300 puzzles (rated `1.0`–`5.0`) interactively or in Physical desk mode, with board-aware outline hints, customizable piece themes to match real-world sets, parametric 3D-printable STL exports (trays, stencils, and pieces), true-size paper outlines, and on-device photo verification for physical builds. Progress and themes are saved locally with no account required, and can optionally sync between your devices, encrypted, after scanning a QR code.

**Play live:** [https://rugudev.github.io/tangram/](https://rugudev.github.io/tangram/) *(installable offline PWA for iOS, Android, and desktop)*

## Printing on paper

No 3D printer? In Physical mode, open **Print › Paper** to download outlines as a PDF and place your own pieces on the page.

1. Measure one side of your set when assembled into a square, and enter it in millimetres.
2. Print this puzzle or the **Whole book**. Untick **Print in color** to use black ink only. A book puts several puzzles on a page where they fit, unless you tick **One puzzle per page**. **More options** has the paper size and, for a book, your set size and which puzzles to include.
3. Print at **100%** or **Actual size**, not "Fit to page". The box on the page, or on the cover of a book, should measure 100 mm. Print the cover first to check.

A4 and Letter are supported. Outlines are never shrunk: the app warns you about any puzzle too large for the page and leaves it out of a book. A book starts with a cover that shows its puzzles, how many there are, the app version and the app's address. The next page has the seven pieces at true size, to cut out or trace, for sets up to about 150 mm. Every puzzle has its code beside its name, so you can search for it in the app. Book pages keep 20 mm free on both sides for binding or hole punching.

## How sync works

```mermaid
flowchart LR
    P["📱 Phone<br/>full copy"] <-->|"🔒 encrypted"| R(["Public relays<br/>can't read it"])
    R <-->|"🔒 encrypted"| D["💻 Computer<br/>full copy"]
    P <-.->|"QR code, once: shares the key"| D
```

1. Scan a QR code once to share a secret key between your devices.
2. Each device posts an encrypted copy of its progress to public relays.
3. The other device picks it up and merges it, now or the next time it opens.

Set it up in **⋯ › Sync & backup**. Each player on a device has their own code and syncs only with the devices they choose. When you scan a code, you can add that player or combine them with one you already have.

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
