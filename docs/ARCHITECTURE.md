# Architecture & Technical Decisions

This document captures the requirements analysis, technical challenges, technology evaluation, and key Architectural Decision Records (ADRs) for the Tangram Puzzle Platform.

## 1. Requirements Analysis & Core Domain Model

The platform serves two complementary experiences around the same 7-piece Tangram domain:

1. **Digital solving**: Interactive manipulation (translate, rotate, flip) with responsive touch/mouse support, visual feedback, and geometric solution validation.
2. **Physical companion**: Browsing puzzles, matching custom themes to real-world wooden/acrylic sets, exporting parametric 3D-printable STL trays/templates, printing true-size outlines on paper, and verifying physical solutions from photographs.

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
| **Core Portability & Maintainability** | Coupling geometric math, validation, hints, STL generation, or computer vision to React/DOM makes testing harder and limits reuse. | Keep `src/core/` strictly pure TypeScript with zero browser/DOM/React imports, making all domain engines independently testable and portable. |

---

## 3. Architectural Decision Records (ADRs)

### ADR-001: Single Vite + React + TypeScript App with Strict `src/core` Boundary
- **Decision**: Use a single Vite + React + TypeScript repository with an explicit internal boundary: `src/core/` contains all geometry, Tangram piece models, snapping, validation, and puzzle data with **zero React/DOM/browser dependencies**; `src/state/` and `src/components/` handle presentation and interaction.
- **Alternatives Considered**:
  - *Turborepo / pnpm workspace monorepo from Day 1*: Rejected as premature complexity; `src/core/` can be extracted into a standalone package at any time if ever needed.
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

### ADR-007: Local-First Persistence Behind a Versioned Storage Module (Phase 2)
- **Decision**: Persist puzzle completions, custom Tangram themes, active theme ID, and user preferences (`snapEnabled`, `rotationStepDeg`, `lastPuzzleId`) locally in browser `localStorage` via a versioned `UserDataRepository` (`src/storage/userDataStore.ts`) accepting an injected `KeyValueStorage`.
- **Theme Editing Trade-off**: Built-in presets (`Studio Classic`, `Natural Wood`, `Rainbow Set`, `Nordic Pastel`, `Monochrome Slate`) remain immutable; editing any piece color while a built-in preset is active automatically forks it into a new editable custom theme so users never encounter a read-only dead end.
- **Rationale**: Keeps `src/core/` free of browser storage globals, keeps the app fully local-first with zero backend complexity, and makes persistence resilience easy to test in Node with an in-memory adapter.

### ADR-008: Multi-Solution Progressive Hint Engine (Phase 3)
- **Decision**: Expand each puzzle's seed solution(s) (`referenceSolution` + optional `alternativeSolutions`) across all 8 $D_4$ dihedral symmetries at puzzle compilation time, validating and geometrically deduplicating them into `puzzle.validSolutions` (`src/core/puzzles/solutions.ts`).
- **Board-Aware Matching**: When computing a hint (`src/core/hints/hintEngine.ts`), score every `(validSolution, congruentPieceAssignment)` pair using exact convex-polygon Intersection-over-Union (IoU) against the player's current placements. Select the valid solution most compatible with what the player has already placed inside the silhouette, then guide one unplaced piece progressively:
  1. **Level 1 (Region Nudge)**: Highlights the target piece and a soft region beacon without spoiling exact orientation.
  2. **Level 2 (Ghost Outline)**: Reveals the exact color-tinted dashed polygon and flags when the chiral parallelogram requires flipping.
  3. **Optional Level 3 (Place Piece)**: Explicit user-triggered snap of that single piece into place.
- **Trade-off**: Pre-enumerating dihedral symmetries plus explicit non-symmetric alternatives is deterministic, instantaneous (<1 ms), and 100% pure TypeScript. Truly exotic, non-enumerated alternative partial tilings could still be solved freely (the validator accepts *all* geometric tilings), though hints will steer toward the closest known valid solution.

### ADR-009: Client-Side Parametric Binary STL Generation (Phase 4)
- **Decision**: Generate slicer-ready little-endian binary STL meshes entirely client-side in pure TypeScript (`src/core/stl/polygonOps.ts`, `src/core/stl/stlGenerator.ts`) with zero external CAD or geometry libraries.
- **Geometry Pipeline**:
  1. Convert the puzzle's merged silhouette contour rings from SVG Y-down to 3D-printer build-plate Y-up coordinates scaled by `baseSquareSizeMm / 4`.
  2. Apply outward mitered polygon offsetting (`clearanceMm >= 0.05 mm`) with miter-limit beveling, then run a 2D planar union (with outward-normal winding probes) so pinch-point contacts and enclosed courtyards fuse cleanly into non-self-intersecting outer and hole rings.
  3. Triangulate horizontal caps (outer box minus pockets, pocket floors minus interior islands) via Eberly hole bridging + ear-clipping using shared bit-identical vertex coordinates with vertical extrusion walls.
- **3D Preview Strategy**: Render the generated binary STL buffer directly in an interactive Three.js WebGL viewport (`src/components/StlPreview3D.tsx`) with `OrbitControls`, millimeter build-plate grid, crisp edge lines, camera presets (`3D Iso`, `Top`, `Side`), and filament color swatches. Loaded lazily via `React.lazy` so the main puzzle app bundle stays lightweight (~95 KB gzipped) while giving users full 3D inspection before printing.
- **Verification**: Automated Vitest half-edge manifoldness and signed-volume tests verify every puzzle (`TG-001`–`TG-015`) across `tray`, `stencil`, and `pieces` export styles has 0 duplicate edges, 0 unmatched edges (strictly watertight 2-manifold), and exact positive volume.

### ADR-010: Client-Side Silhouette Photo Verification (Phase 5)
- **Decision**: Implement photo verification entirely on-device in pure TypeScript (`src/core/vision/`) operating on plain RGBA pixel arrays (`RgbaImage`) with zero external CV/WASM dependencies.
- **Pipeline**:
  1. **Perspective Rectification (`homography.ts`)**: Optional 4-corner tabletop homography (8×8 DLT solver + bilinear resampling) downscales to a ~180 px working image and removes camera tilt.
  2. **Gradient-Resistant CIE Lab Segmentation (`segmentation.ts`)**: Fits a 4-corner bilinear background field from border medians in CIE $L^*a^*b^*$, computes a shadow-tolerant distance map (weighting luminance below chroma), applies Otsu adaptive thresholding (tunable via user sensitivity slider), seals inter-piece seams with morphological closing/opening, and isolates the primary puzzle component(s).
  3. **Invariant Coarse-to-Fine Silhouette Matching (`matcher.ts`)**: Normalizes the detected mask by exact centroid and rotation-invariant $\sqrt{\text{Area}}$ scale ($\sqrt{16} / \sqrt{A_{\text{det}}}$), performs a 6° coarse angular scan × mirror flip, and refines to 1° + micro translation/scale via inverse pixel-to-pixel IoU against the canonical 96×96 puzzle raster.
- **Mobile & Privacy Benefits**: Runs in ~30–100 ms directly in phone and desktop browsers, works offline with zero photo uploads, supports any physical piece colors and alternative tilings, and pairs live rear `getUserMedia` camera capture with a universal native `<input type="file" capture="environment">` fallback.

### ADR-011: Accountless Device Sync over Public Relays (Phase 6)
- **Decision**: Sync paired devices through public Nostr relays (`src/sync/`). Each device stays complete on its own; relays only carry copies.
- **Per player (`manager.ts`)**: Each player has their own secret, paired devices and sync document, so players on a shared device choose separately whom to sync with. One engine (`engine.ts`) runs per paired player, also while someone else plays. Pairing is how two profiles are declared to be the same person; names are never used for that. This decides which devices get a player's data. It doesn't hide players from each other on a shared device.
- **Document (`doc.ts`)**: A player's synced data is a flat map of `key -> [edited at, value]`, where a null value marks a deletion. `capture` compares the app's data with the previous document, so features do not need to report edits. `merge` picks the newest value per key and nothing else, which makes it a last-writer-wins CRDT: any order and grouping gives the same result.
- **Deletions belong to a group**: The document remembers its group's address, also after leaving. Returning to that group is a normal merge. Joining another one starts from a first capture (`join`), so neither side's earlier deletions reach the other. Importing a backup (`restore`) ignores the file's deletions and brings back items deleted since, while newer edits win.
- **Pairing and encryption (`crypto.ts`)**: The QR code holds a random 256-bit secret and the relay list, after `#` so it never reaches a web server. HKDF derives a signing key (whose public half is the shared address) and an AES-GCM key. Content that fails AES-GCM authentication is ignored. Everyone with the secret has full access to that player, so removing a lost device means pairing the others again with a new code.
- **Combining**: Whoever scans a code adds the player or combines them with one already here. Combining cannot be undone, so it is only suggested when the current player has nothing yet.
- **Transport (`relay.ts`)**: Each device replaces only its own posts (kind 30078), split to stay under relay size limits. Presence uses kind 20078, which relays do not store. Players share one connection per relay. Their addresses and device IDs differ, but a relay can still guess they share a device from that connection. Tests swap in an in-memory transport.
- **Safety**: Unreadable storage pauses that player's sync instead of looking like a deletion. App data is written before the document, merges wait while a piece is dragged, and a Web Lock lets only the most recently used tab sync.
- **Not synced**: Language, solve mode, STL settings, paper size, active theme, and active player.
- **Print log**: Kept per player. As a shared log, it would send one player's prints to another player's devices.
- **Earlier version**: Sync first covered the whole device with one secret (`#sync=` links). Those pairings are dropped and set up again per player. Version 1 backup files still open.
- **Limits**: Relays may drop data, so sync is not a backup. They can see IP addresses, timing, and sizes. Conflicts use device clocks.

### ADR-012: True-Size Paper Outlines as Generated PDFs
- **Decision**: Generate paper outlines as PDFs on the device (`src/core/paper/`), for a single puzzle or a book.
- **Why not browser print**: Page size, margins and scaling of printed web pages vary between browsers and print dialogs. A PDF fixes the page size and coordinates in the file, and its `PrintScaling /None` preference asks viewers to start at actual size. Not every viewer honours it, so there is also a 100 × 10 mm reference box whose first cell is a 10 mm square. A single print has it at the foot. A book has it once, on the cover, because one print job uses one scale.
- **Layout (`paperLayout.ts`)**: Uses the same `baseSquareSizeMm` as the STL export, scaled by `baseSquareSizeMm / 4`. Pages and text are always upright. If an outline is too wide, only the outline is turned a quarter to the left, with a note beside its difficulty. Difficulty is five small triangles filled up to the rating, so it needs no translation. If neither way fits, the puzzle is reported and left out, never shrunk. Books keep 20 mm free on both sides, so the same file works for one- and two-sided printing.
- **Several puzzles per page**: The default for books, with a checkbox for one per page. Each page takes the next puzzle, then any of the following 12 that still fit at true size, in rows. The short look-ahead saves paper while keeping the book close to its order.
- **Outline**: Only the silhouette contour is drawn. It is lightly shaded so that enclosed gaps read as gaps, and no inner piece edges reach the file.
- **Pages (`paperPages.ts`)**: A page is a list of paths and texts. The PDF and the on-screen preview both draw that list, so they can't differ. A book starts with a cover that shows its puzzles.
- **Pieces to cut out (`piecesLayout.ts`)**: The second page of a book has the seven pieces at true size. They are drawn apart, because the assembled square is itself a puzzle. The page is left out for sets too large to fit, a little over 150 mm.
- **Color or black only**: Black-only pages use pure greys with the PDF grey operators, so no colored ink is requested. The choice is stored per device, like the paper size.
- **App address and version**: The cover's address is read from the page that is open, so it stays right if the app moves. The version comes from `package.json`. Books already printed keep the old address, so redirect it after a move.
- **PDF writer (`pdf.ts`)**: Pages are only shapes and short labels, so a small writer replaces a PDF library. Headings use an embedded subset of Roboto Slab (`headingFont.ts`, Apache 2.0). Small labels use the viewer's built-in Helvetica. `ğ`, `ş` and `İ` are built from a letter and an accent, because the built-in font isn't guaranteed to include them. A test checks that every puzzle name and label can be printed.
- **No solutions in books**: Pages show each puzzle's code, and the app reveals its solution.
- **Not in the print log**: The log tracks trays and stencils with their STL settings. Counting paper would mark puzzles as printed that have no tray, and synced devices on an older version would read the entries as trays.
