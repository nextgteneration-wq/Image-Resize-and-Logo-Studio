import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileDown,
  FolderArchive,
  RefreshCw,
} from 'lucide-react';
import {
  Language,
  PdfConfig,
  ProcessedImageResult,
  RouteId,
  UploadedImage,
} from '../types';
import { getTranslations } from '../i18n/translations';
import {
  convertImageFormat,
  downloadAllAsZip,
  downloadBlob,
  formatBytes,
} from '../utils/imageEngine';
import { exportImagesToPdf } from '../utils/pdfEngine';
import { UploadZone } from '../components/UploadZone';
import { SideBySidePreview } from '../components/SideBySidePreview';
import { PdfSettingsFields } from '../components/PdfExportModal';

interface ConverterPageProps {
  mode: 'jpg' | 'png' | 'pdf';
  lang: Language;
  images: UploadedImage[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAddImages: (imgs: UploadedImage[]) => void;
  onRemoveImage: (id: string) => void;
  onClearAll: () => void;
  onMoveImage: (index: number, direction: -1 | 1) => void;
  onNavigate: (route: RouteId) => void;
}

export const ConverterPage: React.FC<ConverterPageProps> = ({
  mode,
  lang,
  images,
  selectedId,
  onSelect,
  onAddImages,
  onRemoveImage,
  onClearAll,
  onMoveImage,
  onNavigate,
}) => {
  const t = getTranslations(lang);
  const activeImage = images.find((i) => i.id === selectedId) || images[0] || null;

  // JPG options
  const [jpgQuality, setJpgQuality] = useState(92);
  const [jpgBg, setJpgBg] = useState('#ffffff');

  // PNG options
  const [pngRemoveBg, setPngRemoveBg] = useState(false);
  const [pngTolerance, setPngTolerance] = useState(28);

  // PDF options
  const [pdfConfig, setPdfConfig] = useState<PdfConfig>({
    pagePreset: 'a4',
    customWidth: 210,
    customHeight: 297,
    customUnit: 'mm',
    orientation: 'portrait',
    margin: 'small',
    fitMode: 'contain',
    quality: 0.95,
    fileName: 'image-studio-document',
  });
  const [pdfStatus, setPdfStatus] = useState<{ sizeBytes: number; pageCount: number } | null>(
    null
  );
  const [pdfExporting, setPdfExporting] = useState(false);

  // Image conversion result
  const [processed, setProcessed] = useState<ProcessedImageResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [batchBusy, setBatchBusy] = useState(false);

  useEffect(() => {
    setPdfStatus(null);
  }, [images.length, pdfConfig]);

  useEffect(() => {
    if (mode === 'pdf' || !activeImage) {
      setProcessed(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsProcessing(true);
      try {
        const result = await convertImageFormat(activeImage, {
          format: mode === 'jpg' ? 'image/jpeg' : 'image/png',
          quality: jpgQuality / 100,
          backgroundColor: jpgBg,
          removeBg: mode === 'png' && pngRemoveBg,
          removeBgTolerance: pngTolerance,
        });
        if (!cancelled) {
          setProcessed((prev) => {
            if (prev?.url) URL.revokeObjectURL(prev.url);
            return result;
          });
        } else {
          URL.revokeObjectURL(result.url);
        }
      } catch {
        // Ignore transient error
      } finally {
        if (!cancelled) setIsProcessing(false);
      }
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeImage, mode, jpgQuality, jpgBg, pngRemoveBg, pngTolerance]);

  const handleBatchConvertZip = async () => {
    if (images.length === 0 || mode === 'pdf') return;
    setBatchBusy(true);
    try {
      const results = await Promise.all(
        images.map((img) =>
          convertImageFormat(img, {
            format: mode === 'jpg' ? 'image/jpeg' : 'image/png',
            quality: jpgQuality / 100,
            backgroundColor: jpgBg,
            removeBg: mode === 'png' && pngRemoveBg,
            removeBgTolerance: pngTolerance,
          })
        )
      );
      await downloadAllAsZip(results, `converted-${mode}-files.zip`);
      results.forEach((r) => URL.revokeObjectURL(r.url));
    } finally {
      setBatchBusy(false);
    }
  };

  const handleExportPdf = async () => {
    if (images.length === 0) return;
    setPdfExporting(true);
    try {
      const summary = await exportImagesToPdf(images, pdfConfig);
      setPdfStatus(summary);
    } finally {
      setPdfExporting(false);
    }
  };

  const title =
    mode === 'jpg'
      ? t.converter.jpgTitle
      : mode === 'png'
        ? t.converter.pngTitle
        : t.converter.pdfTitle;
  const subtitle =
    mode === 'jpg'
      ? t.converter.jpgSubtitle
      : mode === 'png'
        ? t.converter.pngSubtitle
        : t.converter.pdfSubtitle;

  // Compute paper preview ratio for PDF visual preview
  const getPaperAspect = () => {
    if (pdfConfig.pagePreset === 'fit' && activeImage) {
      return activeImage.width / Math.max(1, activeImage.height);
    }
    let w = 210;
    let h = 297;
    if (pdfConfig.pagePreset === 'letter') {
      w = 215.9;
      h = 279.4;
    } else if (pdfConfig.pagePreset === 'custom') {
      w = Math.max(10, pdfConfig.customWidth);
      h = Math.max(10, pdfConfig.customHeight);
    }
    const landscape = pdfConfig.orientation === 'landscape';
    return landscape ? Math.max(w, h) / Math.min(w, h) : Math.min(w, h) / Math.max(w, h);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Sub-navigation across JPG / PNG / PDF converters */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 tracking-tight">
            {title}
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-slate-600 max-w-2xl">{subtitle}</p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto shrink-0">
          {(
            [
              { id: 'image-to-jpg', label: t.nav.jpg, active: mode === 'jpg' },
              { id: 'image-to-png', label: t.nav.png, active: mode === 'png' },
              { id: 'image-to-pdf', label: t.nav.pdf, active: mode === 'pdf' },
            ] as Array<{ id: RouteId; label: string; active: boolean }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.id)}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab.active
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <UploadZone
        images={images}
        selectedId={activeImage?.id || null}
        onSelect={onSelect}
        onAddImages={onAddImages}
        onRemoveImage={onRemoveImage}
        onClearAll={onClearAll}
        onMoveImage={mode === 'pdf' ? onMoveImage : undefined}
        lang={lang}
        sampleMode={mode === 'png' ? 'logo' : 'photo'}
      />

      {mode === 'pdf' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5 space-y-5">
            <h2 className="font-display font-semibold text-base text-slate-900">
              {t.converter.pdfOptions}
            </h2>
            <PdfSettingsFields config={pdfConfig} onChange={setPdfConfig} lang={lang} />

            {images.length > 1 && (
              <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
                {t.converter.pageOrderHint}
              </p>
            )}

            <div className="pt-2">
              <button
                type="button"
                disabled={images.length === 0 || pdfExporting}
                onClick={() => void handleExportPdf()}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-3 text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-lg transition-colors disabled:opacity-50"
              >
                <FileDown className="w-4 h-4" />
                <span>
                  {pdfExporting
                    ? t.actions.processing
                    : `${t.actions.downloadPdf} (${images.length} ${
                        images.length === 1 ? 'page' : 'pages'
                      })`}
                </span>
              </button>
            </div>

            {pdfStatus && (
              <div className="flex items-center gap-2.5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-mono-nums">
                  PDF downloaded · {pdfStatus.pageCount}{' '}
                  {pdfStatus.pageCount === 1 ? 'page' : 'pages'} ·{' '}
                  {formatBytes(pdfStatus.sizeBytes)}
                </span>
              </div>
            )}
          </section>

          {/* Live Paper Layout Preview */}
          <section className="lg:col-span-6 rounded-xl border border-slate-200 bg-slate-50/70 p-6 flex flex-col items-center justify-center min-h-[420px]">
            <div className="w-full flex items-center justify-between text-xs text-slate-500 mb-4">
              <span className="font-display font-semibold text-slate-700">
                {t.actions.preview}
              </span>
              <span className="font-mono-nums">
                {t.converter.pagePresets[pdfConfig.pagePreset]} ·{' '}
                {pdfConfig.pagePreset === 'fit'
                  ? 'Auto'
                  : pdfConfig.orientation === 'portrait'
                    ? t.converter.portrait
                    : t.converter.landscape}
              </span>
            </div>

            {activeImage ? (
              <div
                className="bg-white border border-slate-300 shadow-sm flex items-center justify-center overflow-hidden transition-all"
                style={{
                  aspectRatio: `${getPaperAspect()}`,
                  height: getPaperAspect() >= 1 ? 'auto' : '340px',
                  width: getPaperAspect() >= 1 ? 'min(100%, 420px)' : 'auto',
                  maxWidth: '100%',
                  padding:
                    pdfConfig.pagePreset === 'fit' || pdfConfig.margin === 'none'
                      ? '0px'
                      : pdfConfig.margin === 'small'
                        ? '14px'
                        : '28px',
                }}
              >
                <img
                  src={activeImage.previewUrl}
                  alt={activeImage.name}
                  referrerPolicy="no-referrer"
                  className={`w-full h-full ${
                    pdfConfig.fitMode === 'cover' && pdfConfig.pagePreset !== 'fit'
                      ? 'object-cover'
                      : 'object-contain'
                  }`}
                />
              </div>
            ) : (
              <p className="text-sm text-slate-500 text-center max-w-xs">
                {t.preview.noImage}
              </p>
            )}
          </section>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-5 space-y-5">
            {mode === 'jpg' ? (
              <>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-sm font-semibold text-slate-900">
                      {t.converter.jpgQuality}
                    </label>
                    <span className="text-sm font-mono-nums font-bold text-blue-700">
                      {jpgQuality}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={100}
                    value={jpgQuality}
                    onChange={(e) => setJpgQuality(Number(e.target.value))}
                    className="w-full h-2"
                  />
                </div>

                <div className="pt-4 border-t border-slate-100">
                  <label className="block text-sm font-semibold text-slate-900 mb-2">
                    {t.converter.jpgBgFill}
                  </label>
                  <div className="flex items-center gap-2">
                    {['#ffffff', '#0f172a', '#f8fafc', '#1d4ed8'].map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Background ${hex}`}
                        onClick={() => setJpgBg(hex)}
                        className={`w-8 h-8 rounded-lg border ${
                          jpgBg === hex
                            ? 'ring-2 ring-blue-600 border-blue-600'
                            : 'border-slate-300'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                    <input
                      type="color"
                      value={jpgBg}
                      onChange={(e) => setJpgBg(e.target.value)}
                      className="w-9 h-9 rounded-lg border border-slate-300 cursor-pointer"
                    />
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-4">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pngRemoveBg}
                    onChange={(e) => setPngRemoveBg(e.target.checked)}
                    className="mt-1 w-4 h-4 rounded accent-blue-700"
                  />
                  <span className="text-sm font-medium text-slate-800">
                    {t.converter.pngRemoveBg}
                  </span>
                </label>

                {pngRemoveBg && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-700">
                        {t.logo.tolerance}
                      </label>
                      <span className="text-xs font-mono-nums font-semibold text-blue-700">
                        {pngTolerance}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={80}
                      value={pngTolerance}
                      onChange={(e) => setPngTolerance(Number(e.target.value))}
                      className="w-full h-2"
                    />
                  </div>
                )}
              </div>
            )}

            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <button
                type="button"
                disabled={!processed}
                onClick={() => processed && downloadBlob(processed.blob, processed.fileName)}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-lg transition-colors disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>
                  {t.actions.download} {mode.toUpperCase()}
                </span>
              </button>

              {images.length > 1 && (
                <button
                  type="button"
                  disabled={batchBusy}
                  onClick={() => void handleBatchConvertZip()}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors disabled:opacity-50"
                >
                  <FolderArchive className="w-4 h-4" />
                  <span>
                    {batchBusy
                      ? t.actions.processing
                      : `${t.actions.downloadAllZip} (${images.length})`}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setJpgQuality(92);
                  setJpgBg('#ffffff');
                  setPngRemoveBg(false);
                  setPngTolerance(28);
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t.actions.reset}</span>
              </button>
            </div>
          </section>

          <section className="lg:col-span-8">
            <SideBySidePreview
              original={activeImage}
              processed={processed}
              isProcessing={isProcessing}
              lang={lang}
            />
          </section>
        </div>
      )}
    </div>
  );
};
