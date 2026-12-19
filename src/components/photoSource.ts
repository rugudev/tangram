import type { RgbaImage } from '../core';

const SOURCE_MAX_DIM = 720;

export function extractRgbaFromSource(
  source: CanvasImageSource,
  naturalWidth: number,
  naturalHeight: number,
  previewSize = SOURCE_MAX_DIM,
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

  if (Math.max(w, h) > previewSize) {
    const ratio = previewSize / Math.max(w, h);
    canvas.width = Math.max(1, Math.round(w * ratio));
    canvas.height = Math.max(1, Math.round(h * ratio));
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  }

  return {
    rgba: { width: w, height: h, data: imgData.data },
    previewDataUrl: canvas.toDataURL('image/jpeg', 0.85),
  };
}

export async function readScanFile(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return extractRgbaFromSource(image, image.naturalWidth, image.naturalHeight, 280);
  } finally {
    URL.revokeObjectURL(url);
  }
}
