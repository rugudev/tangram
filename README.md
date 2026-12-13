# Tangram Puzzle Platform

A browser-based Tangram puzzle platform designed to bridge digital and physical Tangram experiences.

## Vision

- **Play digitally** right in the browser with exact vector geometry, intuitive piece manipulation, non-spoiling magnetic snapping, and mathematically sound geometric solution validation.
- **Complement physical sets** with customizable piece color themes matching real-world sets, a categorized puzzle library with local progress tracking, and upcoming progressive hints, parametric 3D-printable STL board exports, and photo-based solution verification.

## Development Progress

- [x] **Phase 1: Playable Browser-Based MVP** *(Completed)*
  - Exact 7-piece canonical Tangram domain model (`src/core/`) with zero React/DOM imports.
  - Interactive responsive SVG board with mouse, touch, and keyboard manipulation.
  - Exact geometric solution validation via Sutherland-Hodgman convex polygon intersection.
  - Automatic planar edge-cancellation silhouette contour extraction.
- [x] **Phase 2: Puzzle Library, Themes & Local Progress** *(Completed)*
  - 15 mathematically verified puzzles (`TG-001`–`TG-015`) organized across **Beginner**, **Intermediate**, and **Advanced** tiers.
  - Searchable & filterable puzzle library (by difficulty, completion status, name, or code) with overall and per-difficulty progress tracking.
  - Versioned local persistence (`localStorage` via `UserDataRepository`) for completions, solve counts, custom themes, active theme, and board preferences—no account required.
  - Interactive **Tangram Theme Studio** for matching physical Tangram sets.
- [x] **Phase 3: Progressive Hint System** *(Completed)*
  - Multi-level progressive guidance for one piece at a time (**Level 1** region beacon → **Level 2** exact ghost outline + flip indicator → optional **Place Piece** assist).
  - Multi-solution & board-aware hint engine (`src/core/hints/`) supporting $D_4$ silhouette symmetry expansion, explicit alternative tilings, and congruent piece swaps.
- [x] **Phase 4: Physical Tangram Experience & Parametric STL Export** *(Completed — awaiting review)*
  - Dedicated **Physical Mode** (`Digital` | `Physical` header switcher, persisted locally) with distraction-free silhouette reference, estimated millimeter dimensions, progressive theme-colored piece reveals, and physical completion tracking.
  - Client-side parametric binary STL generator (`src/core/stl/`) with three export styles: **Recessed Puzzle Tray**, **Flat Stencil Frame**, and **Printable 7-Piece Set**.
  - Configurable base square size (mm), pocket depth/piece thickness, floor thickness, border wall width, and XY clearance tolerance with live 2D blueprint preview and one-click `.stl` download.
  - 97 automated tests passing via Vitest (including strict 2-manifold watertightness and exact volume checks across all 15 puzzles).
- [ ] **Phase 5: Photo-Based Solution Verification** *(Next)*
- [ ] **Phase 6: Android Application**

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

- **Move**: Drag any piece with mouse or touch.
- **Rotate**: Drag the blue rotation knob on the selected piece, double-click a piece, scroll over a selected piece, click `↺` / `↻`, or press `Q` / `E` (`←` / `→`). Hold `Shift` or switch to `15°` for finer rotation steps.
- **Flip**: Click `⇄ Flip` or press `F` / `Space` (essential for the chiral parallelogram).
- **Magnetic Snap**: Toggle `Snap: On/Off` to snap pieces cleanly to other pieces and the visible outer silhouette boundary (never to hidden internal solution edges).
- **Hints**: Click `✦ Hint` or press `H` for a Level 1 target zone nudge; press `H` again (or click **Show Exact Outline**) for a Level 2 ghost outline; optionally click **Place Piece** to snap that single piece into place.
- **Physical Mode**: Switch to **Physical** in the header to solve puzzles on your desk with real pieces, reveal progressive theme-colored piece hints, and log physical completions.
- **3D STL Export**: Click **⬡ STL** (or **⬡ Export 3D STL** in Physical Mode) to customize millimeter dimensions and clearance tolerances and download a watertight binary `.stl` file for your 3D printer.
- **Themes**: Use the header theme selector to switch sets quickly, or click **Colors** to open the Theme Studio and match your physical Tangram sets.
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
    puzzles/            # 15 verified puzzles (TG-001..TG-015), symmetry expansion, filtering
    themes/             # Built-in physical-set presets & custom theme operations
    hints/              # Multi-solution board-aware progressive hint engine
    stl/                # Pure 2D offset/union, hole-bridged triangulation, binary STL export
  storage/              # Versioned localStorage repository with safe fallback & tests
  state/                # Pure game state reducer + tests
  components/           # Interactive SVG board, puzzle library, controls, Theme Studio
  styles/               # Responsive styling and design tokens
```

## Known Phase 4 Limitations

- Progress, custom themes, mode choice, and STL settings are stored locally in the browser (`localStorage`), with no backend required.
- Physical Mode completion is currently self-reported (automatic photo-based physical solution verification arrives in Phase 5).
- STL export provides a crisp live 2D blueprint preview (with exact X × Y × Z dimensions and facet count) rather than a heavy WebGL 3D viewport to keep the bundle lightweight (~95 KB gzipped).
- Single-touch drag + rotation handle works on mobile; two-finger pinch/twist rotation is deferred to mobile polish.
