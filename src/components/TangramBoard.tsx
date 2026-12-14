import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getPieceDefinition,
  getPieceWorldPolygon,
  normalizeAngleDeg,
  polygonBounds,
  type BoardLayoutMode,
  type CompiledPuzzle,
  type PieceColorMap,
  type PieceHint,
  type PieceId,
  type PiecePlacement,
  type ValidationResult,
  type Vec2,
} from '../core';

import { useI18n } from '../i18n';

interface TangramBoardProps {
  readonly puzzle: CompiledPuzzle;
  readonly boardLayout: BoardLayoutMode;
  readonly placements: readonly PiecePlacement[];
  readonly pieceColors: PieceColorMap;
  readonly selectedPieceId: PieceId | null;
  readonly activeHint: PieceHint | null;
  readonly rotationStepDeg: 15 | 45;
  readonly lastSnapPoint: Vec2 | null;
  readonly validation: ValidationResult;
  readonly celebrateSolved?: boolean;
  readonly onSelectPiece: (pieceId: PieceId | null) => void;
  readonly onUpdatePiece: (
    pieceId: PieceId,
    x: number,
    y: number,
    rotationDeg?: number,
    applySnap?: boolean,
  ) => void;
  readonly onRotatePiece: (pieceId: PieceId, deltaDeg: number) => void;
  readonly onFlipPiece: (pieceId: PieceId) => void;
  readonly onClearSnapIndicator: () => void;
}

const MIN_ZOOM = 0.65;
const MAX_ZOOM = 2.5;
const ZOOM_STEP = 0.2;
const MICRO_OVERLAP_AREA_THRESHOLD = 0.28;
const STACKED_LIFT_SCALE = 1.032;
const STACKED_LIFT_DX = -0.045;
const STACKED_LIFT_DY = -0.085;

function clampZoom(value: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(value * 100) / 100));
}

type DragMode =
  | {
      readonly kind: 'move';
      readonly pieceId: PieceId;
      readonly pointerId: number;
      readonly offsetX: number;
      readonly offsetY: number;
      readonly downClientX: number;
      readonly downClientY: number;
      readonly downTimeMs: number;
      moved: boolean;
    }
  | {
      readonly kind: 'rotate';
      readonly pieceId: PieceId;
      readonly pointerId: number;
      readonly centerX: number;
      readonly centerY: number;
      readonly startPointerAngleDeg: number;
      readonly startPieceAngleDeg: number;
    }
  | {
      readonly kind: 'pan';
      readonly pointerId: number;
      readonly downClientX: number;
      readonly downClientY: number;
      readonly startPanX: number;
      readonly startPanY: number;
      moved: boolean;
    };

function polygonToSvgPoints(vertices: readonly Vec2[]): string {
  return vertices.map((v) => `${v.x.toFixed(4)},${v.y.toFixed(4)}`).join(' ');
}

export function TangramBoard({
  puzzle,
  boardLayout,
  placements,
  pieceColors,
  selectedPieceId,
  activeHint,
  rotationStepDeg,
  lastSnapPoint,
  validation,
  celebrateSolved = false,
  onSelectPiece,
  onUpdatePiece,
  onRotatePiece,
  onFlipPiece,
  onClearSnapIndicator,
}: TangramBoardProps) {
  const { t, format, pieceLabel, puzzleText } = useI18n();
  const localizedPuzzle = puzzleText(puzzle);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<DragMode | null>(null);
  const snapTimerRef = useRef<number | null>(null);
  const lastTapRef = useRef<{ readonly pieceId: PieceId; readonly timeMs: number } | null>(null);
  const activeTouchesRef = useRef<Map<number, Vec2>>(new Map());
  const pinchStartRef = useRef<{
    readonly pieceId: PieceId;
    readonly startTouchAngleDeg: number;
    readonly startPieceAngleDeg: number;
    readonly centerX: number;
    readonly centerY: number;
  } | null>(null);
  const pinchZoomRef = useRef<{
    readonly startDist: number;
    readonly startZoom: number;
  } | null>(null);
  const [draggingPieceId, setDraggingPieceId] = useState<PieceId | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<Vec2>({ x: 0, y: 0 });
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;

  // Reset board zoom & pan cleanly when switching puzzles or viewport orientation
  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [puzzle.id, boardLayout]);

  const clearSnapTimer = useCallback(() => {
    if (snapTimerRef.current !== null) {
      window.clearTimeout(snapTimerRef.current);
      snapTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearSnapTimer, [clearSnapTimer]);

  // Compute responsive base viewBox: landscape puts pieces left/right; portrait puts pieces below silhouette
  // so every piece is ~65% larger and far easier to grab on phones.
  const baseViewBox = useMemo(() => {
    if (boardLayout === 'portrait') {
      const halfW = Math.max(puzzle.bounds.width / 2 + 0.9, 5.1);
      const minY = Math.min(puzzle.bounds.minY - 0.85, -3.4);
      const maxY = Math.max(puzzle.bounds.maxY, 2.2) + 6.1;
      return {
        x: -halfW,
        y: minY,
        width: halfW * 2,
        height: maxY - minY,
      };
    }

    const halfW = Math.max(puzzle.bounds.width / 2 + 5.3, 8.2);
    const halfH = Math.max(puzzle.bounds.height / 2 + 2.4, 5.4);
    return {
      x: -halfW,
      y: -halfH,
      width: halfW * 2,
      height: halfH * 2,
    };
  }, [boardLayout, puzzle.bounds]);

  const clampPan = useCallback(
    (nextX: number, nextY: number, currentZoom: number): Vec2 => {
      if (currentZoom <= 1) return { x: 0, y: 0 };
      const maxPanX = (baseViewBox.width * (1 - 1 / currentZoom)) / 2 + 1.5;
      const maxPanY = (baseViewBox.height * (1 - 1 / currentZoom)) / 2 + 1.5;
      return {
        x: Math.max(-maxPanX, Math.min(maxPanX, nextX)),
        y: Math.max(-maxPanY, Math.min(maxPanY, nextY)),
      };
    },
    [baseViewBox.width, baseViewBox.height],
  );

  const applyZoom = useCallback(
    (nextZoomRaw: number) => {
      const nextZoom = clampZoom(nextZoomRaw);
      setZoom(nextZoom);
      setPan((prev) => clampPan(prev.x, prev.y, nextZoom));
    },
    [clampPan],
  );

  const viewBox = useMemo(() => {
    const cx = baseViewBox.x + baseViewBox.width / 2 + pan.x;
    const cy = baseViewBox.y + baseViewBox.height / 2 + pan.y;
    const width = baseViewBox.width / zoom;
    const height = baseViewBox.height / zoom;
    return {
      x: cx - width / 2,
      y: cy - height / 2,
      width,
      height,
    };
  }, [baseViewBox, zoom, pan]);

  // Attach a non-passive native wheel listener:
  // - Scrolling over the currently selected piece rotates it
  // - Scrolling elsewhere on the board (or trackpad pinch with ctrlKey) zooms the playground
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const handleNativeWheel = (event: WheelEvent) => {
      const targetEl = event.target as Element | null;
      const pieceGroup = targetEl?.closest('[data-piece-id]');
      const isOverSelected =
        Boolean(selectedPieceId) &&
        !event.ctrlKey &&
        pieceGroup?.getAttribute('data-piece-id') === selectedPieceId;

      event.preventDefault();
      if (isOverSelected && selectedPieceId) {
        const step = event.shiftKey ? 15 : rotationStepDeg;
        const direction = event.deltaY > 0 ? 1 : -1;
        onRotatePiece(selectedPieceId, direction * step);
        return;
      }

      const factor = event.deltaY < 0 ? 1.1 : 1 / 1.1;
      applyZoom(zoomRef.current * factor);
    };

    svg.addEventListener('wheel', handleNativeWheel, { passive: false });
    return () => svg.removeEventListener('wheel', handleNativeWheel);
  }, [selectedPieceId, rotationStepDeg, onRotatePiece, applyZoom]);

  const clientToSvg = useCallback((clientX: number, clientY: number): Vec2 | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const transformed = pt.matrixTransform(ctm.inverse());
    return { x: transformed.x, y: transformed.y };
  }, []);

  const liftedOverlapPieceIds = useMemo(() => {
    const set = new Set<PieceId>();
    for (const region of validation.overlapRegions) {
      set.add(region.upperPieceId);
    }
    return set;
  }, [validation.overlapRegions]);

  const tryStartPinchRotation = (fallbackPieceId?: PieceId): boolean => {
    if (activeTouchesRef.current.size !== 2) return false;
    const targetPieceId = selectedPieceId ?? fallbackPieceId ?? null;
    if (!targetPieceId) return false;

    const selected = placements.find((p) => p.pieceId === targetPieceId);
    if (!selected) return false;

    const pts = [...activeTouchesRef.current.values()];
    const a = pts[0]!;
    const b = pts[1]!;
    const angleDeg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    dragRef.current = null;
    setDraggingPieceId(selected.pieceId);
    pinchStartRef.current = {
      pieceId: selected.pieceId,
      startTouchAngleDeg: angleDeg,
      startPieceAngleDeg: selected.rotationDeg,
      centerX: selected.x,
      centerY: selected.y,
    };
    return true;
  };

  const handlePiecePointerDown = (
    event: React.PointerEvent<SVGGElement>,
    placement: PiecePlacement,
  ) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    event.stopPropagation();
    clearSnapTimer();

    if (event.pointerType === 'touch') {
      activeTouchesRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (tryStartPinchRotation(placement.pieceId)) {
        return;
      }
    }

    const point = clientToSvg(event.clientX, event.clientY);
    if (!point) return;

    svgRef.current?.setPointerCapture(event.pointerId);
    onSelectPiece(placement.pieceId);

    dragRef.current = {
      kind: 'move',
      pieceId: placement.pieceId,
      pointerId: event.pointerId,
      offsetX: placement.x - point.x,
      offsetY: placement.y - point.y,
      downClientX: event.clientX,
      downClientY: event.clientY,
      downTimeMs: Date.now(),
      moved: false,
    };
  };

  const handleRotateHandlePointerDown = (
    event: React.PointerEvent<SVGGElement>,
    placement: PiecePlacement,
  ) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    event.stopPropagation();
    clearSnapTimer();

    if (event.pointerType === 'touch') {
      activeTouchesRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (tryStartPinchRotation(placement.pieceId)) {
        return;
      }
    }

    const point = clientToSvg(event.clientX, event.clientY);
    if (!point) return;

    svgRef.current?.setPointerCapture(event.pointerId);
    setDraggingPieceId(placement.pieceId);

    const startPointerAngleDeg =
      (Math.atan2(point.y - placement.y, point.x - placement.x) * 180) / Math.PI;

    dragRef.current = {
      kind: 'rotate',
      pieceId: placement.pieceId,
      pointerId: event.pointerId,
      centerX: placement.x,
      centerY: placement.y,
      startPointerAngleDeg,
      startPieceAngleDeg: placement.rotationDeg,
    };
  };

  const handleSvgPointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (event.pointerType === 'touch') {
      activeTouchesRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

      // Two-finger twist rotates the selected piece; two-finger pinch with no selection zooms the board
      if (activeTouchesRef.current.size === 2) {
        if (tryStartPinchRotation()) {
          return;
        }
        const pts = [...activeTouchesRef.current.values()];
        const a = pts[0]!;
        const b = pts[1]!;
        const dist = Math.hypot(b.x - a.x, b.y - a.y);
        if (dist > 10) {
          dragRef.current = null;
          setIsPanning(false);
          pinchZoomRef.current = { startDist: dist, startZoom: zoomRef.current };
          return;
        }
      }
    }

    if (event.target === svgRef.current || (event.target as Element).hasAttribute('data-board-bg')) {
      if (zoomRef.current > 1 && (event.button === 0 || event.pointerType !== 'mouse')) {
        event.currentTarget.setPointerCapture(event.pointerId);
        dragRef.current = {
          kind: 'pan',
          pointerId: event.pointerId,
          downClientX: event.clientX,
          downClientY: event.clientY,
          startPanX: pan.x,
          startPanY: pan.y,
          moved: false,
        };
      } else {
        onSelectPiece(null);
      }
    }
  };

  const handlePointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (event.pointerType === 'touch' && activeTouchesRef.current.has(event.pointerId)) {
      activeTouchesRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

      if (pinchStartRef.current && activeTouchesRef.current.size === 2) {
        const pts = [...activeTouchesRef.current.values()];
        const a = pts[0]!;
        const b = pts[1]!;
        const currentTouchAngleDeg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
        const rawAngle =
          pinchStartRef.current.startPieceAngleDeg +
          (currentTouchAngleDeg - pinchStartRef.current.startTouchAngleDeg);
        const snappedAngle = normalizeAngleDeg(
          Math.round(rawAngle / rotationStepDeg) * rotationStepDeg,
        );
        onUpdatePiece(
          pinchStartRef.current.pieceId,
          pinchStartRef.current.centerX,
          pinchStartRef.current.centerY,
          snappedAngle,
          false,
        );
        return;
      }

      if (pinchZoomRef.current && activeTouchesRef.current.size === 2) {
        const pts = [...activeTouchesRef.current.values()];
        const a = pts[0]!;
        const b = pts[1]!;
        const dist = Math.hypot(b.x - a.x, b.y - a.y);
        if (dist > 10) {
          applyZoom(pinchZoomRef.current.startZoom * (dist / pinchZoomRef.current.startDist));
        }
        return;
      }
    }

    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    if (drag.kind === 'pan') {
      const dxPx = event.clientX - drag.downClientX;
      const dyPx = event.clientY - drag.downClientY;
      if (!drag.moved && Math.hypot(dxPx, dyPx) > 6) {
        drag.moved = true;
        setIsPanning(true);
      }
      if (!drag.moved) return;

      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const unitsPerPx = Math.max(viewBox.width / rect.width, viewBox.height / rect.height);
      setPan(
        clampPan(
          drag.startPanX - dxPx * unitsPerPx,
          drag.startPanY - dyPx * unitsPerPx,
          zoomRef.current,
        ),
      );
      return;
    }

    const point = clientToSvg(event.clientX, event.clientY);
    if (!point) return;

    if (drag.kind === 'move') {
      const distPx = Math.hypot(
        event.clientX - drag.downClientX,
        event.clientY - drag.downClientY,
      );
      if (!drag.moved && distPx > 6) {
        drag.moved = true;
        setDraggingPieceId(drag.pieceId);
      }
      if (!drag.moved) return;

      const rawX = point.x + drag.offsetX;
      const rawY = point.y + drag.offsetY;
      // Clamp generously within the full base board so pieces cannot be lost off-screen.
      const clampedX = Math.max(
        baseViewBox.x + 0.4,
        Math.min(baseViewBox.x + baseViewBox.width - 0.4, rawX),
      );
      const clampedY = Math.max(
        baseViewBox.y + 0.4,
        Math.min(baseViewBox.y + baseViewBox.height - 0.4, rawY),
      );
      onUpdatePiece(drag.pieceId, clampedX, clampedY, undefined, true);
    } else if (drag.kind === 'rotate') {
      const currentAngleDeg =
        (Math.atan2(point.y - drag.centerY, point.x - drag.centerX) * 180) / Math.PI;
      const rawAngle = drag.startPieceAngleDeg + (currentAngleDeg - drag.startPointerAngleDeg);
      const step = event.shiftKey ? 15 : rotationStepDeg;
      const snappedAngle = normalizeAngleDeg(Math.round(rawAngle / step) * step);
      onUpdatePiece(drag.pieceId, drag.centerX, drag.centerY, snappedAngle, false);
    }
  };

  const handlePointerUp = (event: React.PointerEvent<SVGSVGElement>) => {
    if (event.pointerType === 'touch') {
      activeTouchesRef.current.delete(event.pointerId);
      if (activeTouchesRef.current.size < 2) {
        if (pinchStartRef.current) {
          pinchStartRef.current = null;
          setDraggingPieceId(null);
        }
        pinchZoomRef.current = null;
      }
    }

    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setDraggingPieceId(null);
    setIsPanning(false);

    if (drag.kind === 'pan') {
      if (!drag.moved) {
        onSelectPiece(null);
      }
      return;
    }

    // Detect clean tap vs double-tap (works reliably across iOS Safari, Android Chrome, and desktop):
    // 1 tap selects & reveals the rotation ring; double-tap flips chiral pieces (Parallelogram)
    // and rotates non-chiral pieces by one step.
    if (drag.kind === 'move' && !drag.moved && Date.now() - drag.downTimeMs < 320) {
      const now = Date.now();
      const prevTap = lastTapRef.current;
      if (prevTap && prevTap.pieceId === drag.pieceId && now - prevTap.timeMs < 360) {
        lastTapRef.current = null;
        const def = getPieceDefinition(drag.pieceId);
        if (def.isChiral) {
          onFlipPiece(drag.pieceId);
        } else {
          onRotatePiece(drag.pieceId, rotationStepDeg);
        }
      } else {
        lastTapRef.current = { pieceId: drag.pieceId, timeMs: now };
      }
    } else {
      lastTapRef.current = null;
    }

    clearSnapTimer();
    snapTimerRef.current = window.setTimeout(() => {
      snapTimerRef.current = null;
      onClearSnapIndicator();
    }, 350);
  };

  const selectedPlacement = useMemo(
    () => placements.find((p) => p.pieceId === selectedPieceId) ?? null,
    [placements, selectedPieceId],
  );

  const rotateHandlePos = useMemo(() => {
    if (!selectedPlacement) return null;
    const poly = getPieceWorldPolygon(selectedPlacement);
    const bounds = polygonBounds(poly);
    const radius = Math.max(bounds.width, bounds.height) / 2 + 0.52;
    const rad = ((selectedPlacement.rotationDeg - 90) * Math.PI) / 180;
    return {
      radius,
      x: selectedPlacement.x + Math.cos(rad) * radius,
      y: selectedPlacement.y + Math.sin(rad) * radius,
    };
  }, [selectedPlacement]);

  const zoomPercent = Math.round(zoom * 100);
  const isDefaultView = zoom === 1 && pan.x === 0 && pan.y === 0;
  const gridMinX = Math.min(baseViewBox.x, viewBox.x) - 4;
  const gridMinY = Math.min(baseViewBox.y, viewBox.y) - 4;
  const gridWidth = Math.max(baseViewBox.width, viewBox.width) + 8;
  const gridHeight = Math.max(baseViewBox.height, viewBox.height) + 8;

  return (
    <div
      className={[
        'board-wrapper',
        validation.isSolved ? 'board-solved' : '',
        celebrateSolved ? 'board-celebrate' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div
        className="board-zoom-controls"
        role="group"
        aria-label={t.board.zoomControlsAria}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="zoom-btn"
          disabled={zoom <= MIN_ZOOM + 1e-4}
          onClick={() => applyZoom(zoom - ZOOM_STEP)}
          aria-label={t.board.zoomOut}
          title={t.board.zoomOut}
        >
          −
        </button>
        <button
          type="button"
          className="zoom-btn zoom-reset-btn"
          disabled={isDefaultView}
          onClick={() => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }}
          aria-label={format(t.board.zoomResetAria, { percent: zoomPercent })}
          title={t.board.zoomResetTitle}
        >
          {zoomPercent}%
        </button>
        <button
          type="button"
          className="zoom-btn"
          disabled={zoom >= MAX_ZOOM - 1e-4}
          onClick={() => applyZoom(zoom + ZOOM_STEP)}
          aria-label={t.board.zoomIn}
          title={t.board.zoomIn}
        >
          +
        </button>
      </div>

      <svg
        ref={svgRef}
        className={[
          'tangram-svg',
          zoom > 1 ? 'is-pannable' : '',
          isPanning ? 'is-panning' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
        preserveAspectRatio="xMidYMid meet"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerDown={handleSvgPointerDown}
        role="application"
        aria-label={format(t.board.boardAria, { name: localizedPuzzle.name })}
      >
        <defs>
          <pattern
            id="board-dot-grid"
            width="0.5"
            height="0.5"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="0.25" cy="0.25" r="0.025" fill="#D5CEC2" />
          </pattern>
          <pattern
            id="overlap-hatch-pattern"
            width="0.24"
            height="0.24"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="0.24" height="0.24" fill="#FFFFFF" fillOpacity="0.92" />
            <rect width="0.115" height="0.24" fill="#1F2429" fillOpacity="0.88" />
          </pattern>
          <filter id="piece-shadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="0.06" stdDeviation="0.07" floodColor="#1E242B" floodOpacity="0.18" />
          </filter>
          <filter id="piece-shadow-lifted" x="-25%" y="-25%" width="150%" height="150%">
            <feDropShadow dx="0" dy="0.14" stdDeviation="0.13" floodColor="#1E242B" floodOpacity="0.28" />
          </filter>
          <filter id="piece-shadow-stacked" x="-35%" y="-35%" width="170%" height="170%">
            <feDropShadow dx="0.06" dy="0.18" stdDeviation="0.15" floodColor="#141920" floodOpacity="0.36" />
          </filter>
        </defs>

        {/* Subtle drafting dot-grid background */}
        <rect
          data-board-bg="true"
          x={gridMinX}
          y={gridMinY}
          width={gridWidth}
          height={gridHeight}
          fill="url(#board-dot-grid)"
        />

        {/* Target puzzle silhouette */}
        <g className="silhouette-layer" data-board-bg="true">
          <path
            data-board-bg="true"
            d={puzzle.silhouettePath}
            fillRule="evenodd"
            className={`silhouette-shape ${validation.isSolved ? 'solved' : ''}`}
          />
        </g>

        {/* Single-Piece Hint Outline Border */}
        {activeHint && !validation.isSolved && (
          <g className="hint-layer" pointerEvents="none">
            <polygon
              points={polygonToSvgPoints(activeHint.targetPolygon)}
              className="hint-ghost-polygon"
            />
          </g>
        )}

        {/* The 7 interactive Tangram pieces */}
        <g className="pieces-layer">
          {placements.map((placement) => {
            const label = pieceLabel(placement.pieceId);
            const worldPoly = getPieceWorldPolygon(placement);
            const isSelected = placement.pieceId === selectedPieceId;
            const isDragging = placement.pieceId === draggingPieceId;
            const isStackedOverlap =
              !validation.isSolved && liftedOverlapPieceIds.has(placement.pieceId);
            const stackedTransform = isStackedOverlap
              ? `translate(${(placement.x + STACKED_LIFT_DX).toFixed(4)} ${(placement.y + STACKED_LIFT_DY).toFixed(4)}) scale(${STACKED_LIFT_SCALE}) translate(${(-placement.x).toFixed(4)} ${(-placement.y).toFixed(4)})`
              : undefined;
            const pieceFilter = isStackedOverlap
              ? 'url(#piece-shadow-stacked)'
              : isDragging
                ? 'url(#piece-shadow-lifted)'
                : 'url(#piece-shadow)';

            return (
              <g
                key={placement.pieceId}
                data-piece-id={placement.pieceId}
                className={[
                  'tangram-piece',
                  isSelected ? 'selected' : '',
                  isDragging ? 'dragging' : '',
                  isStackedOverlap ? 'overlapping-stacked' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                transform={stackedTransform}
                filter={pieceFilter}
                onPointerDown={(e) => handlePiecePointerDown(e, placement)}
                role="button"
                tabIndex={0}
                aria-label={format(
                  placement.flipped ? t.board.pieceAriaFlipped : t.board.pieceAria,
                  { label, angle: Math.round(placement.rotationDeg) },
                )}
                onFocus={() => onSelectPiece(placement.pieceId)}
              >
                <polygon
                  points={polygonToSvgPoints(worldPoly)}
                  fill={pieceColors[placement.pieceId]}
                  className="tangram-piece-polygon"
                />
              </g>
            );
          })}
        </g>

        {/* Stacked Lift + Hatched Intersection Lens + Micro-Ring overlap feedback */}
        {!validation.isSolved && validation.overlapRegions.length > 0 && (
          <g className="overlap-feedback-layer" pointerEvents="none">
            {validation.overlapRegions.map((region) => {
              const liftedPoly = region.polygon.map((v) => ({
                x: v.x + STACKED_LIFT_DX * 0.35,
                y: v.y + STACKED_LIFT_DY * 0.35,
              }));
              const points = polygonToSvgPoints(liftedPoly);
              const isMicroOverlap = region.area < MICRO_OVERLAP_AREA_THRESHOLD;
              const cx = region.centroid.x + STACKED_LIFT_DX * 0.35;
              const cy = region.centroid.y + STACKED_LIFT_DY * 0.35;

              return (
                <g
                  key={`${region.lowerPieceId}__${region.upperPieceId}`}
                  className="overlap-region"
                >
                  <polygon
                    points={points}
                    fill="url(#overlap-hatch-pattern)"
                    className="overlap-hatch-polygon"
                  />
                  <polygon points={points} fill="none" className="overlap-hatch-inner" />
                  {isMicroOverlap && (
                    <g className="overlap-micro-ring">
                      <circle cx={cx} cy={cy} r="0.24" className="overlap-micro-ring-ping" />
                      <circle cx={cx} cy={cy} r="0.23" className="overlap-micro-ring-halo" />
                      <circle cx={cx} cy={cy} r="0.23" className="overlap-micro-ring-core" />
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        )}

        {/* Magnetic snap indicator */}
        {lastSnapPoint && (
          <g className="snap-indicator" pointerEvents="none">
            <circle cx={lastSnapPoint.x} cy={lastSnapPoint.y} r="0.16" className="snap-ring" />
            <circle cx={lastSnapPoint.x} cy={lastSnapPoint.y} r="0.06" className="snap-dot" />
          </g>
        )}

        {/* On-canvas rotation handle for the selected piece (hidden mid-drag so finger/cursor stays unobstructed) */}
        {selectedPlacement && rotateHandlePos && !validation.isSolved && !draggingPieceId && (
          <g className="rotation-gizmo">
            <circle
              cx={selectedPlacement.x}
              cy={selectedPlacement.y}
              r={rotateHandlePos.radius}
              className="rotation-orbit"
              pointerEvents="none"
            />
            <line
              x1={selectedPlacement.x}
              y1={selectedPlacement.y}
              x2={rotateHandlePos.x}
              y2={rotateHandlePos.y}
              className="rotation-stem"
              pointerEvents="none"
            />
            <circle
              cx={selectedPlacement.x}
              cy={selectedPlacement.y}
              r="0.09"
              className="rotation-pivot"
              pointerEvents="none"
            />
            <g
              className="rotation-handle"
              onPointerDown={(e) => handleRotateHandlePointerDown(e, selectedPlacement)}
              role="slider"
              aria-label={t.board.rotateHandleAria}
              aria-valuemin={0}
              aria-valuemax={359}
              aria-valuenow={Math.round(selectedPlacement.rotationDeg)}
            >
              <circle cx={rotateHandlePos.x} cy={rotateHandlePos.y} r="0.52" fill="transparent" />
              <circle
                cx={rotateHandlePos.x}
                cy={rotateHandlePos.y}
                r={boardLayout === 'portrait' ? '0.25' : '0.2'}
                className="rotation-knob"
              />
              <path
                d={`M ${(rotateHandlePos.x - 0.07).toFixed(3)} ${(rotateHandlePos.y - 0.02).toFixed(3)} A 0.08 0.08 0 1 1 ${(rotateHandlePos.x + 0.07).toFixed(3)} ${(rotateHandlePos.y - 0.02).toFixed(3)}`}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="0.035"
                strokeLinecap="round"
                pointerEvents="none"
              />
            </g>
          </g>
        )}
      </svg>
    </div>
  );
}
