import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileDown,
  FolderArchive,
  Gauge,
  Info,
} from 'lucide-react';
import {
  CompressionConfig,
  Language,
  PdfConfig,
  ProcessedImageResult,
  SizeUnit,
  UploadedImage,
} from '../types';
import { getTranslations } from '../i18n/translations';
import {
  compressImageToTarget,
  downloadAllAsZip,
  downloadBlob,
  formatBytes,
  stripExtension,
} from '../utils/imageEngine';
import { blobToPdfSource, exportImagesToPdf } from '../utils/pdfEngine';
import { UploadZone } from '../components/UploadZone';
import { SideBySidePreview } from '../components/SideBySidePreview';
import { PdfExportModal } from '../components/PdfExportModal';

interface ImageCompressorPageProps {
  lang: Language;
  images: UploadedImage[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAddImages: (imgs: UploadedImage[]) => void;
  onRemoveImage: (id: string) => void;
  onClearAll: () => void;
  initialTargetKb?: number | null;
  onConsumeInitialTarget?: () => void;
}

const KB_PRESETS = [20, 50, 100, 200, 500];

export const ImageCompressorPage: React.FC<ImageCompressorPageProps> = ({
  lang,
  images,
  selectedId,
  onSelect,
  onAddImages,
  onRemoveImage,
  onClearAll,
  initialTargetKb,
  onConsumeInitialTarget,
}) => {
  const t = getTranslations(lang);
  const activeImage = images.find((i) => i.id === selectedId) || images[0] || null;

  const [config, setConfig] = useState<CompressionConfig>({
    targetSize: 100,
    sizeUnit: 'KB',
    format: 'image/jpeg',
    preserveDimensions: true,
  });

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
    quality: 0.9,
    fileName: 'compressed-images',
  });

  useEffect(() => {
    if (initialTargetKb) {
      setConfig((prev) => ({
        ...prev,
        targetSize: initialTargetKb,
        sizeUnit: 'KB',
      }));
      onConsumeInitialTarget?.();
    }
  }, [initialTargetKb, onConsumeInitialTarget]);

  useEffect(() => {
    if (!activeImage) {
      setProcessed(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsProcessing(true);
      try {
        const result = await compressImageToTarget(activeImage, config);
        if (!cancelled) {
          setProcessed((prev) => {
            if (prev?.url) URL.revokeObjectURL(prev.url);
            return result;
          });
        } else {
          URL.revokeObjectURL(result.url);
        }
      } catch {
        // Ignore transient decode issue
      } finally {
        if (!cancelled) setIsProcessing(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeImage, config]);

  const handleCompressNow = async () => {
    if (!activeImage) return;
    setIsProcessing(true);
    try {
      const result = await compressImageToTarget(activeImage, config);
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
      const results = await Promise.all(
        images.map((img) => compressImageToTarget(img, config))
      );
      await downloadAllAsZip(results, `compressed_${config.targetSize}${config.sizeUnit}.zip`);
      results.forEach((r) => URL.revokeObjectURL(r.url));
    } finally {
      setBatchBusy(false);
    }
  };

  const handleExportPdf = async () => {
    if (images.length === 0) return;
    setPdfExporting(true);
    try {
      const results = await Promise.all(
        images.map((img) => compressImageToTarget(img, config))
      );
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

  const targetBytes =
    config.sizeUnit === 'MB' ? config.targetSize * 1024 * 1024 : config.targetSize * 1024;
  const hitTarget = processed ? processed.size <= targetBytes : false;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 tracking-tight">
          {t.compressor.title}
        </h1>
        <p className="mt-1.5 text-sm sm:text-base text-slate-600 max-w-2xl">
          {t.compressor.subtitle}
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
        {/* Controls */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-6">
          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-2">
              {t.compressor.quickPresets}
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {KB_PRESETS.map((kb) => {
                const selected = config.sizeUnit === 'KB' && config.targetSize === kb;
                return (
                  <button
                    key={kb}
                    type="button"
                    onClick={() =>
                      setConfig((prev) => ({ ...prev, targetSize: kb, sizeUnit: 'KB' }))
                    }
                    className={`min-h-[42px] px-2 py-2 text-xs font-mono-nums font-semibold rounded-lg border transition-colors ${
                      selected
                        ? 'border-blue-600 bg-blue-50 text-blue-800'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {kb} KB
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <label className="block text-sm font-semibold text-slate-900 mb-2">
              {t.compressor.customSize}
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                min={config.sizeUnit === 'MB' ? 0.1 : 10}
                max={config.sizeUnit === 'MB' ? 25 : 5000}
                step={config.sizeUnit === 'MB' ? 0.1 : 5}
                value={config.targetSize}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val) && val > 0) {
                    setConfig((prev) => ({ ...prev, targetSize: val }));
                  }
                }}
                className="flex-1 min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-base font-mono-nums font-semibold text-slate-900 focus:outline-none focus:border-blue-600"
              />
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
                {(['KB', 'MB'] as SizeUnit[]).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() =>
                      setConfig((prev) => ({
                        ...prev,
                        sizeUnit: u,
                        targetSize: u === 'MB' ? 1 : 100,
                      }))
                    }
                    className={`min-w-[52px] min-h-[36px] text-xs font-mono-nums font-bold rounded-md transition-colors ${
                      config.sizeUnit === u
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-900 mb-2">
                {t.compressor.outputFormat}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'image/jpeg', label: 'JPG' },
                    { id: 'image/webp', label: 'WEBP' },
                    { id: 'image/png', label: 'PNG' },
                  ] as const
                ).map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => setConfig((prev) => ({ ...prev, format: fmt.id }))}
                    className={`min-h-[40px] text-xs font-semibold rounded-lg border transition-colors ${
                      config.format === fmt.id
                        ? 'border-blue-600 bg-blue-50 text-blue-800'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={config.preserveDimensions}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, preserveDimensions: e.target.checked }))
                }
                className="mt-1 w-4 h-4 rounded accent-blue-700"
              />
              <span className="text-sm text-slate-700 leading-snug">
                <span className="font-medium text-slate-900 block">
                  {t.compressor.preserveDim}
                </span>
                <span className="text-xs text-slate-500">{t.compressor.preserveDimHint}</span>
              </span>
            </label>
          </div>

          {/* Size Summary Comparison */}
          {activeImage && processed && (
            <div className="pt-4 border-t border-slate-100 grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-slate-500">{t.compressor.originalSize}</p>
                <p className="font-mono-nums text-lg font-bold text-slate-900 mt-0.5">
                  {formatBytes(activeImage.size)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">{t.compressor.compressedSize}</p>
                <p className="font-mono-nums text-lg font-bold text-blue-700 mt-0.5">
                  {formatBytes(processed.size)}
                </p>
              </div>
              <div className="col-span-2 flex items-center gap-2 text-xs font-medium">
                {hitTarget ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="text-emerald-700">
                      {t.compressor.targetHit} (≤ {config.targetSize} {config.sizeUnit})
                    </span>
                  </>
                ) : (
                  <>
                    <Info className="w-4 h-4 text-amber-600 shrink-0" />
                    <span className="text-amber-800">{t.compressor.targetBestEffort}</span>
                  </>
                )}
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-slate-100">
            <button
              type="button"
              disabled={!activeImage || isProcessing}
              onClick={() => void handleCompressNow()}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors disabled:opacity-50"
            >
              <Gauge className="w-4 h-4" />
              <span>{isProcessing ? t.actions.processing : t.actions.compress}</span>
            </button>
          </div>
        </section>

        {/* Preview & Download */}
        <section className="lg:col-span-7 space-y-4">
          <SideBySidePreview
            original={activeImage}
            processed={processed}
            isProcessing={isProcessing}
            lang={lang}
            extraMeta={
              processed?.qualityUsed ? (
                <span className="text-slate-600">
                  {t.compressor.qualityUsed}: {processed.qualityUsed}%
                </span>
              ) : null
            }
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
                  {t.actions.download}{' '}
                  {processed ? `(${formatBytes(processed.size)})` : ''}
                </span>
              </button>

              <button
                type="button"
                disabled={!activeImage}
                onClick={() => {
                  setPdfConfig((prev) => ({
                    ...prev,
                    fileName: activeImage
                      ? `${stripExtension(activeImage.name)}_compressed`
                      : 'compressed-images',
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
