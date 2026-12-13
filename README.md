# Tangram Puzzle Platform

A browser-based Tangram puzzle platform designed to bridge digital and physical Tangram play.

## Vision

- **Play digitally** right in the browser with crisp vector geometry, intuitive piece manipulation, magnetic snapping, and mathematically exact solution validation.
- **Complement physical sets** (upcoming phases) with custom piece color themes matching real-world sets, a categorized puzzle library, progressive hints, parametric 3D-printable STL board exports, and photo-based physical solution verification.

## Current Status

- **Phase 1: Playable Browser-Based MVP** — In progress.
- See [docs/ROADMAP.md](docs/ROADMAP.md) for the full phased plan.
- See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for technical analysis and architectural decisions.

## Getting Started

### Prerequisites

- Node.js 20+ and npm

### Setup & Development

```bash
npm install
npm run dev
```

### Testing & Verification

```bash
# Run automated test suite
npm test

# Type-check and build for production
npm run build
```

## Project Structure

```text
docs/
  ARCHITECTURE.md   # Requirements analysis, technical challenges, ADRs
  ROADMAP.md        # Phased development plan
src/
  core/             # Pure TypeScript domain logic (no React/DOM imports)
    geometry/       # 2D vectors, transforms, convex clipping, silhouette union
    tangram/        # Standard 7-piece definitions, placement state, snapping
    validation/     # Exact geometric solution validator
    puzzles/        # Curated puzzle catalog with verified reference solutions
  state/            # Client game state & reducer
  components/       # Interactive SVG Tangram board & UI controls
  styles/           # Styling and design tokens
```
