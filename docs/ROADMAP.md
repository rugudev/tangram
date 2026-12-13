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

## Phase 3: Progressive Hint System *(Next)*
- Multi-level hints (e.g., highlight a target region -> reveal ghost outline of a single next piece -> place a piece).
- Context-aware hint selection that respects pieces the player has already placed correctly.
- Support for puzzles with multiple valid solutions (matching against known valid tilings or finding compatible placements for the remaining uncovered silhouette).

## Phase 4: Physical Tangram Experience & Parametric STL Export
- Dedicated Physical Mode: clean reference view, timer/completion toggle, physical set theme preview, no forced digital solving.
- Client-side parametric binary STL generator for 3D-printable puzzle boards/trays and piece templates.
- Configurable physical parameters: base square size (mm), piece thickness, base plate thickness, border wall width, and XY printing clearance/tolerance.
- Interactive 2D/3D dimension preview before download.

## Phase 5: Photo-Based Solution Verification
- Camera capture (`getUserMedia` / mobile file input) and image upload flow.
- Client-side (or optional server-assisted) computer vision pipeline: background/table separation, perspective correction, silhouette extraction, and rotation/scale-invariant geometric matching against the target puzzle.
- Visual overlay showing detected shape vs. target silhouette with confidence feedback.

## Phase 6: Optional Accounts & Cloud Synchronization
- Optional authentication (no forced sign-up; anonymous local play always works).
- Sync completed puzzles, timestamps, custom color themes, and photo proof gallery across devices.
- Backend storage abstraction preserving the client repository interfaces introduced in Phase 2.

## Phase 7: Android Application
- Evaluate Capacitor (wrapping the web app + native camera plugins) vs. React Native vs. native Kotlin based on Phase 5 camera/CV performance and UX findings.
- Reuse `src/core/` domain logic and puzzle catalog.
- Mobile-tuned gestures (multi-touch rotation, haptic feedback on snap, streamlined camera workflow).
