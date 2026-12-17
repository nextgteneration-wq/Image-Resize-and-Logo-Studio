import React, { useEffect, useState } from 'react';
import {
  Download,
  FileDown,
  FolderArchive,
  Lock,
  RefreshCw,
  SlidersHorizontal,
  Unlock,
} from 'lucide-react';
import {
  DimensionUnit,
  FitMode,
  Language,
  OutputFormat,
  PdfConfig,
  ProcessedImageResult,
  ResizeConfig,
  UploadedImage,
} from '../types';
import { getTranslations } from '../i18n/translations';
import {
  downloadAllAsZip,
  downloadBlob,
  pixelsToUnit,
  resizeImage,
  stripExtension,
  unitToPixels,
} from '../utils/imageEngine';
import { blobToPdfSource, exportImagesToPdf } from '../utils/pdfEngine';
import { UploadZone } from '../components/UploadZone';
import { SideBySidePreview } from '../components/SideBySidePreview';
import { PdfExportModal } from '../components/PdfExportModal';

export interface ResizerPresetDef {
  id: string;
  labelKey?: keyof ReturnType<typeof getTranslations>['resizer']['presets'];
  fixedLabel?: string;
  unit: DimensionUnit;
  width: number;
  height: number;
  dpi: number;
  fitMode: FitMode;
}

export const SQUARE_PRESETS: ResizerPresetDef[] = [
  { id: 'sq-192', fixedLabel: '192 × 192', unit: 'px', width: 192, height: 192, dpi: 72, fitMode: 'contain' },
  { id: 'sq-512', fixedLabel: '512 × 512', unit: 'px', width: 512, height: 512, dpi: 72, fitMode: 'contain' },
  { id: 'sq-1024', fixedLabel: '1024 × 1024', unit: 'px', width: 1024, height: 1024, dpi: 150, fitMode: 'contain' },
  { id: 'sq-1080', fixedLabel: '1080 × 1080', unit: 'px', width: 1080, height: 1080, dpi: 72, fitMode: 'cover' },
];

export const PURPOSE_PRESETS: ResizerPresetDef[] = [
  { id: 'passport-in', labelKey: 'passportIn', unit: 'mm', width: 35, height: 45, dpi: 300, fitMode: 'cover' },
  { id: 'passport-us', labelKey: 'passportUs', unit: 'in', width: 2, height: 2, dpi: 300, fitMode: 'cover' },
  { id: 'profile', labelKey: 'profile', unit: 'px', width: 400, height: 400, dpi: 72, fitMode: 'cover' },
  { id: 'logo', labelKey: 'logo', unit: 'px', width: 512, height: 512, dpi: 150, fitMode: 'contain' },
  { id: 'youtube', labelKey: 'youtube', unit: 'px', width: 1280, height: 720, dpi: 72, fitMode: 'cover' },
  { id: 'ig-post', labelKey: 'instagramPost', unit: 'px', width: 1080, height: 1080, dpi: 72, fitMode: 'cover' },
  { id: 'ig-story', labelKey: 'instagramStory', unit: 'px', width: 1080, height: 1920, dpi: 72, fitMode: 'cover' },
  { id: 'wa-dp', labelKey: 'whatsappDp', unit: 'px', width: 500, height: 500, dpi: 72, fitMode: 'cover' },
  { id: 'wa-status', labelKey: 'whatsappStatus', unit: 'px', width: 1080, height: 1920, dpi: 72, fitMode: 'cover' },
];

interface ImageResizerPageProps {
  lang: Language;
  images: UploadedImage[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAddImages: (imgs: UploadedImage[]) => void;
  onRemoveImage: (id: string) => void;
  onClearAll: () => void;
  initialPreset?: ResizerPresetDef | null;
  onConsumeInitialPreset?: () => void;
}

export const ImageResizerPage: React.FC<ImageResizerPageProps> = ({
  lang,
  images,
  selectedId,
  onSelect,
  onAddImages,
  onRemoveImage,
  onClearAll,
  initialPreset,
  onConsumeInitialPreset,
}) => {
  const t = getTranslations(lang);
  const activeImage = images.find((i) => i.id === selectedId) || images[0] || null;

  const [config, setConfig] = useState<ResizeConfig>({
    unit: 'px',
    width: 1080,
    height: 1080,
    percentage: 100,
    maintainAspect: true,
    dpi: 72,
    fitMode: 'stretch',
    backgroundColor: '#ffffff',
    format: 'image/jpeg',
    quality: 0.92,
  });

  const [activePresetId, setActivePresetId] = useState<string | null>(null);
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
    margin: 'small',
    fitMode: 'contain',
    quality: 0.95,
    fileName: 'resized-images',
  });

  // Apply initial preset if navigated from Home quick presets
  useEffect(() => {
    if (initialPreset) {
      setConfig((prev) => ({
        ...prev,
        unit: initialPreset.unit,
        width: initialPreset.width,
        height: initialPreset.height,
        dpi: initialPreset.dpi,
        fitMode: initialPreset.fitMode,
        maintainAspect: false,
      }));
      setActivePresetId(initialPreset.id);
      onConsumeInitialPreset?.();
    }
  }, [initialPreset, onConsumeInitialPreset]);

  // Sync dimensions to newly selected image when no explicit preset is locked
  useEffect(() => {
    if (!activeImage) {
      setProcessed(null);
      return;
    }
    if (!activePresetId) {
      setConfig((prev) => ({
        ...prev,
        width: pixelsToUnit(activeImage.width, prev.unit, prev.dpi, activeImage.width),
        height: pixelsToUnit(activeImage.height, prev.unit, prev.dpi, activeImage.height),
        percentage: 100,
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeImage?.id]);

  // Auto-generate preview whenever image or config changes (debounced 150ms)
  useEffect(() => {
    if (!activeImage) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsProcessing(true);
      try {
        const result = await resizeImage(activeImage, config);
        if (!cancelled) {
          setProcessed((prev) => {
            if (prev?.url) URL.revokeObjectURL(prev.url);
            return result;
          });
        } else {
          URL.revokeObjectURL(result.url);
        }
      } catch {
        // Keep previous state cleanly
      } finally {
        if (!cancelled) setIsProcessing(false);
      }
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeImage, config]);

  const handleUnitChange = (newUnit: DimensionUnit) => {
    setActivePresetId(null);
    if (!activeImage) {
      setConfig((prev) => ({ ...prev, unit: newUnit }));
      return;
    }
    const currentPxW =
      config.unit === 'percent'
        ? Math.round((activeImage.width * config.percentage) / 100)
        : unitToPixels(config.width, config.unit, config.dpi, activeImage.width);
    const currentPxH =
      config.unit === 'percent'
        ? Math.round((activeImage.height * config.percentage) / 100)
        : unitToPixels(config.height, config.unit, config.dpi, activeImage.height);

    setConfig((prev) => ({
      ...prev,
      unit: newUnit,
      width: pixelsToUnit(currentPxW, newUnit, prev.dpi, activeImage.width),
      height: pixelsToUnit(currentPxH, newUnit, prev.dpi, activeImage.height),
      percentage: Math.round((currentPxW / Math.max(1, activeImage.width)) * 100),
    }));
  };

  const handleWidthChange = (raw: string) => {
    const val = Number(raw);
    if (!Number.isFinite(val) || val < 0) return;
    setActivePresetId(null);

    if (config.maintainAspect && activeImage && activeImage.width > 0) {
      const ratio = activeImage.height / activeImage.width;
      const pxW = unitToPixels(val || 1, config.unit, config.dpi, activeImage.width);
      const pxH = Math.max(1, Math.round(pxW * ratio));
      const nextH = pixelsToUnit(pxH, config.unit, config.dpi, activeImage.height);
      setConfig((prev) => ({ ...prev, width: val, height: nextH }));
    } else {
      setConfig((prev) => ({ ...prev, width: val }));
    }
  };

  const handleHeightChange = (raw: string) => {
    const val = Number(raw);
    if (!Number.isFinite(val) || val < 0) return;
    setActivePresetId(null);

    if (config.maintainAspect && activeImage && activeImage.height > 0) {
      const ratio = activeImage.width / activeImage.height;
      const pxH = unitToPixels(val || 1, config.unit, config.dpi, activeImage.height);
      const pxW = Math.max(1, Math.round(pxH * ratio));
      const nextW = pixelsToUnit(pxW, config.unit, config.dpi, activeImage.width);
      setConfig((prev) => ({ ...prev, height: val, width: nextW }));
    } else {
      setConfig((prev) => ({ ...prev, height: val }));
    }
  };

  const applyPreset = (preset: ResizerPresetDef) => {
    setActivePresetId(preset.id);
    setConfig((prev) => ({
      ...prev,
      unit: preset.unit,
      width: preset.width,
      height: preset.height,
      dpi: preset.dpi,
      fitMode: preset.fitMode,
      maintainAspect: false,
    }));
  };

  const handleApplyNow = async () => {
    if (!activeImage) return;
    setIsProcessing(true);
    try {
      const result = await resizeImage(activeImage, config);
      setProcessed((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url);
        return result;
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleBatchZip = async () => {
    if (images.length === 0) return;
    setBatchBusy(true);
    try {
      const results = await Promise.all(images.map((img) => resizeImage(img, config)));
      await downloadAllAsZip(results, 'resized-images.zip');
      results.forEach((r) => URL.revokeObjectURL(r.url));
    } finally {
      setBatchBusy(false);
    }
  };

  const handleExportPdf = async () => {
    if (images.length === 0) return;
    setPdfExporting(true);
    try {
      const results = await Promise.all(images.map((img) => resizeImage(img, config)));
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

  const computedPxW = activeImage
    ? config.unit === 'percent'
      ? Math.max(1, Math.round((activeImage.width * config.percentage) / 100))
      : unitToPixels(config.width, config.unit, config.dpi, activeImage.width)
    : unitToPixels(config.width, config.unit, config.dpi, 1080);

  const computedPxH = activeImage
    ? config.unit === 'percent'
      ? Math.max(1, Math.round((activeImage.height * config.percentage) / 100))
      : unitToPixels(config.height, config.unit, config.dpi, activeImage.height)
    : unitToPixels(config.height, config.unit, config.dpi, 1080);

  const units: DimensionUnit[] = ['px', 'percent', 'in', 'cm', 'mm'];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 tracking-tight">
          {t.resizer.title}
        </h1>
        <p className="mt-1.5 text-sm sm:text-base text-slate-600 max-w-2xl">
          {t.resizer.subtitle}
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
        sampleMode="photo"
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Control Panel */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-6">
          {/* Unit Switcher */}
          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-2">
              {t.resizer.unitLabel}
            </label>
            <div className="grid grid-cols-5 gap-1 p-1 bg-slate-100 rounded-lg">
              {units.map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => handleUnitChange(u)}
                  className={`min-h-[38px] text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    config.unit === u
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {u === 'percent' ? '%' : u.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {/* Dimensions Input */}
          {config.unit === 'percent' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-slate-800">
                  {t.resizer.percentage}
                </label>
                <span className="font-mono-nums text-sm font-bold text-blue-700">
                  {config.percentage}%
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={300}
                step={1}
                value={config.percentage}
                onChange={(e) => {
                  setActivePresetId(null);
                  setConfig((prev) => ({ ...prev, percentage: Number(e.target.value) }));
                }}
                className="w-full h-2"
              />
              <div className="flex flex-wrap gap-2">
                {[25, 50, 75, 100, 150, 200].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => {
                      setActivePresetId(null);
                      setConfig((prev) => ({ ...prev, percentage: pct }));
                    }}
                    className={`px-3 py-1.5 text-xs font-mono-nums font-semibold rounded-md border ${
                      config.percentage === pct
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.resizer.width} ({config.unit.toUpperCase()})
                  </label>
                  <input
                    type="number"
                    min={0.1}
                    step={config.unit === 'px' ? 1 : 0.1}
                    value={config.width}
                    onChange={(e) => handleWidthChange(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-lg border border-slate-300 text-sm font-mono-nums text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.resizer.height} ({config.unit.toUpperCase()})
                  </label>
                  <input
                    type="number"
                    min={0.1}
                    step={config.unit === 'px' ? 1 : 0.1}
                    value={config.height}
                    onChange={(e) => handleHeightChange(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-lg border border-slate-300 text-sm font-mono-nums text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    setConfig((prev) => ({ ...prev, maintainAspect: !prev.maintainAspect }))
                  }
                  className={`inline-flex items-center gap-2 min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                    config.maintainAspect
                      ? 'border-blue-600 bg-blue-50 text-blue-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {config.maintainAspect ? (
                    <Lock className="w-3.5 h-3.5" />
                  ) : (
                    <Unlock className="w-3.5 h-3.5" />
                  )}
                  <span>{t.resizer.aspectLock}</span>
                </button>

                <span className="text-xs font-mono-nums text-slate-500">
                  {computedPxW} × {computedPxH} px
                </span>
              </div>
            </div>
          )}

          {/* DPI Selection */}
          <div className="pt-4 border-t border-slate-100">
            <label className="block text-sm font-semibold text-slate-900 mb-2">
              {t.resizer.dpiLabel}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[72, 150, 300].map((dpi) => (
                <button
                  key={dpi}
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, dpi }))}
                  className={`min-h-[40px] px-3 py-2 text-xs font-mono-nums font-semibold rounded-lg border transition-colors ${
                    config.dpi === dpi
                      ? 'border-blue-600 bg-blue-50 text-blue-800'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {dpi} DPI
                </button>
              ))}
            </div>
          </div>

          {/* Quick Square Presets */}
          <div className="pt-4 border-t border-slate-100">
            <label className="block text-sm font-semibold text-slate-900 mb-2">
              {t.resizer.squarePresets}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {SQUARE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className={`min-h-[38px] px-2 py-1.5 text-xs font-mono-nums font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                    activePresetId === preset.id
                      ? 'border-blue-600 bg-blue-50 text-blue-800'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {preset.fixedLabel}
                </button>
              ))}
            </div>
          </div>

          {/* Document & Social Presets */}
          <div className="pt-4 border-t border-slate-100">
            <label className="block text-sm font-semibold text-slate-900 mb-2">
              {t.resizer.purposePresets}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PURPOSE_PRESETS.map((preset) => {
                const label = preset.labelKey
                  ? t.resizer.presets[preset.labelKey]
                  : preset.fixedLabel;
                const dimNote =
                  preset.unit === 'px'
                    ? `${preset.width}×${preset.height} px`
                    : `${preset.width}×${preset.height} ${preset.unit}`;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className={`min-h-[42px] px-3 py-2 text-left rounded-lg border transition-colors flex items-center justify-between gap-2 ${
                      activePresetId === preset.id
                        ? 'border-blue-600 bg-blue-50 text-blue-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-xs font-medium truncate">{label}</span>
                    <span className="text-[11px] font-mono-nums text-slate-500 shrink-0">
                      {dimNote}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Fit Mode, Format & Quality */}
          <div className="pt-4 border-t border-slate-100 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {t.resizer.fitModeLabel}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['stretch', 'contain', 'cover'] as FitMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setConfig((prev) => ({ ...prev, fitMode: mode }))}
                    className={`min-h-[38px] px-2 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                      config.fitMode === mode
                        ? 'border-blue-600 bg-blue-50 text-blue-800 font-semibold'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {t.resizer.fitModes[mode]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.resizer.outputFormat}
                </label>
                <select
                  value={config.format}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, format: e.target.value as OutputFormat }))
                  }
                  className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white text-sm font-medium focus:outline-none focus:border-blue-600"
                >
                  <option value="image/jpeg">JPG / JPEG</option>
                  <option value="image/png">PNG (Lossless)</option>
                  <option value="image/webp">WEBP</option>
                </select>
              </div>

              {config.format !== 'image/png' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700">
                      {t.resizer.quality}
                    </label>
                    <span className="text-xs font-mono-nums font-semibold text-blue-700">
                      {Math.round(config.quality * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={100}
                    value={Math.round(config.quality * 100)}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, quality: Number(e.target.value) / 100 }))
                    }
                    className="w-full h-2 mt-2"
                  />
                </div>
              )}
            </div>

            {(config.fitMode === 'contain' || config.format === 'image/jpeg') && (
              <div className="flex items-center justify-between gap-3">
                <label className="text-xs font-semibold text-slate-700">
                  {t.resizer.padColor}
                </label>
                <div className="flex items-center gap-2">
                  {['#ffffff', '#0f172a', '#eff6ff'].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Fill ${hex}`}
                      onClick={() => setConfig((prev) => ({ ...prev, backgroundColor: hex }))}
                      className={`w-7 h-7 rounded-md border ${
                        config.backgroundColor === hex
                          ? 'ring-2 ring-blue-600 border-blue-600'
                          : 'border-slate-300'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <input
                    type="color"
                    value={
                      config.backgroundColor === 'transparent'
                        ? '#ffffff'
                        : config.backgroundColor
                    }
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, backgroundColor: e.target.value }))
                    }
                    className="w-8 h-8 rounded cursor-pointer border border-slate-300"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Primary Action Buttons */}
          <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={!activeImage || isProcessing}
              onClick={() => void handleApplyNow()}
              className="flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>{t.actions.resize}</span>
            </button>

            <button
              type="button"
              disabled={!activeImage}
              onClick={() => {
                setActivePresetId(null);
                if (activeImage) {
                  setConfig({
                    unit: 'px',
                    width: activeImage.width,
                    height: activeImage.height,
                    percentage: 100,
                    maintainAspect: true,
                    dpi: 72,
                    fitMode: 'stretch',
                    backgroundColor: '#ffffff',
                    format: 'image/jpeg',
                    quality: 0.92,
                  });
                }
              }}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{t.actions.reset}</span>
            </button>
          </div>
        </section>

        {/* Right Preview & Download Column */}
        <section className="lg:col-span-7 space-y-4">
          <SideBySidePreview
            original={activeImage}
            processed={processed}
            isProcessing={isProcessing}
            lang={lang}
          />

          {/* Download Action Bar */}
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
                  {t.actions.download}{' '}
                  {processed ? processed.format.replace('image/', '').toUpperCase() : ''}
                </span>
              </button>

              <button
                type="button"
                disabled={!activeImage}
                onClick={() => {
                  setPdfConfig((prev) => ({
                    ...prev,
                    fileName: activeImage ? stripExtension(activeImage.name) : 'resized-images',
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
