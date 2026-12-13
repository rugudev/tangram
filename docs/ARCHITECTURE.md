# Architecture & Technical Decisions

This document captures the requirements analysis, technical challenges, technology evaluation, and key Architectural Decision Records (ADRs) for the Tangram Puzzle Platform.

## 1. Requirements Analysis & Core Domain Model

The platform serves two complementary experiences around the same 7-piece Tangram domain:

1. **Digital solving**: Interactive manipulation (translate, rotate, flip) with responsive touch/mouse support, visual feedback, and geometric solution validation.
2. **Physical companion**: Browsing puzzles, matching custom themes to real-world wooden/acrylic sets, exporting parametric 3D-printable STL trays/templates, and verifying physical solutions from photographs.

Both experiences share the exact same **canonical Tangram domain**:
- Seven standard Euclidean shapes with fixed relative proportions (total area = 16 square units when the classic assembled square has side length 4).
- Puzzle definitions represented by their geometric silhouette and at least one verified reference arrangement of the 7 pieces.
- Geometric solution validation that verifies **coverage of the target silhouette without overlap**, rather than matching hardcoded piece IDs or a single rigid orientation.

---

## 2. Key Technical Challenges & Uncertainties

| Challenge | Why It Matters | Mitigation Strategy |
| --- | --- | --- |
| **Solution Equivalence & Multiple Solutions** | Congruent pieces (two large triangles, two small triangles), piece symmetries (square 4-fold, triangles reflection, parallelogram 2-fold), and genuinely distinct valid tilings mean comparing piece IDs/poses fails. | Validate geometrically using exact area coverage and pairwise overlap via convex polygon intersection. Any non-overlapping arrangement covering the target silhouette is accepted. |
| **Precision vs. Usability in Manipulation** | Floating-point angles (`45°` increments involve `√2`) and freehand dragging make exact vertex alignment frustrating without assistance, while snapping to hidden solution coordinates would spoil the puzzle. | Combine exact floating-point geometry (with explicit epsilon tolerances) and **non-spoiling magnetic snapping** to other placed pieces and the visible outer silhouette boundary only. |
| **Silhouette Rendering & STL Contours** | Rendering 7 adjacent reference polygons directly causes hairline SVG anti-aliasing seams and cannot drive clean 3D extrusion for STL trays. | Derive the exact outer boundary (and any interior hole loops) of the silhouette by planar edge cancellation across the interior-disjoint reference pieces. |
| **Parametric STL Export (Phase 4)** | Physical Tangram sets vary in base unit size (e.g., 80mm–150mm square), piece thickness, and printer clearance tolerances (0.2–0.5mm). | Because silhouette boundaries are exact closed 2D polygon rings in canonical units, scaling to millimeters, applying outward polygon offset for clearance, and extruding watertight triangle meshes (binary STL) can run entirely client-side. |
| **Photo-Based Verification (Phase 5)** | Camera perspective distortion, shadows, varying table backgrounds, and custom piece colors make naive color segmentation brittle. | Focus on silhouette contour extraction + perspective rectification (homography) + rotation/scale-invariant shape matching (e.g., Hu moments / Fourier descriptors / IoU after ICP alignment), potentially backed by OpenCV.js/WASM or a lightweight vision endpoint—evaluated in depth before Phase 5. |
| **Future Android Portability (Phase 7)** | Reimplementing geometry, snapping, validation, and puzzle catalogs in another language increases maintenance cost and risks divergence. | Keep `src/core/` strictly pure TypeScript with zero browser/DOM/React imports. This supports direct reuse via Capacitor/React Native/WebView or clean 1:1 porting to Kotlin without premature monorepo overhead. |

---

## 3. Architectural Decision Records (ADRs)

### ADR-001: Single Vite + React + TypeScript App with Strict `src/core` Boundary
- **Decision**: Use a single Vite + React + TypeScript repository with an explicit internal boundary: `src/core/` contains all geometry, Tangram piece models, snapping, validation, and puzzle data with **zero React/DOM/browser dependencies**; `src/state/` and `src/components/` handle presentation and interaction.
- **Alternatives Considered**:
  - *Turborepo / pnpm workspace monorepo from Day 1*: Rejected as premature complexity for Phase 1; `src/core/` can be extracted into a standalone package in minutes if/when a backend (Phase 6) or React Native app (Phase 7) needs it.
  - *Vanilla TypeScript without React*: Viable for Phase 1, but upcoming phases introduce rich UI state (puzzle browser/filters, theme editor, STL parameter controls, photo upload/review, account sync) where React improves clarity and maintainability.
- **Consequences**: Fast local iteration, zero monorepo tooling friction, while preserving full portability of domain logic.

### ADR-002: Canonical Coordinate System (4×4 Standard Square = Area 16)
- **Decision**: Define the canonical Tangram unit system so the classic assembled square has side length `4` and area `16`:
  - Large Triangle (×2): legs `2√2`, hypotenuse `4`, area `4` each.
  - Medium Triangle (×1): legs `2`, hypotenuse `2√2`, area `2`.
  - Small Triangle (×2): legs `√2`, hypotenuse `2`, area `1` each.
  - Square (×1): side `√2`, diagonals `2`, area `2`.
  - Parallelogram (×1): sides `2` and `√2`, height `1`, area `2` (the only chiral piece; flipping reflects it across its local Y axis).
- **Rationale**: In the classic square `[0, 4] × [0, 4]`, every piece vertex has integer coordinates. Scaling to pixels (SVG) or millimeters (Phase 4 STL export) is a single uniform scale factor (`scale = physicalSquareSizeMm / 4`).

### ADR-003: Exact Convex-Intersection Geometric Validation
- **Decision**: Validate solutions using exact convex polygon intersection (Sutherland-Hodgman clipping):
  1. Verify all 7 pieces are pairwise non-overlapping: `Area(P_i ∩ P_j) <= ε_overlap` for all `i < j`.
  2. Because every valid puzzle silhouette `T` is the interior-disjoint union of its 7 reference pieces `R_1..R_7`, compute exact piece-in-target coverage as:
     `Area(P_i ∩ T) = Σ_{k=1..7} Area(P_i ∩ R_k)`.
  3. A placement is valid if total overlap is within tolerance AND total covered area meets the required threshold (`>= 16 - ε_coverage`), equivalently meaning every piece lies inside `T` without overlapping another piece.
- **Rationale**:
  - Naturally accepts swapped congruent pieces, symmetries, and **all valid alternative tilings**—even ones not pre-enumerated.
  - Works seamlessly for concave silhouettes, silhouettes with interior holes, and disconnected shapes.
  - Runs in <0.1 ms (70 tiny convex-convex clips of 3–4 vertex polygons) with zero external geometry dependencies.

### ADR-004: SVG + Pointer Events for the Interactive Board
- **Decision**: Render the interactive Tangram board with SVG and standard DOM Pointer Events (`pointerdown`, `pointermove`, `pointerup` with pointer capture).
- **Alternatives Considered**: HTML5 Canvas 2D / WebGL.
- **Rationale**: With only 7 interactive polygons, SVG provides resolution-independent vector crispness, native exact polygon hit-testing, simple responsive `viewBox` scaling, clean styling for custom themes and hint overlays, and built-in keyboard/screen-reader accessibility. Pointer Events unify mouse, touch, and stylus input out of the box.

### ADR-005: Planar Edge Cancellation for Silhouette Contours
- **Decision**: Derive each puzzle's clean silhouette outline (outer rings and hole rings) directly from its 7 interior-disjoint reference polygons by splitting collinear T-junctions, cancelling opposite shared internal edges, tracing closed boundary loops, and merging collinear segments.
- **Rationale**: Keeps the reference solution as the single source of truth (guaranteed area 16 and solvability by construction), eliminates SVG seam artifacts, exposes only outer boundary vertices/edges to the snapping system (no solution spoilers), and produces clean closed contours ready for Phase 4 STL extrusion.

### ADR-006: Testing Strategy
- **Decision**: Use Vitest for automated unit and invariant tests covering geometry primitives, transformations, silhouette union extraction, snapping, solution validation (including alternative tilings and edge cases), and structural integrity of every puzzle in the catalog.

### ADR-007: Local Persistence Behind a Versioned Repository Abstraction (Phase 2)
- **Decision**: Persist puzzle completions, custom Tangram themes, active theme ID, and user preferences (`snapEnabled`, `rotationStepDeg`, `lastPuzzleId`) in browser `localStorage` via a versioned `UserDataRepository` interface (`src/storage/userDataStore.ts`) accepting an injected `KeyValueStorage`.
- **Theme Editing Trade-off**: Built-in presets (`Studio Classic`, `Natural Wood`, `Rainbow Set`, `Nordic Pastel`, `Monochrome Slate`) remain immutable; editing any piece color while a built-in preset is active automatically forks it into a new editable custom theme so users never encounter a read-only dead end.
- **Rationale**: Keeps `src/core/` completely free of browser storage globals, makes persistence resilience testable in Node with an in-memory adapter, and provides a clean swap/sync seam for Phase 6 optional user accounts.

