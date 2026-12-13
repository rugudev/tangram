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
- [x] **Phase 2: Puzzle Library, Themes & Local Progress** *(Completed — awaiting review)*
  - 15 mathematically verified puzzles (`TG-001`–`TG-015`) organized across **Beginner**, **Intermediate**, and **Advanced** tiers.
  - Searchable & filterable puzzle library (by difficulty, completion status, name, or code) with overall and per-difficulty progress tracking.
  - Versioned local persistence (`localStorage` via `UserDataRepository`) for completions, solve counts, custom themes, active theme, and board preferences—no account required.
  - Interactive **Tangram Theme Studio**: customize any of the 7 pieces individually (or apply a uniform single-color physical set), save/rename/delete multiple custom physical-set themes, and switch between 5 built-in presets and saved custom sets.
  - 71 automated unit, storage, reducer, and puzzle-integrity tests via Vitest.
- [ ] **Phase 3: Progressive Hint System** *(Next)*
- [ ] **Phase 4: Physical Tangram Experience & Parametric STL Export**
- [ ] **Phase 5: Photo-Based Solution Verification**
- [ ] **Phase 6: Optional Accounts & Cloud Synchronization**
- [ ] **Phase 7: Android Application**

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
    puzzles/            # 15 verified puzzles (TG-001..TG-015), filtering, progress math
    themes/             # Built-in physical-set presets & custom theme operations
  storage/              # Versioned localStorage repository with safe fallback & tests
  state/                # Pure game state reducer + tests
  components/           # Interactive SVG board, puzzle library, controls, Theme Studio
  styles/               # Responsive styling and design tokens
```

## Known Phase 2 Limitations

- Progress and custom themes are stored locally in the browser (`localStorage`); cross-device synchronization arrives in Phase 6.
- No progressive hints yet (Phase 3), physical-only solving mode or parametric STL export (Phase 4), or photo-based verification (Phase 5).
- Single-touch drag + rotation handle works on mobile; two-finger pinch/twist rotation is deferred to mobile polish.
