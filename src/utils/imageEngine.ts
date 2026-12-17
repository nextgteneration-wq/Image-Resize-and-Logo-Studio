import JSZip from 'jszip';
import {
  CompressionConfig,
  DimensionUnit,
  LogoConfig,
  OutputFormat,
  ProcessedImageResult,
  ResizeConfig,
  UploadedImage,
} from '../types';

export const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function getExtension(format: OutputFormat): string {
  if (format === 'image/png') return 'png';
  if (format === 'image/webp') return 'webp';
  return 'jpg';
}

export function stripExtension(name: string): string {
  return name.replace(/\.[^/.]+$/, '');
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
  );
}

/**
 * Convert a user-entered value in px, %, in, cm, or mm into pixels.
 */
export function unitToPixels(
  value: number,
  unit: DimensionUnit,
  dpi: number,
  sourcePixels: number
): number {
  const safeVal = Number.isFinite(value) && value > 0 ? value : 1;
  switch (unit) {
    case 'px':
      return Math.max(1, Math.round(safeVal));
    case 'percent':
      return Math.max(1, Math.round((sourcePixels * safeVal) / 100));
    case 'in':
      return Math.max(1, Math.round(safeVal * dpi));
    case 'cm':
      return Math.max(1, Math.round((safeVal / 2.54) * dpi));
    case 'mm':
      return Math.max(1, Math.round((safeVal / 25.4) * dpi));
  }
}

/**
 * Convert pixels into a target unit rounded neatly for input fields.
 */
export function pixelsToUnit(
  pixels: number,
  unit: DimensionUnit,
  dpi: number,
  sourcePixels: number
): number {
  switch (unit) {
    case 'px':
      return Math.round(pixels);
    case 'percent':
      return Number(((pixels / Math.max(1, sourcePixels)) * 100).toFixed(1));
    case 'in':
      return Number((pixels / dpi).toFixed(2));
    case 'cm':
      return Number(((pixels / dpi) * 2.54).toFixed(2));
    case 'mm':
      return Number(((pixels / dpi) * 25.4).toFixed(1));
  }
}

/**
 * Load a File object into an UploadedImage with HTMLImageElement and dimensions.
 */
export function loadImageFile(file: File): Promise<UploadedImage> {
  return new Promise((resolve, reject) => {
    const previewUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        file,
        name: file.name,
        type: file.type || 'image/jpeg',
        size: file.size,
        width: img.naturalWidth,
        height: img.naturalHeight,
        previewUrl,
        imageElement: img,
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(previewUrl);
      reject(new Error(`Failed to decode image: ${file.name}`));
    };
    img.src = previewUrl;
  });
}

/**
 * Step-down high quality canvas resampling to avoid jagged downscaling.
 */
function drawResampled(
  source: HTMLImageElement | HTMLCanvasElement,
  targetW: number,
  targetH: number
): HTMLCanvasElement {
  const srcW = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const srcH = source instanceof HTMLImageElement ? source.naturalHeight : source.height;

  let curCanvas: HTMLCanvasElement | HTMLImageElement = source;
  let curW = srcW;
  let curH = srcH;

  // Step down by half when shrinking more than 2x for superior sharpness
  while (curW * 0.5 > targetW && curH * 0.5 > targetH) {
    const nextW = Math.max(targetW, Math.round(curW * 0.5));
    const nextH = Math.max(targetH, Math.round(curH * 0.5));
    const stepCanvas = document.createElement('canvas');
    stepCanvas.width = nextW;
    stepCanvas.height = nextH;
    const stepCtx = stepCanvas.getContext('2d');
    if (!stepCtx) break;
    stepCtx.imageSmoothingEnabled = true;
    stepCtx.imageSmoothingQuality = 'high';
    stepCtx.drawImage(curCanvas, 0, 0, nextW, nextH);
    curCanvas = stepCanvas;
    curW = nextW;
    curH = nextH;
  }

  const outCanvas = document.createElement('canvas');
  outCanvas.width = targetW;
  outCanvas.height = targetH;
  const outCtx = outCanvas.getContext('2d');
  if (outCtx) {
    outCtx.imageSmoothingEnabled = true;
    outCtx.imageSmoothingQuality = 'high';
    outCtx.drawImage(curCanvas, 0, 0, targetW, targetH);
  }
  return outCanvas;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: OutputFormat,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Canvas export failed'));
      },
      format,
      format === 'image/png' ? undefined : quality
    );
  });
}

// CRC-32 table for PNG pHYs chunk injection
const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Embed exact DPI metadata into JPEG (JFIF APP0) or PNG (pHYs chunk).
 */
export async function injectDpiMetadata(
  blob: Blob,
  format: OutputFormat,
  dpi: number
): Promise<Blob> {
  const safeDpi = Math.max(1, Math.min(2400, Math.round(dpi)));
  try {
    const buffer = await blob.arrayBuffer();
    const data = new Uint8Array(buffer);

    if (format === 'image/jpeg' && data.length > 20 && data[0] === 0xff && data[1] === 0xd8) {
      // Check if JFIF APP0 is right after SOI (FF D8 FF E0)
      if (
        data[2] === 0xff &&
        data[3] === 0xe0 &&
        data[6] === 0x4a && // 'J'
        data[7] === 0x46 && // 'F'
        data[8] === 0x49 && // 'I'
        data[9] === 0x46 // 'F'
      ) {
        const patched = new Uint8Array(data);
        patched[13] = 1; // units = pixels per inch
        patched[14] = (safeDpi >> 8) & 0xff;
        patched[15] = safeDpi & 0xff;
        patched[16] = (safeDpi >> 8) & 0xff;
        patched[17] = safeDpi & 0xff;
        return new Blob([patched], { type: 'image/jpeg' });
      }
      // Otherwise prepend a valid 18-byte JFIF APP0 header right after FF D8
      const jfif = new Uint8Array([
        0xff,
        0xe0,
        0x00,
        0x10,
        0x4a,
        0x46,
        0x49,
        0x46,
        0x00,
        0x01,
        0x01,
        0x01, // units: DPI
        (safeDpi >> 8) & 0xff,
        safeDpi & 0xff,
        (safeDpi >> 8) & 0xff,
        safeDpi & 0xff,
        0x00,
        0x00,
      ]);
      const combined = new Uint8Array(data.length + jfif.length);
      combined.set(data.subarray(0, 2), 0);
      combined.set(jfif, 2);
      combined.set(data.subarray(2), 2 + jfif.length);
      return new Blob([combined], { type: 'image/jpeg' });
    }

    if (format === 'image/png' && data.length > 33 && data[0] === 0x89 && data[1] === 0x50) {
      const ppm = Math.round(safeDpi / 0.0254); // pixels per meter
      // pHYs chunk: length(4) + 'pHYs'(4) + X(4) + Y(4) + unit(1) + CRC(4) = 21 bytes
      const chunk = new Uint8Array(21);
      const view = new DataView(chunk.buffer);
      view.setUint32(0, 9, false); // data length
      chunk[4] = 0x70; // p
      chunk[5] = 0x48; // H
      chunk[6] = 0x59; // Y
      chunk[7] = 0x73; // s
      view.setUint32(8, ppm, false);
      view.setUint32(12, ppm, false);
      chunk[16] = 1; // meters
      const crc = crc32(chunk.subarray(4, 17));
      view.setUint32(17, crc, false);

      // Insert immediately after PNG signature (8 bytes) + IHDR chunk (25 bytes) = 33 bytes
      const combined = new Uint8Array(data.length + chunk.length);
      combined.set(data.subarray(0, 33), 0);
      combined.set(chunk, 33);
      combined.set(data.subarray(33), 33 + chunk.length);
      return new Blob([combined], { type: 'image/png' });
    }
  } catch {
    // Fallback cleanly to original blob if metadata injection fails
  }
  return blob;
}

/**
 * Resize an uploaded image according to ResizeConfig.
 */
export async function resizeImage(
  source: UploadedImage,
  config: ResizeConfig
): Promise<ProcessedImageResult> {
  let targetW: number;
  let targetH: number;

  if (config.unit === 'percent') {
    targetW = Math.max(1, Math.round((source.width * config.percentage) / 100));
    targetH = Math.max(1, Math.round((source.height * config.percentage) / 100));
  } else {
    targetW = unitToPixels(config.width, config.unit, config.dpi, source.width);
    targetH = unitToPixels(config.height, config.unit, config.dpi, source.height);
  }

  // Guard maximum canvas size to prevent browser memory crash
  const MAX_DIM = 8000;
  if (targetW > MAX_DIM || targetH > MAX_DIM) {
    const scale = Math.min(MAX_DIM / targetW, MAX_DIM / targetH);
    targetW = Math.max(1, Math.round(targetW * scale));
    targetH = Math.max(1, Math.round(targetH * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  // Fill background for JPEG or contain mode
  if (config.format === 'image/jpeg' || config.fitMode === 'contain') {
    if (config.format === 'image/jpeg' || config.backgroundColor !== 'transparent') {
      ctx.fillStyle =
        config.backgroundColor === 'transparent' ? '#ffffff' : config.backgroundColor;
      ctx.fillRect(0, 0, targetW, targetH);
    }
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (config.fitMode === 'stretch') {
    const resampled = drawResampled(source.imageElement, targetW, targetH);
    ctx.drawImage(resampled, 0, 0);
  } else if (config.fitMode === 'contain') {
    const scale = Math.min(targetW / source.width, targetH / source.height);
    const drawW = Math.max(1, Math.round(source.width * scale));
    const drawH = Math.max(1, Math.round(source.height * scale));
    const offsetX = Math.round((targetW - drawW) / 2);
    const offsetY = Math.round((targetH - drawH) / 2);
    const resampled = drawResampled(source.imageElement, drawW, drawH);
    ctx.drawImage(resampled, offsetX, offsetY);
  } else {
    // Cover (fill & crop center)
    const scale = Math.max(targetW / source.width, targetH / source.height);
    const cropW = targetW / scale;
    const cropH = targetH / scale;
    const sx = (source.width - cropW) / 2;
    const sy = (source.height - cropH) / 2;

    const cropCanvas = document.createElement('canvas');
    cropCanvas.width = Math.max(1, Math.round(cropW));
    cropCanvas.height = Math.max(1, Math.round(cropH));
    const cropCtx = cropCanvas.getContext('2d');
    if (cropCtx) {
      cropCtx.drawImage(
        source.imageElement,
        sx,
        sy,
        cropW,
        cropH,
        0,
        0,
        cropCanvas.width,
        cropCanvas.height
      );
      const resampled = drawResampled(cropCanvas, targetW, targetH);
      ctx.drawImage(resampled, 0, 0);
    }
  }

  const rawBlob = await canvasToBlob(canvas, config.format, config.quality);
  const finalBlob = await injectDpiMetadata(rawBlob, config.format, config.dpi);
  const ext = getExtension(config.format);
  const fileName = `${stripExtension(source.name)}_${targetW}x${targetH}_${config.dpi}dpi.${ext}`;

  return {
    id: `${source.id}-${Date.now()}`,
    sourceId: source.id,
    fileName,
    blob: finalBlob,
    url: URL.createObjectURL(finalBlob),
    width: targetW,
    height: targetH,
    size: finalBlob.size,
    format: config.format,
    dpi: config.dpi,
    qualityUsed: Math.round(config.quality * 100),
  };
}

/**
 * Compress an uploaded image to hit an exact target file size in KB or MB
 * while preserving the highest possible visual quality.
 */
export async function compressImageToTarget(
  source: UploadedImage,
  config: CompressionConfig
): Promise<ProcessedImageResult> {
  const targetBytes = Math.max(
    4096,
    Math.round(
      config.sizeUnit === 'MB' ? config.targetSize * 1024 * 1024 : config.targetSize * 1024
    )
  );

  const renderAtScale = (scale: number): HTMLCanvasElement => {
    const w = Math.max(16, Math.round(source.width * scale));
    const h = Math.max(16, Math.round(source.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context unavailable');
    if (config.format === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
    }
    const resampled = drawResampled(source.imageElement, w, h);
    ctx.drawImage(resampled, 0, 0);
    return canvas;
  };

  let bestBlob: Blob | null = null;
  let bestW = source.width;
  let bestH = source.height;
  let bestQuality = 0.92;

  if (config.format === 'image/png') {
    // Lossless PNG: binary search over scale to hit targetBytes
    const fullCanvas = renderAtScale(1);
    const fullBlob = await canvasToBlob(fullCanvas, 'image/png', 1);
    if (fullBlob.size <= targetBytes) {
      bestBlob = fullBlob;
      bestW = fullCanvas.width;
      bestH = fullCanvas.height;
      bestQuality = 1;
    } else {
      let low = 0.08;
      let high = 1.0;
      let smallestBlob = fullBlob;
      let smallestW = fullCanvas.width;
      let smallestH = fullCanvas.height;

      for (let i = 0; i < 8; i++) {
        const mid = (low + high) / 2;
        const c = renderAtScale(mid);
        const b = await canvasToBlob(c, 'image/png', 1);
        if (b.size < smallestBlob.size) {
          smallestBlob = b;
          smallestW = c.width;
          smallestH = c.height;
        }
        if (b.size <= targetBytes) {
          bestBlob = b;
          bestW = c.width;
          bestH = c.height;
          low = mid;
        } else {
          high = mid;
        }
      }
      if (!bestBlob) {
        bestBlob = smallestBlob;
        bestW = smallestW;
        bestH = smallestH;
      }
      bestQuality = 1;
    }
  } else {
    // JPEG or WEBP: try full resolution first via binary search over quality
    const scaleSteps = config.preserveDimensions
      ? [1, 0.9, 0.78, 0.65, 0.52, 0.4, 0.3, 0.22, 0.15]
      : [1, 0.85, 0.72, 0.6, 0.48, 0.36, 0.26, 0.18, 0.12];

    let fallbackBlob: Blob | null = null;
    let fallbackW = source.width;
    let fallbackH = source.height;
    let fallbackQ = 0.1;

    for (const scale of scaleSteps) {
      const canvas = renderAtScale(scale);

      // Quick check: if max quality already fits, return immediately
      const maxBlob = await canvasToBlob(canvas, config.format, 0.96);
      if (maxBlob.size <= targetBytes) {
        bestBlob = maxBlob;
        bestW = canvas.width;
        bestH = canvas.height;
        bestQuality = 0.96;
        break;
      }

      // Check minimum reasonable quality at this resolution before deciding to downscale
      const minQ = scale === 1 && config.preserveDimensions ? 0.14 : 0.35;
      const minBlob = await canvasToBlob(canvas, config.format, minQ);

      if (!fallbackBlob || minBlob.size < fallbackBlob.size) {
        fallbackBlob = minBlob;
        fallbackW = canvas.width;
        fallbackH = canvas.height;
        fallbackQ = minQ;
      }

      if (minBlob.size > targetBytes) {
        // Need gentler downscale so quality doesn't turn blocky
        continue;
      }

      // Binary search for highest quality <= targetBytes at this scale
      let low = minQ;
      let high = 0.96;
      let localBestBlob = minBlob;
      let localBestQ = minQ;

      for (let iter = 0; iter < 8; iter++) {
        const mid = (low + high) / 2;
        const candidate = await canvasToBlob(canvas, config.format, mid);
        if (candidate.size <= targetBytes) {
          localBestBlob = candidate;
          localBestQ = mid;
          low = mid;
        } else {
          high = mid;
        }
      }

      bestBlob = localBestBlob;
      bestW = canvas.width;
      bestH = canvas.height;
      bestQuality = localBestQ;
      break;
    }

    if (!bestBlob && fallbackBlob) {
      bestBlob = fallbackBlob;
      bestW = fallbackW;
      bestH = fallbackH;
      bestQuality = fallbackQ;
    }
  }

  if (!bestBlob) throw new Error('Compression failed');

  const ext = getExtension(config.format);
  const label = `${config.targetSize}${config.sizeUnit.toLowerCase()}`;
  const fileName = `${stripExtension(source.name)}_compressed_${label}.${ext}`;

  return {
    id: `${source.id}-${Date.now()}`,
    sourceId: source.id,
    fileName,
    blob: bestBlob,
    url: URL.createObjectURL(bestBlob),
    width: bestW,
    height: bestH,
    size: bestBlob.size,
    format: config.format,
    dpi: 72,
    qualityUsed: Math.round(bestQuality * 100),
  };
}

/**
 * Remove background from canvas ImageData via smart edge flood-fill or global color key.
 */
function applyBackgroundRemoval(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  mode: 'flood' | 'global',
  targetHex: string,
  tolerance: number,
  feather: number
): void {
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  // Determine reference color(s)
  let refR: number;
  let refG: number;
  let refB: number;

  if (mode === 'global') {
    const rgb = hexToRgb(targetHex);
    refR = rgb.r;
    refG = rgb.g;
    refB = rgb.b;
  } else {
    // Average the four corner pixels as automatic background sample
    const corners = [
      0,
      (width - 1) * 4,
      (height - 1) * width * 4,
      ((height - 1) * width + (width - 1)) * 4,
    ];
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let count = 0;
    for (const idx of corners) {
      if (data[idx + 3] > 20) {
        rSum += data[idx];
        gSum += data[idx + 1];
        bSum += data[idx + 2];
        count++;
      }
    }
    if (count === 0) return; // Already transparent corners
    refR = rSum / count;
    refG = gSum / count;
    refB = bSum / count;
  }

  // Max Euclidean RGB distance is ~441.67
  const maxDist = (tolerance / 100) * 260;
  const featherBand = Math.max(0, (feather / 20) * 60);

  const colorDist = (idx: number): number => {
    const dr = data[idx] - refR;
    const dg = data[idx + 1] - refG;
    const db = data[idx + 2] - refB;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  };

  if (mode === 'global') {
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue;
      const d = colorDist(i);
      if (d <= maxDist) {
        data[i + 3] = 0;
      } else if (featherBand > 0 && d < maxDist + featherBand) {
        const ratio = (d - maxDist) / featherBand;
        data[i + 3] = Math.round(data[i + 3] * ratio);
      }
    }
  } else {
    // BFS flood fill from all border pixels so interior matching colors stay intact
    const total = width * height;
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const tryEnqueue = (x: number, y: number) => {
      const pos = y * width + x;
      if (visited[pos]) return;
      const idx = pos * 4;
      const d = colorDist(idx);
      if (data[idx + 3] === 0 || d <= maxDist + featherBand) {
        visited[pos] = 1;
        queue[tail++] = pos;
      }
    };

    for (let x = 0; x < width; x++) {
      tryEnqueue(x, 0);
      tryEnqueue(x, height - 1);
    }
    for (let y = 1; y < height - 1; y++) {
      tryEnqueue(0, y);
      tryEnqueue(width - 1, y);
    }

    while (head < tail) {
      const pos = queue[head++];
      const idx = pos * 4;
      const d = colorDist(idx);

      if (d <= maxDist) {
        data[idx + 3] = 0;
      } else if (featherBand > 0 && d < maxDist + featherBand) {
        const ratio = (d - maxDist) / featherBand;
        data[idx + 3] = Math.min(data[idx + 3], Math.round(data[idx + 3] * ratio));
        // Don't keep flooding aggressively through soft edge pixels
        continue;
      }

      const x = pos % width;
      const y = (pos - x) / width;

      if (x > 0) tryEnqueue(x - 1, y);
      if (x < width - 1) tryEnqueue(x + 1, y);
      if (y > 0) tryEnqueue(x, y - 1);
      if (y < height - 1) tryEnqueue(x, y + 1);
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

/**
 * Full Logo Studio processing pipeline:
 * 1. Crop -> 2. Background removal -> 3. Rotate & Flip -> 4. Output canvas with padding, bg color, alignment & DPI.
 */
export async function processLogoImage(
  source: UploadedImage,
  config: LogoConfig
): Promise<ProcessedImageResult> {
  // Step 1: Crop source image
  const sx = Math.round((config.crop.x / 100) * source.width);
  const sy = Math.round((config.crop.y / 100) * source.height);
  const sw = Math.max(1, Math.round((config.crop.width / 100) * source.width));
  const sh = Math.max(1, Math.round((config.crop.height / 100) * source.height));

  const cropCanvas = document.createElement('canvas');
  cropCanvas.width = sw;
  cropCanvas.height = sh;
  const cropCtx = cropCanvas.getContext('2d', { willReadFrequently: true });
  if (!cropCtx) throw new Error('Canvas 2D context unavailable');
  cropCtx.drawImage(source.imageElement, sx, sy, sw, sh, 0, 0, sw, sh);

  // Step 2: Optional Background Removal
  if (config.removeBg) {
    applyBackgroundRemoval(
      cropCtx,
      sw,
      sh,
      config.removeBgMode,
      config.removeBgColor,
      config.removeBgTolerance,
      config.removeBgFeather
    );
  }

  // Step 3: Rotate & Flip
  const rad = (config.rotate * Math.PI) / 180;
  const sin = Math.abs(Math.sin(rad));
  const cos = Math.abs(Math.cos(rad));
  const rotW = Math.max(1, Math.round(sw * cos + sh * sin));
  const rotH = Math.max(1, Math.round(sw * sin + sh * cos));

  const transCanvas = document.createElement('canvas');
  transCanvas.width = rotW;
  transCanvas.height = rotH;
  const transCtx = transCanvas.getContext('2d');
  if (!transCtx) throw new Error('Canvas 2D context unavailable');

  transCtx.translate(rotW / 2, rotH / 2);
  transCtx.rotate(rad);
  transCtx.scale(config.flipH ? -1 : 1, config.flipV ? -1 : 1);
  transCtx.drawImage(cropCanvas, -sw / 2, -sh / 2);

  // Step 4: Output Canvas with background, padding, and alignment
  const outW = Math.max(16, Math.min(6000, Math.round(config.outputWidth)));
  const outH = Math.max(16, Math.min(6000, Math.round(config.outputHeight)));
  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) throw new Error('Canvas 2D context unavailable');

  const isJpeg = config.format === 'image/jpeg';
  if (isJpeg || !config.transparentBg) {
    outCtx.fillStyle = config.transparentBg && isJpeg ? '#ffffff' : config.backgroundColor;
    outCtx.fillRect(0, 0, outW, outH);
  }

  const padX = Math.round((outW * config.paddingPercent) / 100);
  const padY = Math.round((outH * config.paddingPercent) / 100);
  const availW = Math.max(8, outW - padX * 2);
  const availH = Math.max(8, outH - padY * 2);

  let drawW: number;
  let drawH: number;
  if (config.maintainAspect) {
    const scale = Math.min(availW / rotW, availH / rotH);
    drawW = Math.max(1, Math.round(rotW * scale));
    drawH = Math.max(1, Math.round(rotH * scale));
  } else {
    drawW = availW;
    drawH = availH;
  }

  // Horizontal alignment
  let drawX = padX + (availW - drawW) / 2;
  if (config.position.endsWith('left')) drawX = padX;
  else if (config.position.endsWith('right')) drawX = outW - padX - drawW;

  // Vertical alignment
  let drawY = padY + (availH - drawH) / 2;
  if (config.position.startsWith('top')) drawY = padY;
  else if (config.position.startsWith('bottom')) drawY = outH - padY - drawH;

  drawX += config.offsetX;
  drawY += config.offsetY;

  const resampled = drawResampled(transCanvas, drawW, drawH);
  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';
  outCtx.drawImage(resampled, Math.round(drawX), Math.round(drawY));

  const rawBlob = await canvasToBlob(outCanvas, config.format, config.quality);
  const finalBlob = await injectDpiMetadata(rawBlob, config.format, config.dpi);
  const ext = getExtension(config.format);
  const fileName = `${stripExtension(source.name)}_logo_${outW}x${outH}.${ext}`;

  return {
    id: `${source.id}-${Date.now()}`,
    sourceId: source.id,
    fileName,
    blob: finalBlob,
    url: URL.createObjectURL(finalBlob),
    width: outW,
    height: outH,
    size: finalBlob.size,
    format: config.format,
    dpi: config.dpi,
    qualityUsed: Math.round(config.quality * 100),
  };
}

/**
 * Simple format conversion (JPG or PNG with optional bg removal).
 */
export async function convertImageFormat(
  source: UploadedImage,
  options: {
    format: 'image/jpeg' | 'image/png';
    quality: number;
    backgroundColor: string;
    removeBg?: boolean;
    removeBgTolerance?: number;
  }
): Promise<ProcessedImageResult> {
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  if (options.format === 'image/jpeg') {
    ctx.fillStyle = options.backgroundColor || '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  ctx.drawImage(source.imageElement, 0, 0);

  if (options.format === 'image/png' && options.removeBg) {
    applyBackgroundRemoval(
      ctx,
      canvas.width,
      canvas.height,
      'flood',
      '#ffffff',
      options.removeBgTolerance ?? 28,
      6
    );
  }

  const blob = await canvasToBlob(canvas, options.format, options.quality);
  const ext = getExtension(options.format);
  const fileName = `${stripExtension(source.name)}.${ext}`;

  return {
    id: `${source.id}-${Date.now()}`,
    sourceId: source.id,
    fileName,
    blob,
    url: URL.createObjectURL(blob),
    width: source.width,
    height: source.height,
    size: blob.size,
    format: options.format,
    dpi: 72,
    qualityUsed: Math.round(options.quality * 100),
  };
}

/**
 * Sample pixel hex color from an UploadedImage at normalized coordinates (0..1, 0..1).
 */
export function samplePixelColor(source: UploadedImage, normX: number, normY: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '#ffffff';
  ctx.drawImage(source.imageElement, 0, 0);
  const x = Math.max(0, Math.min(source.width - 1, Math.floor(normX * source.width)));
  const y = Math.max(0, Math.min(source.height - 1, Math.floor(normY * source.height)));
  const pixel = ctx.getImageData(x, y, 1, 1).data;
  return rgbToHex(pixel[0], pixel[1], pixel[2]);
}

/**
 * Trigger direct browser file download for a Blob.
 */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Bundle multiple processed images into a single ZIP file and download it.
 */
export async function downloadAllAsZip(
  results: ProcessedImageResult[],
  zipName = 'image-studio-export.zip'
): Promise<void> {
  const zip = new JSZip();
  const usedNames = new Map<string, number>();

  for (const item of results) {
    let finalName = item.fileName;
    const count = usedNames.get(finalName) || 0;
    if (count > 0) {
      const dot = finalName.lastIndexOf('.');
      finalName =
        dot > 0
          ? `${finalName.slice(0, dot)}_${count}${finalName.slice(dot)}`
          : `${finalName}_${count}`;
    }
    usedNames.set(item.fileName, count + 1);
    zip.file(finalName, item.blob);
  }

  const content = await zip.generateAsync({ type: 'blob' });
  downloadBlob(content, zipName);
}

/**
 * Generate a crisp client-side sample photo File (no external URLs) so users
 * can test Resizer, Compressor, and PDF tools in one click.
 */
export async function createSamplePhotoFile(): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 1067;
  const ctx = canvas.getContext('2d')!;

  // Crisp architectural sunrise gradient sky
  const sky = ctx.createLinearGradient(0, 0, 0, 740);
  sky.addColorStop(0, '#1e3a8a');
  sky.addColorStop(0.55, '#3b82f6');
  sky.addColorStop(1, '#fdba74');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1600, 1067);

  // Soft warm sun
  ctx.fillStyle = '#fff7ed';
  ctx.beginPath();
  ctx.arc(1180, 320, 96, 0, Math.PI * 2);
  ctx.fill();

  // Layered geometric mountain silhouettes
  ctx.fillStyle = '#1e40af';
  ctx.beginPath();
  ctx.moveTo(0, 740);
  ctx.lineTo(320, 420);
  ctx.lineTo(660, 620);
  ctx.lineTo(1040, 380);
  ctx.lineTo(1420, 640);
  ctx.lineTo(1600, 500);
  ctx.lineTo(1600, 1067);
  ctx.lineTo(0, 1067);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(0, 820);
  ctx.lineTo(420, 580);
  ctx.lineTo(840, 760);
  ctx.lineTo(1260, 560);
  ctx.lineTo(1600, 740);
  ctx.lineTo(1600, 1067);
  ctx.lineTo(0, 1067);
  ctx.closePath();
  ctx.fill();

  // Water reflection stripes
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 820, 1600, 247);
  ctx.fillStyle = 'rgba(251, 146, 60, 0.35)';
  for (let i = 0; i < 8; i++) {
    ctx.fillRect(1020 + i * 16, 850 + i * 24, 320 - i * 32, 8);
  }

  // Subtle fine detail texture so JPEG compression has realistic entropy
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < 180; i++) {
    const x = (i * 197) % 1600;
    const y = (i * 131) % 720;
    ctx.fillRect(x, y, 6, 2);
  }

  const blob = await canvasToBlob(canvas, 'image/jpeg', 0.96);
  return new File([blob], 'sample-landscape-photo.jpg', { type: 'image/jpeg' });
}

/**
 * Generate a crisp sample geometric brand logo on a white background so users
 * can immediately test Background Removal, Crop, Rotate, Padding, and PNG Export.
 */
export async function createSampleLogoFile(): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 900;
  const ctx = canvas.getContext('2d')!;

  // Solid white background (ideal to showcase 1-click background removal)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 900, 900);

  // Blue geometric hexagon emblem
  ctx.save();
  ctx.translate(450, 370);
  ctx.fillStyle = '#1d4ed8';
  ctx.beginPath();
  const radius = 210;
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 2;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  // Inner orange aperture accent
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.moveTo(0, -110);
  ctx.lineTo(105, 70);
  ctx.lineTo(-105, 70);
  ctx.closePath();
  ctx.fill();

  // Crisp inner white diamond cutout
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 12, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Brand typography below mark
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 72px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('APEX STUDIO', 450, 690);

  ctx.fillStyle = '#2563eb';
  ctx.font = '600 28px system-ui, -apple-system, sans-serif';
  ctx.fillText('CREATIVE DESIGN MARK', 450, 745);

  const blob = await canvasToBlob(canvas, 'image/png', 1);
  return new File([blob], 'sample-brand-logo.png', { type: 'image/png' });
}
