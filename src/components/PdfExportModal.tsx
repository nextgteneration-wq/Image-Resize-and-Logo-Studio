import React from 'react';
import { FileDown, X } from 'lucide-react';
import { Language, PdfConfig, PdfMargin, PdfOrientation, PdfPagePreset } from '../types';
import { getTranslations } from '../i18n/translations';

interface PdfSettingsFieldsProps {
  config: PdfConfig;
  onChange: (next: PdfConfig) => void;
  lang: Language;
}

export const PdfSettingsFields: React.FC<PdfSettingsFieldsProps> = ({
  config,
  onChange,
  lang,
}) => {
  const t = getTranslations(lang);

  const presets: PdfPagePreset[] = ['a4', 'letter', 'fit', 'custom'];
  const margins: PdfMargin[] = ['none', 'small', 'standard'];

  return (
    <div className="space-y-5">
      <div>
        <label className="block text-sm font-medium text-slate-800 mb-2">
          {t.converter.pageSize}
        </label>
        <div className="grid grid-cols-2 gap-2">
          {presets.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => onChange({ ...config, pagePreset: preset })}
              className={`min-h-[42px] px-3 py-2 text-xs sm:text-sm font-medium rounded-lg border text-left transition-colors ${
                config.pagePreset === preset
                  ? 'border-blue-600 bg-blue-50 text-blue-800 font-semibold'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {t.converter.pagePresets[preset]}
            </button>
          ))}
        </div>
      </div>

      {config.pagePreset === 'custom' && (
        <div className="grid grid-cols-3 gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {t.converter.customWidth}
            </label>
            <input
              type="number"
              min={20}
              max={2000}
              step="any"
              value={config.customWidth}
              onChange={(e) =>
                onChange({ ...config, customWidth: Math.max(10, Number(e.target.value) || 210) })
              }
              className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono-nums focus:outline-none focus:border-blue-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {t.converter.customHeight}
            </label>
            <input
              type="number"
              min={20}
              max={2000}
              step="any"
              value={config.customHeight}
              onChange={(e) =>
                onChange({ ...config, customHeight: Math.max(10, Number(e.target.value) || 297) })
              }
              className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono-nums focus:outline-none focus:border-blue-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {t.converter.unit}
            </label>
            <select
              value={config.customUnit}
              onChange={(e) =>
                onChange({ ...config, customUnit: e.target.value as 'mm' | 'in' })
              }
              className="w-full min-h-[40px] px-2.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:border-blue-600"
            >
              <option value="mm">mm</option>
              <option value="in">in</option>
            </select>
          </div>
        </div>
      )}

      {config.pagePreset !== 'fit' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-800 mb-2">
              {t.converter.orientation}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['portrait', 'landscape'] as PdfOrientation[]).map((orient) => (
                <button
                  key={orient}
                  type="button"
                  onClick={() => onChange({ ...config, orientation: orient })}
                  className={`min-h-[42px] px-3 py-2 text-sm font-medium rounded-lg border transition-colors ${
                    config.orientation === orient
                      ? 'border-blue-600 bg-blue-50 text-blue-800 font-semibold'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {orient === 'portrait' ? t.converter.portrait : t.converter.landscape}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-800 mb-2">
              {t.converter.fit}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['contain', 'cover'] as const).map((fit) => (
                <button
                  key={fit}
                  type="button"
                  onClick={() => onChange({ ...config, fitMode: fit })}
                  className={`min-h-[42px] px-3 py-2 text-xs sm:text-sm font-medium rounded-lg border transition-colors ${
                    config.fitMode === fit
                      ? 'border-blue-600 bg-blue-50 text-blue-800 font-semibold'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {t.converter.fits[fit]}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {config.pagePreset !== 'fit' && (
        <div>
          <label className="block text-sm font-medium text-slate-800 mb-2">
            {t.converter.margin}
          </label>
          <div className="grid grid-cols-3 gap-2">
            {margins.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onChange({ ...config, margin: m })}
                className={`min-h-[40px] px-2.5 py-2 text-xs sm:text-sm font-medium rounded-lg border transition-colors ${
                  config.margin === m
                    ? 'border-blue-600 bg-blue-50 text-blue-800 font-semibold'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {t.converter.margins[m]}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-sm font-medium text-slate-800">
              {t.converter.pdfQuality}
            </label>
            <span className="text-xs font-mono-nums font-semibold text-blue-700">
              {Math.round(config.quality * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={70}
            max={100}
            step={1}
            value={Math.round(config.quality * 100)}
            onChange={(e) => onChange({ ...config, quality: Number(e.target.value) / 100 })}
            className="w-full h-2"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-800 mb-1.5">
            {t.converter.pdfFileName}
          </label>
          <input
            type="text"
            value={config.fileName}
            onChange={(e) => onChange({ ...config, fileName: e.target.value })}
            placeholder="image-studio-export"
            className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:border-blue-600"
          />
        </div>
      </div>
    </div>
  );
};

interface PdfExportModalProps {
  open: boolean;
  onClose: () => void;
  config: PdfConfig;
  onChangeConfig: (next: PdfConfig) => void;
  onConfirmExport: () => void;
  exporting: boolean;
  lang: Language;
  pageCount: number;
}

export const PdfExportModal: React.FC<PdfExportModalProps> = ({
  open,
  onClose,
  config,
  onChangeConfig,
  onConfirmExport,
  exporting,
  lang,
  pageCount,
}) => {
  const t = getTranslations(lang);
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl bg-white border border-slate-200 overflow-hidden shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="font-display font-bold text-base text-slate-900">
              {t.converter.pdfOptions}
            </h3>
            <p className="text-xs text-slate-500 font-mono-nums mt-0.5">
              {pageCount} {pageCount === 1 ? 'page' : 'pages'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.preview.close}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 max-h-[70vh] overflow-y-auto">
          <PdfSettingsFields config={config} onChange={onChangeConfig} lang={lang} />
        </div>

        <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100"
          >
            {t.preview.close}
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={onConfirmExport}
            className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2 text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-lg transition-colors disabled:opacity-60"
          >
            <FileDown className="w-4 h-4" />
            <span>{exporting ? t.actions.processing : t.actions.downloadPdf}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
