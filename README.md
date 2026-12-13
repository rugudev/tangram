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
- [x] **Phase 3: Progressive Hint System** *(Completed — awaiting review)*
  - Multi-level progressive guidance for one piece at a time: **Level 1** (target region beacon + piece highlight) → **Level 2** (exact dashed ghost outline + flip indicator for chiral parallelogram) → optional **Place Piece** assist.
  - Multi-solution & board-aware hint engine (`src/core/hints/`) supporting automatic $D_4$ silhouette symmetry expansion, explicit alternative tilings, and congruent piece swaps (`LT1↔LT2`, `ST1↔ST2`).
  - Automatic hint completion detection when the player places the hinted piece.
  - 79 automated tests passing via Vitest.
- [ ] **Phase 4: Physical Tangram Experience & Parametric STL Export** *(Next)*
- [ ] **Phase 5: Photo-Based Solution Verification**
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
- **Themes**: Use the header theme selector to switch sets quickly, or click **Customize Colors** to open the Theme Studio and match your physical Tangram sets.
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
  storage/              # Versioned localStorage repository with safe fallback & tests
  state/                # Pure game state reducer + tests
  components/           # Interactive SVG board, puzzle library, controls, Theme Studio
  styles/               # Responsive styling and design tokens
```

## Known Phase 3 Limitations

- Progress and custom themes are stored locally in the browser (`localStorage`), with no backend required.
- While geometric validation accepts *any* mathematically valid tiling, the hint engine chooses from the puzzle's expanded valid solution set (dihedral symmetries + explicit alternative tilings).
- No dedicated physical-only solving mode or parametric STL export yet (Phase 4), or photo-based verification (Phase 5).
- Single-touch drag + rotation handle works on mobile; two-finger pinch/twist rotation is deferred to mobile polish.
