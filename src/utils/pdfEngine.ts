import { jsPDF } from 'jspdf';
import { PdfConfig, UploadedImage } from '../types';

export interface PdfExportSource {
  name: string;
  imageElement: HTMLImageElement;
  width: number;
  height: number;
}

/**
 * Convert an HTMLImageElement into a clean JPEG or PNG data URL for jsPDF.
 */
function imageToPdfDataUrl(
  img: HTMLImageElement,
  width: number,
  height: number,
  quality: number
): { dataUrl: string; format: 'JPEG' | 'PNG' } {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  // Fill white so transparent PNGs print cleanly on white PDF paper
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);

  if (quality >= 0.99) {
    return { dataUrl: canvas.toDataURL('image/png'), format: 'PNG' };
  }
  return { dataUrl: canvas.toDataURL('image/jpeg', quality), format: 'JPEG' };
}

function getMarginMm(margin: PdfConfig['margin']): number {
  if (margin === 'none') return 0;
  if (margin === 'small') return 10;
  return 20;
}

function getPageDimensionsMm(
  config: PdfConfig,
  imgWidth: number,
  imgHeight: number
): { pageW: number; pageH: number } {
  if (config.pagePreset === 'fit') {
    // Convert pixels to mm at 150 DPI for crisp print scaling
    const wMm = Math.max(25, (imgWidth / 150) * 25.4);
    const hMm = Math.max(25, (imgHeight / 150) * 25.4);
    return { pageW: wMm, pageH: hMm };
  }

  let baseW = 210;
  let baseH = 297;
  if (config.pagePreset === 'letter') {
    baseW = 215.9;
    baseH = 279.4;
  } else if (config.pagePreset === 'custom') {
    const mult = config.customUnit === 'in' ? 25.4 : 1;
    baseW = Math.max(20, (config.customWidth || 210) * mult);
    baseH = Math.max(20, (config.customHeight || 297) * mult);
  }

  if (config.orientation === 'landscape') {
    return { pageW: Math.max(baseW, baseH), pageH: Math.min(baseW, baseH) };
  }
  return { pageW: Math.min(baseW, baseH), pageH: Math.max(baseW, baseH) };
}

/**
 * Load an image from a processed Blob so edited outputs can also be exported directly to PDF.
 */
export function blobToPdfSource(blob: Blob, name: string): Promise<PdfExportSource> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      resolve({
        name,
        imageElement: img,
        width: img.naturalWidth,
        height: img.naturalHeight,
      });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load processed image for PDF'));
    };
    img.src = url;
  });
}

/**
 * Export one or multiple images to a crisp client-side PDF document and trigger download.
 */
export async function exportImagesToPdf(
  sources: Array<UploadedImage | PdfExportSource>,
  config: PdfConfig
): Promise<{ sizeBytes: number; pageCount: number }> {
  if (sources.length === 0) {
    throw new Error('No images provided for PDF export');
  }

  const firstDims = getPageDimensionsMm(config, sources[0].width, sources[0].height);
  const firstOrientation = firstDims.pageW > firstDims.pageH ? 'landscape' : 'portrait';

  const doc = new jsPDF({
    orientation: firstOrientation,
    unit: 'mm',
    format: [firstDims.pageW, firstDims.pageH],
    compress: true,
  });

  const margin = config.pagePreset === 'fit' ? 0 : getMarginMm(config.margin);

  sources.forEach((src, index) => {
    const { pageW, pageH } = getPageDimensionsMm(config, src.width, src.height);
    const orient = pageW > pageH ? 'landscape' : 'portrait';

    if (index > 0) {
      doc.addPage([pageW, pageH], orient);
    }

    const availW = Math.max(10, pageW - margin * 2);
    const availH = Math.max(10, pageH - margin * 2);
    const imgAspect = src.width / Math.max(1, src.height);
    const boxAspect = availW / availH;

    let drawW: number;
    let drawH: number;

    if (config.fitMode === 'cover' && config.pagePreset !== 'fit') {
      if (imgAspect > boxAspect) {
        drawH = availH;
        drawW = availH * imgAspect;
      } else {
        drawW = availW;
        drawH = availW / imgAspect;
      }
    } else {
      if (imgAspect > boxAspect) {
        drawW = availW;
        drawH = availW / imgAspect;
      } else {
        drawH = availH;
        drawW = availH * imgAspect;
      }
    }

    const x = margin + (availW - drawW) / 2;
    const y = margin + (availH - drawH) / 2;

    const { dataUrl, format } = imageToPdfDataUrl(
      src.imageElement,
      src.width,
      src.height,
      config.quality
    );

    doc.addImage(dataUrl, format, x, y, drawW, drawH, undefined, 'FAST');
  });

  const cleanName = (config.fileName || 'image-studio-document').replace(/\.pdf$/i, '') + '.pdf';
  const pdfBlob = doc.output('blob');
  doc.save(cleanName);

  return {
    sizeBytes: pdfBlob.size,
    pageCount: sources.length,
  };
}
