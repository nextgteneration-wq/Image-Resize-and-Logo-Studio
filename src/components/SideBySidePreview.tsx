import React, { useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import { Language, ProcessedImageResult, UploadedImage } from '../types';
import { getTranslations } from '../i18n/translations';
import { formatBytes } from '../utils/imageEngine';

interface SideBySidePreviewProps {
  original: UploadedImage | null;
  processed: ProcessedImageResult | null;
  isProcessing: boolean;
  lang: Language;
  onOriginalClick?: (normX: number, normY: number) => void;
  originalOverlay?: React.ReactNode;
  pickColorActive?: boolean;
  extraMeta?: React.ReactNode;
}

export const SideBySidePreview: React.FC<SideBySidePreviewProps> = ({
  original,
  processed,
  isProcessing,
  lang,
  onOriginalClick,
  originalOverlay,
  pickColorActive = false,
  extraMeta,
}) => {
  const t = getTranslations(lang);
  const [fullscreenUrl, setFullscreenUrl] = useState<string | null>(null);

  if (!original) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-10 text-center text-sm text-slate-500">
        {t.preview.noImage}
      </div>
    );
  }

  const deltaPercent =
    processed && original.size > 0
      ? Math.round(((original.size - processed.size) / original.size) * 100)
      : null;

  const handleImgClick = (e: React.MouseEvent<HTMLImageElement>) => {
    if (!onOriginalClick) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / Math.max(1, rect.width);
    const normY = (e.clientY - rect.top) / Math.max(1, rect.height);
    onOriginalClick(normX, normY);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Original Image Column */}
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
            <span className="font-display text-sm font-semibold text-slate-900">
              {t.preview.original}
            </span>
            <span className="text-xs text-slate-500 font-mono-nums">
              {original.width}×{original.height} px · {formatBytes(original.size)}
            </span>
          </div>
          <div className="relative flex-1 min-h-[260px] sm:min-h-[320px] p-4 checkerboard-bg flex items-center justify-center overflow-hidden">
            <div className="relative inline-flex max-w-full max-h-[320px]">
              <img
                src={original.previewUrl}
                alt={`${t.preview.original} - ${original.name}`}
                referrerPolicy="no-referrer"
                onClick={handleImgClick}
                className={`max-h-[300px] max-w-full object-contain select-none ${
                  pickColorActive ? 'cursor-crosshair' : ''
                }`}
              />
              {originalOverlay}
            </div>
          </div>
        </div>

        {/* Edited Output Column */}
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
            <span className="font-display text-sm font-semibold text-blue-700">
              {t.preview.edited}
            </span>
            <div className="flex items-center gap-3">
              {processed && (
                <span className="text-xs text-slate-600 font-mono-nums">
                  {processed.width}×{processed.height} px · {formatBytes(processed.size)}
                </span>
              )}
              {processed && (
                <button
                  type="button"
                  onClick={() => setFullscreenUrl(processed.url)}
                  aria-label={t.preview.fullscreen}
                  className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="relative flex-1 min-h-[260px] sm:min-h-[320px] p-4 checkerboard-bg flex items-center justify-center overflow-hidden">
            {isProcessing ? (
              <div className="flex flex-col items-center gap-2 text-sm text-slate-600 bg-white/90 px-4 py-3 rounded-lg border border-slate-200">
                <div className="w-5 h-5 border-2 border-blue-700 border-t-transparent rounded-full animate-spin" />
                <span>{t.preview.processing}</span>
              </div>
            ) : processed ? (
              <img
                src={processed.url}
                alt={`${t.preview.edited} - ${processed.fileName}`}
                referrerPolicy="no-referrer"
                className="max-h-[300px] max-w-full object-contain"
              />
            ) : (
              <p className="text-sm text-slate-500 text-center max-w-xs bg-white/90 px-4 py-3 rounded-lg border border-slate-200">
                {t.preview.waiting}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Crisp unboxed metrics strip */}
      {processed && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs sm:text-sm">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-700 font-mono-nums">
            <span>
              <strong className="font-sans font-medium text-slate-500">
                {t.preview.dimensions}:{' '}
              </strong>
              {processed.width} × {processed.height} px
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>
              <strong className="font-sans font-medium text-slate-500">
                {t.preview.fileSize}:{' '}
              </strong>
              {formatBytes(original.size)} →{' '}
              <span className="font-semibold text-slate-900">{formatBytes(processed.size)}</span>
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>
              <strong className="font-sans font-medium text-slate-500">
                {t.preview.format}:{' '}
              </strong>
              {processed.format.replace('image/', '').toUpperCase()}
            </span>
            {processed.dpi > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span>
                  <strong className="font-sans font-medium text-slate-500">
                    {t.preview.dpi}:{' '}
                  </strong>
                  {processed.dpi}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-3 font-mono-nums">
            {deltaPercent !== null && (
              <span
                className={`font-semibold ${
                  deltaPercent >= 0 ? 'text-emerald-700' : 'text-orange-700'
                }`}
              >
                {deltaPercent >= 0
                  ? `${t.preview.savings}: -${deltaPercent}%`
                  : `${t.preview.increase}: +${Math.abs(deltaPercent)}%`}
              </span>
            )}
            {extraMeta}
          </div>
        </div>
      )}

      {/* Fullscreen Preview Lightbox */}
      {fullscreenUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 sm:p-8"
          onClick={() => setFullscreenUrl(null)}
        >
          <div
            className="relative max-w-5xl w-full max-h-[90vh] bg-white rounded-xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <span className="font-display font-semibold text-sm text-slate-900">
                {processed?.fileName || t.preview.edited}
              </span>
              <button
                type="button"
                onClick={() => setFullscreenUrl(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
              >
                <X className="w-4 h-4" />
                <span>{t.preview.close}</span>
              </button>
            </div>
            <div className="flex-1 p-6 checkerboard-bg flex items-center justify-center overflow-auto">
              <img
                src={fullscreenUrl}
                alt={t.preview.fullscreen}
                referrerPolicy="no-referrer"
                className="max-h-[75vh] max-w-full object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
