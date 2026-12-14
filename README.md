# Tangram Puzzle Platform

A browser-based Tangram puzzle platform designed to bridge digital and physical Tangram experiences.

**Play live:** [https://rugudev.github.io/tangram/](https://rugudev.github.io/tangram/) *(installable offline PWA for iOS, Android, and desktop)*

## Vision

- **Play digitally** right in the browser with exact vector geometry, intuitive piece manipulation, non-spoiling magnetic snapping, and mathematically sound geometric solution validation.
- **Complement physical sets** with customizable piece color themes matching real-world sets, a 90-puzzle categorized library with local progress tracking, progressive hints, parametric 3D-printable STL exports, and on-device photo-based solution verification.

## Development Progress

- [x] **Phase 1: Playable Browser-Based MVP** *(Completed)*
  - Exact 7-piece canonical Tangram domain model (`src/core/`) with zero React/DOM imports.
  - Interactive responsive SVG board with mouse, touch, and keyboard manipulation.
  - Exact geometric solution validation via Sutherland-Hodgman convex polygon intersection.
  - Automatic planar edge-cancellation silhouette contour extraction.
- [x] **Phase 2: Puzzle Library, Themes & Local Progress** *(Completed)*
  - **90 mathematically verified puzzles** (`TG-001`–`TG-090`) organized evenly across **Beginner (30)**, **Intermediate (30)**, and **Advanced (30)** tiers, including classic convex shapes, hollow courtyard/arch puzzles, and 15°-angled challenges.
  - Searchable & filterable puzzle library (by difficulty, completion status, name, or code) with overall and per-difficulty progress tracking.
  - Versioned local persistence (`localStorage` via `UserDataRepository`) for completions, solve counts, custom themes, active theme, and board preferences—no account required.
  - Interactive **Tangram Theme Studio** for matching physical Tangram sets.
- [x] **Phase 3: Progressive Hint System** *(Completed)*
  - Single-piece outline guidance: clicking **✦ Hint** immediately shows the exact color-tinted dashed outline (and flip indicator for the chiral Parallelogram) for one unplaced piece at a time, automatically clearing once placed.
  - Multi-solution & board-aware hint engine (`src/core/hints/`) supporting $D_4$ silhouette symmetry expansion, explicit alternative tilings, and congruent piece swaps.
- [x] **Phase 4: Physical Tangram Experience & Parametric STL Export** *(Completed)*
  - Dedicated **Physical Mode** (`Digital` | `Physical` header switcher, persisted locally) with silhouette reference, millimeter dimensions, progressive theme-colored piece reveals, and physical completion tracking.
  - Client-side parametric binary STL generator (`src/core/stl/`) with **Recessed Tray**, **Flat Stencil**, and **7-Piece Set** styles, plus a lazy-loaded interactive **Three.js 3D preview** and one-click `.stl` download.
- [x] **Phase 5: Photo-Based Solution Verification** *(Completed)*
  - Works directly on phones (Android Chrome / iOS Safari) and desktop via both native camera/gallery capture (`capture="environment"`) and live rear-camera viewfinder (`getUserMedia`).
  - Pure on-device computer vision pipeline (`src/core/vision/`): 4-corner perspective rectification, 4-corner bilinear CIE Lab background model (resistant to uneven lighting & shadows), morphological inter-piece seam closing, and rotation/scale/translation/mirror-invariant silhouette IoU matching (handles any piece colors & alternative valid tilings).
  - Live alignment overlay canvas, sensitivity slider, interactive corner straightener, and one-tap verified physical solve logging.
  - 404 automated tests passing via Vitest (covering all 90 puzzles' geometry, connectivity, silhouette uniqueness, symmetry expansion, 2-manifold STL watertightness, and 6 synthetic photo verification scenarios).

See [docs/ROADMAP.md](docs/ROADMAP.md) for the full phased roadmap and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for technical analysis and Architectural Decision Records (ADRs).

## Getting Started

### Prerequisites

- Node.js 20+ and npm

### Run Locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`).

### Testing & Production Build

```bash
# Run automated test suite
npm test

# Type-check only
npm run typecheck

# Type-check and build for production
npm run build
```

## Controls

- **Move**: Drag any piece with mouse or touch. Pieces snap magnetically to adjacent pieces and the visible outer silhouette boundary (always enabled).
- **Rotate**: Tap a piece to reveal its rotation knob, use two-finger twist on touch screens, double-tap non-chiral pieces, scroll over a selected piece, click `↺` / `↻`, or press `Q` / `E` (`←` / `→`). Standard puzzles default to `45°`; any puzzle requiring finer angles defaults to `15°` automatically.
- **Flip**: Double-tap the Parallelogram (or click `⇄ Flip` / press `F` or `Space`).
- **Hints**: Click `✦ Hint` or press `H` to show the exact dashed outline for one unplaced piece at a time (click `✦ Hide Hint`, `Dismiss`, or press `H`/`Esc` to hide it; placing the piece clears it automatically).
- **Physical Mode & Photo Verification**: Switch to **Physical** in the header to solve puzzles on your desk with real pieces, reveal progressive theme-colored piece hints, and click **📷 Verify with Photo** to take or upload a photo and verify your assembled solution directly on your phone or computer.
- **3D Print Export**: Click **⬡ 3D Print** to customize millimeter dimensions and clearance tolerances, inspect the model interactively in 3D, and download a watertight binary `.stl` file for your 3D printer.
- **Themes**: Click the theme pill in the header to switch presets or customize individual piece colors to match your physical Tangram sets.
- **Reset Board**: Click `Reset` or press `R`.

## Project Structure

```text
docs/
  ARCHITECTURE.md       # Requirements analysis, technical challenges, ADRs
  ROADMAP.md            # Phased development plan
src/
  core/                 # Pure TypeScript domain logic (zero React/DOM/storage imports)
    geometry/           # 2D vectors, transforms, convex clipping, silhouette union
    tangram/            # Standard 7-piece definitions, placement helpers, snapping
    validation/         # Exact geometric solution validator
    puzzles/            # 90 verified puzzles (TG-001..TG-090), symmetry expansion, filtering
    themes/             # Built-in physical-set presets & custom theme operations
    hints/              # Multi-solution board-aware progressive hint engine
    stl/                # Pure 2D offset/union, hole-bridged triangulation, binary STL export
    vision/             # Pure client-side homography, CIE Lab segmentation, invariant photo matcher
  storage/              # Versioned localStorage repository with safe fallback & tests
  state/                # Pure game state reducer + tests
  components/           # Interactive SVG board, puzzle library, controls, Theme Studio
  styles/               # Responsive styling and design tokens
```

## Known Limitations

- Photo verification relies on reasonable contrast between your Tangram pieces and the table surface; heavily patterned tablecloths or pieces matching the table color may require nudging the **Background Sensitivity** slider or placing a plain sheet of paper underneath.
- Live `getUserMedia` camera preview requires HTTPS (or `localhost`); over plain HTTP LAN dev URLs (`npm run dev -- --host`), use **Take Photo** (opens the phone's native camera) or **Upload Photo** (picks from your gallery).
- Progress, custom themes, mode choice, and STL settings are stored locally in the browser (`localStorage`), with no backend or account required.
