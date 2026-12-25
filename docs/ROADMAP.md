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
- Human-readable unique puzzle identifiers (`TG-001`..`TG-090`) and balanced difficulty tiers (30 Beginner, 30 Intermediate, 30 Advanced).
- Searchable/filterable 300-puzzle library with overall and per-difficulty progress breakdown.
- Local progress and preference persistence (`localStorage` behind `UserDataRepository`).
- Customizable Tangram piece colors with 5 built-in presets, interactive 7-piece color studio, single-color set helper, and persistent multi-set custom themes.

## Phase 3: Progressive Hint System *(Completed)*
- Single-piece outline hints: clicking Hint immediately displays the exact color-tinted dashed ghost outline (+ flip guidance for the chiral parallelogram) for one unplaced piece at a time, automatically clearing once placed.
- Board-aware hint selection that respects pieces the player has already placed cleanly inside the silhouette.
- Multi-solution support via automatic $D_4$ symmetry expansion, explicit non-symmetric alternative tilings, and congruent piece-swap matching (`LT1↔LT2`, `ST1↔ST2`).

## Phase 4: Physical Tangram Experience & Parametric STL Export *(Completed)*
- Dedicated **Physical Mode** toggle (`Digital` | `Physical`, persisted locally): distraction-free reference silhouette with millimeter size readout, theme-colored progressive piece reveals (0–7), and physical completion tracking.
- Client-side parametric binary STL generator (`src/core/stl/`) supporting **Recessed Puzzle Trays**, **Flat Stencil Frames**, and a printable **7-Piece Tangram Set**.
- Configurable physical dimensions & tolerances (base square size, pocket/piece thickness, base floor thickness, border wall width, XY clearance tolerance) with a lazy-loaded interactive Three.js 3D preview and instant `.stl` download.
- True-size paper outlines as a PDF for A4 and Letter, for one puzzle or a book with a cover and one or several puzzles per page, in color or black only, with a reference box to check the print scale.
- Strict 2-manifold watertightness & volume tests across all 300 puzzles.

## Phase 5: Photo-Based Solution Verification *(Completed)*
- Mobile & desktop capture: native camera capture (`capture="environment"`), gallery/file upload, and live rear-camera viewfinder (`getUserMedia`, `playsInline`).
- Pure client-side computer vision pipeline (`src/core/vision/`): optional 4-corner perspective homography, lighting-gradient-resistant CIE Lab tabletop segmentation, morphological seam sealing, and rotation/scale/translation/mirror-invariant silhouette IoU matching.
- Live alignment overlay (detected mask tint + aligned target puzzle silhouette), sensitivity slider, and one-tap verified completion logging.

## Phase 6: Device Sync & Backup *(Completed)*
- Optional pairing by QR code or link, with no account and no server of our own. Encrypted copies travel through public Nostr relays.
- Each player pairs separately, so people sharing a device can sync with different devices.
- Paired devices list, preview before the first merge, and backup files that work without pairing.

---

### Deferred / Out of Scope
- **User accounts:** Not planned. The app stays local-first with no registration.
- **Dedicated Android application:** Dropped — the responsive web application (with touch controls, native mobile camera capture, and local persistence) serves both desktop and mobile browser users directly without requiring app installation.
