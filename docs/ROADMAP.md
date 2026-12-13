# Development Roadmap

Development progresses in incremental, testable phases. Each phase produces a working application and concludes with verification, documentation, and review before starting the next phase.

## Phase 1: Playable Browser-Based MVP *(Completed)*
- Canonical 7-piece Tangram domain model (`src/core/`) decoupled from React/DOM.
- Interactive SVG board: drag to move, rotate (handle, buttons, keyboard, 45° / 15° steps), flip (especially for the chiral parallelogram), and non-spoiling magnetic snapping.
- Exact geometric solution validator supporting interchangeable pieces, symmetries, and alternative valid solutions.
- Curated collection of verified classic puzzles.
- Responsive browser layout with no backend or authentication required.
- Automated unit and puzzle-integrity test suite (Vitest).

## Phase 2: Puzzle Library, Themes & Local Progress *(Completed)*
- Human-readable unique puzzle identifiers (`TG-001`..`TG-015`) and difficulty tiers (Beginner, Intermediate, Advanced).
- Expanded, searchable/filterable 15-puzzle library with overall and per-difficulty progress breakdown.
- Local progress and preference persistence (`localStorage` behind `UserDataRepository` for future sync).
- Customizable Tangram piece colors with 5 built-in presets, interactive 7-piece color studio, single-color set helper, and persistent multi-set custom themes.

## Phase 3: Progressive Hint System *(Completed)*
- Multi-level progressive hints: Level 1 region nudge -> Level 2 exact color-tinted ghost outline (+ flip guidance for chiral parallelogram) -> optional single-piece placement.
- Board-aware hint selection that respects pieces the player has already placed cleanly inside the silhouette.
- Multi-solution support via automatic $D_4$ symmetry expansion, explicit non-symmetric alternative tilings, and congruent piece-swap matching (`LT1↔LT2`, `ST1↔ST2`).

## Phase 4: Physical Tangram Experience & Parametric STL Export *(Completed)*
- Dedicated **Physical Mode** toggle (`Digital` | `Physical`, persisted locally): distraction-free reference silhouette with millimeter size readout, theme-colored progressive piece reveals (0–7), and physical completion tracking.
- Client-side parametric binary STL generator (`src/core/stl/`) supporting **Recessed Puzzle Trays**, **Flat Stencil Frames**, and a printable **7-Piece Tangram Set**.
- Configurable physical dimensions & tolerances (base square size, pocket/piece thickness, base floor thickness, border wall width, XY clearance tolerance) with live 2D blueprint preview and instant download.
- Strict 2-manifold watertightness & volume tests across all 15 puzzles.

## Phase 5: Photo-Based Solution Verification *(Completed)*
- Dual mobile/desktop capture: live rear camera viewfinder (`getUserMedia`, `playsInline`) + universal native camera/gallery file input (`capture="environment"`).
- Pure client-side computer vision pipeline (`src/core/vision/`): optional 4-corner perspective homography, lighting-gradient-resistant CIE Lab tabletop segmentation, morphological seam sealing, and rotation/scale/translation/mirror-invariant silhouette IoU matching.
- Live alignment overlay (detected mask tint + aligned target puzzle silhouette), sensitivity slider, and one-tap verified completion logging.

## Phase 6: Android Application *(Next)*
- Evaluate Capacitor (wrapping the web app + native camera plugins) vs. React Native vs. native Kotlin based on Phase 5 camera/CV performance and UX findings.
- Reuse `src/core/` domain logic and puzzle catalog.
- Mobile-tuned gestures (multi-touch rotation, haptic feedback on snap, streamlined camera workflow).

*(Optional user accounts and cloud sync are intentionally out of scope for now; the platform remains local-first with zero registration required.)*
