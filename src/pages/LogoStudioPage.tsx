import React, { useEffect, useState } from 'react';
import {
  Crop,
  Download,
  Eraser,
  FileDown,
  FlipHorizontal2,
  FlipVertical2,
  FolderArchive,
  Lock,
  Pipette,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Unlock,
} from 'lucide-react';
import {
  CropRect,
  Language,
  LogoConfig,
  LogoPosition,
  PdfConfig,
  ProcessedImageResult,
  UploadedImage,
} from '../types';
import { getTranslations } from '../i18n/translations';
import {
  downloadAllAsZip,
  downloadBlob,
  processLogoImage,
  samplePixelColor,
  stripExtension,
} from '../utils/imageEngine';
import { blobToPdfSource, exportImagesToPdf } from '../utils/pdfEngine';
import { UploadZone } from '../components/UploadZone';
import { SideBySidePreview } from '../components/SideBySidePreview';
import { PdfExportModal } from '../components/PdfExportModal';

interface LogoStudioPageProps {
  lang: Language;
  images: UploadedImage[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAddImages: (imgs: UploadedImage[]) => void;
  onRemoveImage: (id: string) => void;
  onClearAll: () => void;
}

const LOGO_PRESETS = [
  { label: '64×64', w: 64, h: 64 },
  { label: '192×192', w: 192, h: 192 },
  { label: '512×512', w: 512, h: 512 },
  { label: '1024×1024', w: 1024, h: 1024 },
  { label: '1200×630', w: 1200, h: 630 },
];

const POSITIONS: LogoPosition[] = [
  'top-left',
  'top-center',
  'top-right',
  'middle-left',
  'center',
  'middle-right',
  'bottom-left',
  'bottom-center',
  'bottom-right',
];

const BG_SWATCHES = ['#ffffff', '#0f172a', '#1d4ed8', '#ea580c', '#f8fafc', '#fef3c7'];

const DEFAULT_CROP: CropRect = { x: 0, y: 0, width: 100, height: 100 };

const DEFAULT_CONFIG: LogoConfig = {
  outputWidth: 512,
  outputHeight: 512,
  maintainAspect: true,
  rotate: 0,
  flipH: false,
  flipV: false,
  crop: DEFAULT_CROP,
  removeBg: false,
  removeBgMode: 'flood',
  removeBgColor: '#ffffff',
  removeBgTolerance: 28,
  removeBgFeather: 6,
  transparentBg: true,
  backgroundColor: '#ffffff',
  paddingPercent: 8,
  position: 'center',
  offsetX: 0,
  offsetY: 0,
  format: 'image/png',
  quality: 0.94,
  dpi: 150,
};

export const LogoStudioPage: React.FC<LogoStudioPageProps> = ({
  lang,
  images,
  selectedId,
  onSelect,
  onAddImages,
  onRemoveImage,
  onClearAll,
}) => {
  const t = getTranslations(lang);
  const activeImage = images.find((i) => i.id === selectedId) || images[0] || null;

  const [config, setConfig] = useState<LogoConfig>(DEFAULT_CONFIG);
  const [showCropControls, setShowCropControls] = useState(false);
  const [processed, setProcessed] = useState<ProcessedImageResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [batchBusy, setBatchBusy] = useState(false);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [pdfExporting, setPdfExporting] = useState(false);
  const [pdfConfig, setPdfConfig] = useState<PdfConfig>({
    pagePreset: 'a4',
    customWidth: 210,
    customHeight: 297,
    customUnit: 'mm',
    orientation: 'portrait',
    margin: 'standard',
    fitMode: 'contain',
    quality: 0.99,
    fileName: 'logo-export',
  });

  // Live preview render on change
  useEffect(() => {
    if (!activeImage) {
      setProcessed(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsProcessing(true);
      try {
        const result = await processLogoImage(activeImage, config);
        if (!cancelled) {
          setProcessed((prev) => {
            if (prev?.url) URL.revokeObjectURL(prev.url);
            return result;
          });
        } else {
          URL.revokeObjectURL(result.url);
        }
      } catch {
        // Keep last good preview
      } finally {
        if (!cancelled) setIsProcessing(false);
      }
    }, 120);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeImage, config]);

  const applyCropPreset = (preset: 'full' | 'square' | 'wide' | 'card') => {
    if (!activeImage) return;
    if (preset === 'full') {
      setConfig((prev) => ({ ...prev, crop: DEFAULT_CROP }));
      return;
    }
    const targetAspect = preset === 'square' ? 1 : preset === 'wide' ? 16 / 9 : 4 / 3;
    const srcAspect = activeImage.width / Math.max(1, activeImage.height);

    let w = 100;
    let h = 100;
    if (srcAspect > targetAspect) {
      w = Math.round((targetAspect / srcAspect) * 100);
    } else {
      h = Math.round((srcAspect / targetAspect) * 100);
    }
    const x = Math.round((100 - w) / 2);
    const y = Math.round((100 - h) / 2);
    setConfig((prev) => ({ ...prev, crop: { x, y, width: w, height: h } }));
  };

  const handleSampleColor = (normX: number, normY: number) => {
    if (!activeImage || !config.removeBg || config.removeBgMode !== 'global') return;
    const hex = samplePixelColor(activeImage, normX, normY);
    setConfig((prev) => ({ ...prev, removeBgColor: hex }));
  };

  const handleBatchZip = async () => {
    if (images.length === 0) return;
    setBatchBusy(true);
    try {
      const results = await Promise.all(images.map((img) => processLogoImage(img, config)));
      await downloadAllAsZip(results, 'logo-studio-export.zip');
      results.forEach((r) => URL.revokeObjectURL(r.url));
    } finally {
      setBatchBusy(false);
    }
  };

  const handleExportPdf = async () => {
    if (images.length === 0) return;
    setPdfExporting(true);
    try {
      const results = await Promise.all(images.map((img) => processLogoImage(img, config)));
      const sources = await Promise.all(
        results.map((res) => blobToPdfSource(res.blob, res.fileName))
      );
      await exportImagesToPdf(sources, pdfConfig);
      results.forEach((r) => URL.revokeObjectURL(r.url));
      setPdfModalOpen(false);
    } finally {
      setPdfExporting(false);
    }
  };

  const cropActive =
    showCropControls ||
    config.crop.x > 0 ||
    config.crop.y > 0 ||
    config.crop.width < 100 ||
    config.crop.height < 100;

  const cropOverlay =
    activeImage && cropActive ? (
      <div className="pointer-events-none absolute inset-0">
        <div
          className="absolute border-2 border-blue-600 shadow-[0_0_0_9999px_rgba(15,23,42,0.42)]"
          style={{
            left: `${config.crop.x}%`,
            top: `${config.crop.y}%`,
            width: `${config.crop.width}%`,
            height: `${config.crop.height}%`,
          }}
        >
          <div className="absolute -top-1 -left-1 w-2.5 h-2.5 bg-white border-2 border-blue-600 rounded-xs" />
          <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-white border-2 border-blue-600 rounded-xs" />
          <div className="absolute -bottom-1 -left-1 w-2.5 h-2.5 bg-white border-2 border-blue-600 rounded-xs" />
          <div className="absolute -bottom-1 -right-1 w-2.5 h-2.5 bg-white border-2 border-blue-600 rounded-xs" />
        </div>
      </div>
    ) : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 tracking-tight">
          {t.logo.title}
        </h1>
        <p className="mt-1.5 text-sm sm:text-base text-slate-600 max-w-2xl">
          {t.logo.subtitle}
        </p>
      </div>

      <UploadZone
        images={images}
        selectedId={activeImage?.id || null}
        onSelect={onSelect}
        onAddImages={onAddImages}
        onRemoveImage={onRemoveImage}
        onClearAll={onClearAll}
        lang={lang}
        sampleMode="logo"
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Controls */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-6">
          {/* 1. Dimensions & Presets */}
          <div className="space-y-3">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              {t.logo.dimensionsTitle}
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {t.resizer.width} (PX)
                </label>
                <input
                  type="number"
                  min={16}
                  max={6000}
                  value={config.outputWidth}
                  onChange={(e) => {
                    const val = Math.max(16, Number(e.target.value) || 512);
                    setConfig((prev) => ({ ...prev, outputWidth: val }));
                  }}
                  className="w-full min-h-[42px] px-3 rounded-lg border border-slate-300 text-sm font-mono-nums focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {t.resizer.height} (PX)
                </label>
                <input
                  type="number"
                  min={16}
                  max={6000}
                  value={config.outputHeight}
                  onChange={(e) => {
                    const val = Math.max(16, Number(e.target.value) || 512);
                    setConfig((prev) => ({ ...prev, outputHeight: val }));
                  }}
                  className="w-full min-h-[42px] px-3 rounded-lg border border-slate-300 text-sm font-mono-nums focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {LOGO_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    setConfig((prev) => ({
                      ...prev,
                      outputWidth: preset.w,
                      outputHeight: preset.h,
                    }))
                  }
                  className={`min-h-[34px] px-2.5 py-1 text-xs font-mono-nums font-semibold rounded-md border transition-colors ${
                    config.outputWidth === preset.w && config.outputHeight === preset.h
                      ? 'border-blue-600 bg-blue-50 text-blue-800'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() =>
                setConfig((prev) => ({ ...prev, maintainAspect: !prev.maintainAspect }))
              }
              className={`inline-flex items-center gap-2 min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                config.maintainAspect
                  ? 'border-blue-600 bg-blue-50 text-blue-800'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              {config.maintainAspect ? (
                <Lock className="w-3.5 h-3.5" />
              ) : (
                <Unlock className="w-3.5 h-3.5" />
              )}
              <span>{t.resizer.aspectLock}</span>
            </button>
          </div>

          {/* 2. Background Removal */}
          <div className="pt-5 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                {t.logo.bgRemovalTitle}
              </h2>
              <button
                type="button"
                onClick={() =>
                  setConfig((prev) => ({
                    ...prev,
                    removeBg: !prev.removeBg,
                    format: !prev.removeBg ? 'image/png' : prev.format,
                    transparentBg: !prev.removeBg ? true : prev.transparentBg,
                  }))
                }
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                  config.removeBg
                    ? 'border-blue-600 bg-blue-700 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>{t.logo.enableRemoveBg}</span>
              </button>
            </div>

            {config.removeBg && (
              <div className="space-y-3.5 pt-1">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setConfig((prev) => ({ ...prev, removeBgMode: 'flood' }))}
                    className={`min-h-[38px] px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                      config.removeBgMode === 'flood'
                        ? 'border-blue-600 bg-blue-50 text-blue-800'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {t.logo.modeFlood}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfig((prev) => ({ ...prev, removeBgMode: 'global' }))}
                    className={`min-h-[38px] px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                      config.removeBgMode === 'global'
                        ? 'border-blue-600 bg-blue-50 text-blue-800'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {t.logo.modeGlobal}
                  </button>
                </div>

                {config.removeBgMode === 'global' && (
                  <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-blue-50/60 border border-blue-100">
                    <div className="flex items-center gap-2 text-xs text-blue-900">
                      <Pipette className="w-4 h-4 shrink-0 text-blue-700" />
                      <span>{t.logo.pickColorHint}</span>
                    </div>
                    <input
                      type="color"
                      value={config.removeBgColor}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, removeBgColor: e.target.value }))
                      }
                      className="w-9 h-9 rounded-md border border-slate-300 cursor-pointer shrink-0"
                    />
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-slate-700">
                      {t.logo.tolerance}
                    </label>
                    <span className="text-xs font-mono-nums font-semibold text-blue-700">
                      {config.removeBgTolerance}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={85}
                    value={config.removeBgTolerance}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        removeBgTolerance: Number(e.target.value),
                      }))
                    }
                    className="w-full h-2"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-slate-700">
                      {t.logo.feather}
                    </label>
                    <span className="text-xs font-mono-nums font-semibold text-blue-700">
                      {config.removeBgFeather}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    value={config.removeBgFeather}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        removeBgFeather: Number(e.target.value),
                      }))
                    }
                    className="w-full h-2"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 3. Crop, Rotate & Flip */}
          <div className="pt-5 border-t border-slate-100 space-y-3">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              {t.logo.transformTitle}
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() =>
                  setConfig((prev) => ({ ...prev, rotate: (prev.rotate - 90 + 360) % 360 }))
                }
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 text-xs font-medium rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>-90°</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setConfig((prev) => ({ ...prev, rotate: (prev.rotate + 90) % 360 }))
                }
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 text-xs font-medium rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>+90°</span>
              </button>
              <button
                type="button"
                onClick={() => setConfig((prev) => ({ ...prev, flipH: !prev.flipH }))}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 text-xs font-medium rounded-lg border transition-colors ${
                  config.flipH
                    ? 'border-blue-600 bg-blue-50 text-blue-800 font-semibold'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" />
                <span>H</span>
              </button>
              <button
                type="button"
                onClick={() => setConfig((prev) => ({ ...prev, flipV: !prev.flipV }))}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 text-xs font-medium rounded-lg border transition-colors ${
                  config.flipV
                    ? 'border-blue-600 bg-blue-50 text-blue-800 font-semibold'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <FlipVertical2 className="w-3.5 h-3.5" />
                <span>V</span>
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-600">Angle</label>
                <span className="text-xs font-mono-nums font-semibold text-blue-700">
                  {config.rotate}°
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                value={config.rotate}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, rotate: Number(e.target.value) }))
                }
                className="w-full h-2"
              />
            </div>

            {/* Crop Editor Toggle & Controls */}
            <div className="pt-1 space-y-3">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setShowCropControls((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                    showCropControls
                      ? 'border-blue-600 bg-blue-50 text-blue-800'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Crop className="w-3.5 h-3.5" />
                  <span>{t.logo.cropToggle}</span>
                </button>

                {cropActive && (
                  <button
                    type="button"
                    onClick={() => {
                      setConfig((prev) => ({ ...prev, crop: DEFAULT_CROP }));
                      setShowCropControls(false);
                    }}
                    className="text-xs font-medium text-slate-600 hover:text-blue-700"
                  >
                    {t.logo.cropReset}
                  </button>
                )}
              </div>

              {showCropControls && (
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['full', 'square', 'wide', 'card'] as const).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => applyCropPreset(preset)}
                        className="min-h-[34px] px-2 text-xs font-semibold rounded-md border border-slate-200 bg-white hover:border-blue-500 text-slate-700"
                      >
                        {t.logo.cropPresets[preset]}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <div className="flex justify-between mb-0.5 text-slate-600">
                        <span>Left (X)</span>
                        <span className="font-mono-nums">{config.crop.x}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={85}
                        value={config.crop.x}
                        onChange={(e) => {
                          const x = Number(e.target.value);
                          setConfig((prev) => ({
                            ...prev,
                            crop: {
                              ...prev.crop,
                              x,
                              width: Math.min(prev.crop.width, 100 - x),
                            },
                          }));
                        }}
                        className="w-full h-1.5"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between mb-0.5 text-slate-600">
                        <span>Top (Y)</span>
                        <span className="font-mono-nums">{config.crop.y}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={85}
                        value={config.crop.y}
                        onChange={(e) => {
                          const y = Number(e.target.value);
                          setConfig((prev) => ({
                            ...prev,
                            crop: {
                              ...prev.crop,
                              y,
                              height: Math.min(prev.crop.height, 100 - y),
                            },
                          }));
                        }}
                        className="w-full h-1.5"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between mb-0.5 text-slate-600">
                        <span>Width</span>
                        <span className="font-mono-nums">{config.crop.width}%</span>
                      </div>
                      <input
                        type="range"
                        min={15}
                        max={100 - config.crop.x}
                        value={config.crop.width}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            crop: { ...prev.crop, width: Number(e.target.value) },
                          }))
                        }
                        className="w-full h-1.5"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between mb-0.5 text-slate-600">
                        <span>Height</span>
                        <span className="font-mono-nums">{config.crop.height}%</span>
                      </div>
                      <input
                        type="range"
                        min={15}
                        max={100 - config.crop.y}
                        value={config.crop.height}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            crop: { ...prev.crop, height: Number(e.target.value) },
                          }))
                        }
                        className="w-full h-1.5"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 4. Background, Padding & Alignment */}
          <div className="pt-5 border-t border-slate-100 space-y-4">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              {t.logo.canvasTitle}
            </h2>

            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={config.transparentBg}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setConfig((prev) => ({
                    ...prev,
                    transparentBg: checked,
                    format: checked ? 'image/png' : prev.format,
                  }));
                }}
                className="w-4 h-4 rounded accent-blue-700"
              />
              <span className="text-sm font-medium text-slate-800">{t.logo.transparentBg}</span>
            </label>

            {!config.transparentBg && (
              <div className="flex flex-wrap items-center gap-2">
                {BG_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Background ${hex}`}
                    onClick={() => setConfig((prev) => ({ ...prev, backgroundColor: hex }))}
                    className={`w-8 h-8 rounded-lg border ${
                      config.backgroundColor === hex
                        ? 'ring-2 ring-blue-600 border-blue-600'
                        : 'border-slate-300'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
                <input
                  type="color"
                  value={config.backgroundColor}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, backgroundColor: e.target.value }))
                  }
                  className="w-9 h-9 rounded-lg border border-slate-300 cursor-pointer"
                />
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-700">{t.logo.padding}</label>
                <span className="text-xs font-mono-nums font-semibold text-blue-700">
                  {config.paddingPercent}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={40}
                value={config.paddingPercent}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, paddingPercent: Number(e.target.value) }))
                }
                className="w-full h-2"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-2">
                  {t.logo.position}
                </label>
                <div className="grid grid-cols-3 gap-1.5 w-32">
                  {POSITIONS.map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      aria-label={pos}
                      onClick={() =>
                        setConfig((prev) => ({ ...prev, position: pos, offsetX: 0, offsetY: 0 }))
                      }
                      className={`h-9 rounded-md border flex items-center justify-center transition-colors ${
                        config.position === pos
                          ? 'border-blue-600 bg-blue-700 text-white'
                          : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-xs ${
                          config.position === pos ? 'bg-white' : 'bg-slate-400'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <label className="block text-xs font-medium text-slate-700">
                  {t.logo.fineOffset}
                </label>
                <div>
                  <div className="flex justify-between text-[11px] text-slate-500 font-mono-nums">
                    <span>X</span>
                    <span>{config.offsetX} px</span>
                  </div>
                  <input
                    type="range"
                    min={-120}
                    max={120}
                    value={config.offsetX}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, offsetX: Number(e.target.value) }))
                    }
                    className="w-full h-1.5"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-slate-500 font-mono-nums">
                    <span>Y</span>
                    <span>{config.offsetY} px</span>
                  </div>
                  <input
                    type="range"
                    min={-120}
                    max={120}
                    value={config.offsetY}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, offsetY: Number(e.target.value) }))
                    }
                    className="w-full h-1.5"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 5. Export Format & Reset */}
          <div className="pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfig((prev) => ({ ...prev, format: 'image/png' }))}
                className={`min-h-[38px] px-3.5 text-xs font-semibold rounded-lg border ${
                  config.format === 'image/png'
                    ? 'border-blue-600 bg-blue-50 text-blue-800'
                    : 'border-slate-200 text-slate-700'
                }`}
              >
                PNG
              </button>
              <button
                type="button"
                onClick={() =>
                  setConfig((prev) => ({
                    ...prev,
                    format: 'image/jpeg',
                    transparentBg: false,
                  }))
                }
                className={`min-h-[38px] px-3.5 text-xs font-semibold rounded-lg border ${
                  config.format === 'image/jpeg'
                    ? 'border-blue-600 bg-blue-50 text-blue-800'
                    : 'border-slate-200 text-slate-700'
                }`}
              >
                JPG
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setConfig(DEFAULT_CONFIG);
                setShowCropControls(false);
              }}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t.actions.reset}</span>
            </button>
          </div>
        </section>

        {/* Right Preview & Download */}
        <section className="lg:col-span-7 space-y-4">
          <SideBySidePreview
            original={activeImage}
            processed={processed}
            isProcessing={isProcessing}
            lang={lang}
            onOriginalClick={handleSampleColor}
            pickColorActive={config.removeBg && config.removeBgMode === 'global'}
            originalOverlay={cropOverlay}
          />

          <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={!processed}
                onClick={() => processed && downloadBlob(processed.blob, processed.fileName)}
                className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>
                  {t.actions.download} {config.format === 'image/png' ? 'PNG' : 'JPG'}
                </span>
              </button>

              <button
                type="button"
                disabled={!activeImage}
                onClick={() => {
                  setPdfConfig((prev) => ({
                    ...prev,
                    fileName: activeImage ? `${stripExtension(activeImage.name)}_logo` : 'logo',
                  }));
                  setPdfModalOpen(true);
                }}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                <FileDown className="w-4 h-4" />
                <span>{t.actions.downloadPdf}</span>
              </button>
            </div>

            {images.length > 1 && (
              <button
                type="button"
                disabled={batchBusy}
                onClick={() => void handleBatchZip()}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                <FolderArchive className="w-4 h-4" />
                <span>
                  {batchBusy ? t.actions.processing : `${t.actions.downloadAllZip} (${images.length})`}
                </span>
              </button>
            )}
          </div>
        </section>
      </div>

      <PdfExportModal
        open={pdfModalOpen}
        onClose={() => setPdfModalOpen(false)}
        config={pdfConfig}
        onChangeConfig={setPdfConfig}
        onConfirmExport={() => void handleExportPdf()}
        exporting={pdfExporting}
        lang={lang}
        pageCount={images.length}
      />
    </div>
  );
};
