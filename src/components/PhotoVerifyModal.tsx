import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FULL_FRAME_QUAD,
  isIdentityQuad,
  rectifyAndResizeImage,
  verifyPuzzlePhoto,
  type CompiledPuzzle,
  type NormalizedQuad,
  type PhotoVerificationResult,
  type RgbaImage,
  type Vec2,
} from '../core';

import { ScanReview, type ScanProgress } from './ScanReview';
import { useI18n } from '../i18n';

interface PhotoVerifyModalProps {
  readonly scan?: ScanProgress;
  readonly isOpen: boolean;
  readonly puzzle: CompiledPuzzle;
  readonly onVerifiedSolve: () => void;
  readonly onClose: () => void;
}

type ModalStage = 'idle' | 'camera' | 'review';

const SOURCE_MAX_DIM = 720;

function extractRgbaFromSource(
  source: CanvasImageSource,
  naturalWidth: number,
  naturalHeight: number,
): { rgba: RgbaImage; previewDataUrl: string } {
  const scale = Math.min(1, SOURCE_MAX_DIM / Math.max(naturalWidth, naturalHeight));
  const w = Math.max(32, Math.round(naturalWidth * scale));
  const h = Math.max(32, Math.round(naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context');
  }
  ctx.drawImage(source, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);

  return {
    rgba: { width: w, height: h, data: imgData.data },
    previewDataUrl: canvas.toDataURL('image/jpeg', 0.85),
  };
}

export function PhotoVerifyModal({
  scan,
  isOpen,
  puzzle,
  onVerifiedSolve,
  onClose,
}: PhotoVerifyModalProps) {
  const { t, format, puzzleText } = useI18n();
  const localizedPuzzle = puzzleText(puzzle);
  const [stage, setStage] = useState<ModalStage>('idle');
  const [sourceImage, setSourceImage] = useState<RgbaImage | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [quad, setQuad] = useState<NormalizedQuad>(FULL_FRAME_QUAD);
  const [editingPerspective, setEditingPerspective] = useState(false);
  const [sensitivity, setSensitivity] = useState(0);
  const [showMaskTint, setShowMaskTint] = useState(true);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [draggingCorner, setDraggingCorner] = useState<number | null>(null);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const perspectiveSvgRef = useRef<SVGSVGElement | null>(null);

  const supportsLiveCamera =
    typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const resetModalState = useCallback(() => {
    stopCamera();
    setStage('idle');
    setSourceImage(null);
    setPreviewDataUrl(null);
    setQuad(FULL_FRAME_QUAD);
    setEditingPerspective(false);
    setSensitivity(0);
    setCameraError(null);
  }, [stopCamera]);

  useEffect(() => {
    if (!isOpen) {
      resetModalState();
      return;
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('keydown', handleEsc);
      stopCamera();
    };
  }, [isOpen, onClose, resetModalState, stopCamera]);

  // Run verification live whenever photo, puzzle, quad, or sensitivity changes
  const verification: PhotoVerificationResult | null = useMemo(() => {
    if (!sourceImage || scan) return null;
    return verifyPuzzlePhoto(sourceImage, puzzle, {
      quad,
      sensitivity,
      allowMirror: true,
    });
  }, [sourceImage, puzzle, quad, sensitivity, scan]);

  // Paint the rectified photo + detected mask + aligned target silhouette overlay onto the review canvas
  useEffect(() => {
    if (!sourceImage || !verification || editingPerspective) return;
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;

    const working = rectifyAndResizeImage(sourceImage, quad, 180);
    const scale = 2;
    const cw = working.width * scale;
    const ch = working.height * scale;
    canvas.width = cw;
    canvas.height = ch;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Draw working photo scaled up cleanly
    const temp = document.createElement('canvas');
    temp.width = working.width;
    temp.height = working.height;
    const tCtx = temp.getContext('2d');
    if (!tCtx) return;

    const imgData = new ImageData(
      new Uint8ClampedArray(working.data),
      working.width,
      working.height,
    );

    if (showMaskTint) {
      const tintR = verification.isValid ? 42 : 46;
      const tintG = verification.isValid ? 168 : 134;
      const tintB = verification.isValid ? 122 : 193;
      const alpha = 0.34;
      for (let i = 0; i < verification.detectedMask.length; i++) {
        if (verification.detectedMask[i] === 1) {
          const off = i * 4;
          imgData.data[off] = Math.round(imgData.data[off]! * (1 - alpha) + tintR * alpha);
          imgData.data[off + 1] = Math.round(imgData.data[off + 1]! * (1 - alpha) + tintG * alpha);
          imgData.data[off + 2] = Math.round(imgData.data[off + 2]! * (1 - alpha) + tintB * alpha);
        }
      }
    }

    tCtx.putImageData(imgData, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(temp, 0, 0, cw, ch);

    // Draw aligned target puzzle silhouette outline on top
    if (verification.alignedTargetPolygons.length > 0) {
      ctx.save();
      ctx.strokeStyle = verification.isValid ? '#22c55e' : '#f59e0b';
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.setLineDash([7, 5]);

      for (const ring of verification.alignedTargetPolygons) {
        if (ring.length < 3) continue;
        ctx.beginPath();
        ring.forEach((pt, idx) => {
          const px = pt.x * scale;
          const py = pt.y * scale;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.stroke();
      }
      ctx.restore();
    }
  }, [sourceImage, verification, quad, editingPerspective, showMaskTint]);

  const handleLoadImageFile = (file: File) => {
    setCameraError(null);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const { rgba, previewDataUrl: dataUrl } = extractRgbaFromSource(
          img,
          img.naturalWidth,
          img.naturalHeight,
        );
        setSourceImage(rgba);
        setPreviewDataUrl(dataUrl);
        setQuad(FULL_FRAME_QUAD);
        setEditingPerspective(false);
        setSensitivity(0);
        setStage('review');
      } catch {
        setCameraError(t.photoVerify.errorReadImage);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setCameraError(t.photoVerify.errorUnsupportedFile);
    };
    img.src = url;
  };

  const handleStartLiveCamera = async () => {
    setCameraError(null);
    if (!supportsLiveCamera) {
      setCameraError(t.photoVerify.errorNoLiveCamera);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setStage('camera');
      // Attach stream once video element mounts
      window.requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError(t.photoVerify.errorCameraPermission);
    }
  };

  const handleCaptureFromVideo = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

    const { rgba, previewDataUrl: dataUrl } = extractRgbaFromSource(
      video,
      video.videoWidth,
      video.videoHeight,
    );
    stopCamera();
    setSourceImage(rgba);
    setPreviewDataUrl(dataUrl);
    setQuad(FULL_FRAME_QUAD);
    setEditingPerspective(false);
    setSensitivity(0);
    setStage('review');
  };

  const updateQuadCornerFromPointer = (clientX: number, clientY: number, cornerIdx: number) => {
    const svg = perspectiveSvgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const nx = Math.max(0.01, Math.min(0.99, (clientX - rect.left) / rect.width));
    const ny = Math.max(0.01, Math.min(0.99, (clientY - rect.top) / rect.height));

    setQuad((prev) => {
      const next: [Vec2, Vec2, Vec2, Vec2] = [...prev];
      next[cornerIdx] = { x: nx, y: ny };
      return next;
    });
  };

  if (!isOpen) return null;

  const matchPercent = verification ? Math.round(verification.iou * 100) : 0;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="photo-verify-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="photo-modal">
        <div className="theme-modal-header">
          <div>
            <h2 id="photo-verify-title">
              {scan ? t.scan.title : format(t.photoVerify.modalTitle, {
                code: puzzle.code,
                name: localizedPuzzle.name,
              })}
            </h2>
            <p className="theme-modal-subtitle">{scan ? t.scan.subtitle : t.photoVerify.modalSubtitle}</p>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            aria-label={t.photoVerify.closeAria}
          >
            {t.photoVerify.close}
          </button>
        </div>

        <div className="photo-modal-body">
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleLoadImageFile(file);
              e.target.value = '';
            }}
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleLoadImageFile(file);
              e.target.value = '';
            }}
          />

          {cameraError && (
            <div className="photo-error-banner" role="alert">
              {cameraError}
            </div>
          )}

          {/* Stage 1: Capture or Upload */}
          {stage === 'idle' && (
            <div
              className="photo-dropzone"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) handleLoadImageFile(file);
              }}
            >
              {!scan && <div className="photo-target-preview" aria-hidden="true">
                <svg
                  viewBox={`${puzzle.bounds.minX - 0.8} ${puzzle.bounds.minY - 0.8} ${puzzle.bounds.width + 1.6} ${puzzle.bounds.height + 1.6}`}
                  width="92"
                  height="92"
                >
                  <path
                    d={puzzle.silhouettePath}
                    fillRule="evenodd"
                    className="puzzle-thumb-shape"
                  />
                </svg>
              </div>}

              <h3>{scan ? t.scan.heading : format(t.photoVerify.dropzoneHeading, { name: localizedPuzzle.name })}</h3>
              <p className="photo-tip">{t.photoVerify.dropzoneTip}</p>

              <div className="photo-capture-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => cameraInputRef.current?.click()}
                >
                  {t.photoVerify.takePhoto}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => galleryInputRef.current?.click()}
                >
                  {t.photoVerify.uploadPhoto}
                </button>
                {supportsLiveCamera && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleStartLiveCamera}
                  >
                    {t.photoVerify.liveViewfinder}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Stage 2: Live Camera Viewfinder */}
          {stage === 'camera' && (
            <div className="camera-stage">
              <div className="camera-viewport">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="camera-video"
                />
                <div className="camera-frame-guide" aria-hidden="true" />
              </div>
              <div className="camera-controls-row">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    stopCamera();
                    setStage('idle');
                  }}
                >
                  {t.photoVerify.cancel}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleCaptureFromVideo}
                >
                  {t.photoVerify.capturePhoto}
                </button>
              </div>
            </div>
          )}

          {stage === 'review' && scan && sourceImage && previewDataUrl && (
            <ScanReview {...scan} image={sourceImage} preview={previewDataUrl} onRetry={resetModalState} />
          )}

          {/* Stage 3: Instant Verification Result & Interactive Overlay */}
          {stage === 'review' && verification && (
            <div className="photo-review-layout">
              <div className={`photo-verdict-banner status-${verification.status}`} role="status">
                <div className="verdict-copy">
                  <strong>
                    {verification.isValid
                      ? format(t.photoVerify.verdictVerified, { percent: matchPercent })
                      : verification.status === 'close'
                        ? format(t.photoVerify.verdictClose, { percent: matchPercent })
                        : verification.status === 'no-shape'
                          ? t.photoVerify.verdictNoShape
                          : format(t.photoVerify.verdictMismatch, { percent: matchPercent })}
                  </strong>
                  <span>
                    {format(t.photoVerify.guidance[verification.guidanceCode], {
                      percent: matchPercent,
                      code: puzzle.code,
                      name: localizedPuzzle.name,
                    })}
                  </span>
                </div>
                {verification.isValid && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      onVerifiedSolve();
                      onClose();
                    }}
                  >
                    {t.photoVerify.saveAsSolved}
                  </button>
                )}
              </div>

              <div className="photo-review-grid">
                <div className="photo-canvas-pane">
                  {editingPerspective && previewDataUrl && sourceImage ? (
                    <div className="perspective-editor-wrap">
                      <img
                        src={previewDataUrl}
                        alt={t.photoVerify.perspectiveImgAlt}
                        className="perspective-bg-img"
                      />
                      <svg
                        ref={perspectiveSvgRef}
                        viewBox="0 0 1 1"
                        preserveAspectRatio="none"
                        className="perspective-svg-overlay"
                        onPointerMove={(e) => {
                          if (draggingCorner !== null) {
                            updateQuadCornerFromPointer(e.clientX, e.clientY, draggingCorner);
                          }
                        }}
                        onPointerUp={() => setDraggingCorner(null)}
                        onPointerCancel={() => setDraggingCorner(null)}
                      >
                        <polygon
                          points={quad.map((p) => `${p.x},${p.y}`).join(' ')}
                          className="perspective-quad-poly"
                        />
                        {quad.map((pt, idx) => (
                          <circle
                            key={idx}
                            cx={pt.x}
                            cy={pt.y}
                            r="0.032"
                            className="perspective-handle"
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              e.currentTarget.setPointerCapture(e.pointerId);
                              setDraggingCorner(idx);
                            }}
                          />
                        ))}
                      </svg>
                    </div>
                  ) : (
                    <div className="overlay-canvas-wrap">
                      <canvas
                        ref={overlayCanvasRef}
                        className="photo-overlay-canvas"
                        aria-label={t.photoVerify.overlayCanvasAria}
                      />
                    </div>
                  )}

                  <div className="overlay-legend">
                    <span>
                      <i className="legend-dot mask" /> {t.photoVerify.legendDetected}
                    </span>
                    <span>
                      <i className={`legend-dot target ${verification.isValid ? 'pass' : ''}`} />{' '}
                      {t.photoVerify.legendTarget}
                    </span>
                  </div>
                </div>

                <div className="photo-adjust-pane">
                  <div className="stl-field-group">
                    <div className="stl-label-row">
                      <label className="stl-label" htmlFor="photo-sensitivity">
                        {t.photoVerify.sensitivityLabel}
                      </label>
                      <span className="stl-value">
                        {sensitivity === 0
                          ? t.photoVerify.sensitivityAuto
                          : sensitivity > 0
                            ? `+${Math.round(sensitivity * 100)}%`
                            : `${Math.round(sensitivity * 100)}%`}
                      </span>
                    </div>
                    <input
                      id="photo-sensitivity"
                      type="range"
                      min={-1}
                      max={1}
                      step={0.05}
                      value={sensitivity}
                      onChange={(e) => setSensitivity(Number(e.target.value))}
                    />
                    <span className="stl-help-text">{t.photoVerify.sensitivityHelp}</span>
                  </div>

                  <div className="photo-toggle-row">
                    <button
                      type="button"
                      className={`btn btn-secondary ${editingPerspective ? 'btn-highlight' : ''}`}
                      onClick={() => setEditingPerspective((v) => !v)}
                    >
                      {editingPerspective
                        ? t.photoVerify.applyStraightening
                        : t.photoVerify.straightenAngle}
                    </button>
                    {!isIdentityQuad(quad) && (
                      <button
                        type="button"
                        className="mini-btn"
                        onClick={() => setQuad(FULL_FRAME_QUAD)}
                      >
                        {t.photoVerify.resetCorners}
                      </button>
                    )}
                  </div>

                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={showMaskTint}
                      onChange={(e) => setShowMaskTint(e.target.checked)}
                    />
                    <span>{t.photoVerify.showMaskTint}</span>
                  </label>

                  <div className="photo-metrics-card">
                    <div className="stl-spec-row">
                      <span>{t.photoVerify.silhouetteMatchLabel}</span>
                      <strong>
                        {format(t.photoVerify.silhouetteMatchValue, { percent: matchPercent })}
                      </strong>
                    </div>
                    <div className="stl-spec-row">
                      <span>{t.photoVerify.detectedAngleLabel}</span>
                      <strong>
                        {Math.round(verification.matchedAngleDeg)}°
                        {verification.matchedMirrored ? t.photoVerify.mirroredSuffix : ''}
                      </strong>
                    </div>
                  </div>

                  <div className="photo-bottom-actions">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => cameraInputRef.current?.click()}
                    >
                      {t.photoVerify.takePhoto}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => galleryInputRef.current?.click()}
                    >
                      {t.photoVerify.uploadShort}
                    </button>
                    {supportsLiveCamera && (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={handleStartLiveCamera}
                      >
                        {t.photoVerify.liveCamera}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
