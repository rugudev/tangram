# Tangram Puzzle Platform

A browser-based Tangram puzzle platform designed to bridge digital and physical Tangram experiences.

## Vision

- **Play digitally** right in the browser with exact vector geometry, intuitive piece manipulation, non-spoiling magnetic snapping, and mathematically sound geometric solution validation.
- **Complement physical sets** (upcoming phases) with customizable piece color themes matching real-world sets, a categorized puzzle library, progressive hints, parametric 3D-printable STL board exports, and photo-based solution verification.

## Development Progress

- [x] **Phase 1: Playable Browser-Based MVP** *(Completed — awaiting review)*
  - Exact 7-piece canonical Tangram domain model (`src/core/`) with zero React/DOM imports.
  - Interactive responsive SVG board with mouse, touch, and keyboard manipulation (drag to move, on-canvas rotation ring/buttons/double-click/wheel, flip, non-spoiling magnetic snapping).
  - Exact geometric solution validation via Sutherland-Hodgman convex polygon intersection (supports congruent piece swaps, symmetries, and alternative valid tilings).
  - Automatic planar edge-cancellation silhouette contour extraction (outer rings + holes, no internal seam artifacts).
  - 7 verified classic puzzles: Classic Square, Cozy House, Sailing Boat, Sitting Cat, Graceful Swan, Space Rocket, and Royal Crown.
  - 38 automated unit & puzzle-integrity tests via Vitest.
- [ ] **Phase 2: Puzzle Library, Themes & Local Progress** *(Next)*
- [ ] **Phase 3: Progressive Hint System**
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
# Run automated unit and puzzle-integrity tests
npm test

# Type-check only
npm run typecheck

# Type-check and build for production
npm run build
```

## Controls (Phase 1)

- **Move**: Drag any piece with mouse or touch.
- **Rotate**: Drag the blue rotation knob on the selected piece, double-click a piece, scroll over a selected piece, click `↺` / `↻`, or press `Q` / `E` (`←` / `→`). Hold `Shift` or switch to `15°` for finer rotation steps.
- **Flip**: Click `⇄ Flip` or press `F` / `Space` (essential for the chiral parallelogram).
- **Magnetic Snap**: Toggle `Snap: On/Off` to snap pieces cleanly to other pieces and the visible outer silhouette boundary (never to hidden internal solution edges).
- **Reset**: Click `Reset` or press `R`.

## Project Structure

```text
docs/
  ARCHITECTURE.md       # Requirements analysis, technical challenges, ADRs
  ROADMAP.md            # Phased development plan
src/
  core/                 # Pure TypeScript domain logic (zero React/DOM imports)
    geometry/           # 2D vectors, transforms, convex clipping, silhouette union
    tangram/            # Standard 7-piece definitions, placement helpers, snapping
    validation/         # Exact geometric solution validator
    puzzles/            # Curated Phase 1 puzzle catalog + integrity tests
  state/                # Pure game state reducer + tests
  components/           # Interactive SVG Tangram board, puzzle list, controls
  styles/               # Responsive styling and design tokens
```

## Known Phase 1 Limitations

- Progress is tracked in memory for the current browser session only (local persistence arrives in Phase 2).
- Piece colors use a fixed Phase 1 palette (customizable physical-set themes arrive in Phase 2).
- No difficulty filtering, human-readable catalog codes, or hints yet (Phases 2–3).
- Single-touch drag + rotation handle works on mobile; two-finger pinch/twist gesture support is deferred to mobile polish.
