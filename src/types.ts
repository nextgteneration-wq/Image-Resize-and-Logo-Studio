export type Language = 'en' | 'hi';

export type RouteId =
  | 'home'
  | 'image-resizer'
  | 'logo-resizer'
  | 'image-compressor'
  | 'image-to-jpg'
  | 'image-to-png'
  | 'image-to-pdf'
  | 'contact'
  | 'privacy-policy'
  | 'about';

export type DimensionUnit = 'px' | 'percent' | 'in' | 'cm' | 'mm';
export type OutputFormat = 'image/jpeg' | 'image/png' | 'image/webp';
export type FitMode = 'stretch' | 'contain' | 'cover';
export type SizeUnit = 'KB' | 'MB';

export interface UploadedImage {
  id: string;
  file: File;
  name: string;
  type: string;
  size: number;
  width: number;
  height: number;
  previewUrl: string;
  imageElement: HTMLImageElement;
}

export interface ProcessedImageResult {
  id: string;
  sourceId: string;
  fileName: string;
  blob: Blob;
  url: string;
  width: number;
  height: number;
  size: number;
  format: OutputFormat;
  dpi: number;
  qualityUsed?: number;
}

export interface ResizeConfig {
  unit: DimensionUnit;
  width: number;
  height: number;
  percentage: number;
  maintainAspect: boolean;
  dpi: number;
  fitMode: FitMode;
  backgroundColor: string;
  format: OutputFormat;
  quality: number; // 0.1 to 1.0
}

export interface CompressionConfig {
  targetSize: number;
  sizeUnit: SizeUnit;
  format: 'image/jpeg' | 'image/webp' | 'image/png';
  preserveDimensions: boolean;
}

export type LogoPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'middle-left'
  | 'center'
  | 'middle-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

export interface CropRect {
  x: number; // 0..100 percentage of source
  y: number; // 0..100 percentage of source
  width: number; // 1..100 percentage of source
  height: number; // 1..100 percentage of source
}

export interface LogoConfig {
  outputWidth: number;
  outputHeight: number;
  maintainAspect: boolean;
  rotate: number; // degrees
  flipH: boolean;
  flipV: boolean;
  crop: CropRect;
  removeBg: boolean;
  removeBgMode: 'flood' | 'global';
  removeBgColor: string; // hex color for global or sampled
  removeBgTolerance: number; // 0..100
  removeBgFeather: number; // 0..20
  transparentBg: boolean;
  backgroundColor: string;
  paddingPercent: number; // 0..40
  position: LogoPosition;
  offsetX: number; // -50..50 px
  offsetY: number; // -50..50 px
  format: 'image/png' | 'image/jpeg';
  quality: number;
  dpi: number;
}

export type PdfPagePreset = 'a4' | 'letter' | 'fit' | 'custom';
export type PdfOrientation = 'portrait' | 'landscape';
export type PdfMargin = 'none' | 'small' | 'standard';

export interface PdfConfig {
  pagePreset: PdfPagePreset;
  customWidth: number;
  customHeight: number;
  customUnit: 'mm' | 'in';
  orientation: PdfOrientation;
  margin: PdfMargin;
  fitMode: 'contain' | 'cover';
  quality: number; // 0.7..1.0
  fileName: string;
}
