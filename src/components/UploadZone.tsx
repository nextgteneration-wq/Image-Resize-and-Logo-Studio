import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ImagePlus,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Language, UploadedImage } from '../types';
import { getTranslations } from '../i18n/translations';
import {
  ALLOWED_MIME_TYPES,
  createSampleLogoFile,
  createSamplePhotoFile,
  formatBytes,
  loadImageFile,
} from '../utils/imageEngine';

interface UploadZoneProps {
  images: UploadedImage[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAddImages: (newImages: UploadedImage[]) => void;
  onRemoveImage: (id: string) => void;
  onClearAll: () => void;
  onMoveImage?: (index: number, direction: -1 | 1) => void;
  lang: Language;
  sampleMode?: 'photo' | 'logo';
  compact?: boolean;
}

export const UploadZone: React.FC<UploadZoneProps> = ({
  images,
  selectedId,
  onSelect,
  onAddImages,
  onRemoveImage,
  onClearAll,
  onMoveImage,
  lang,
  sampleMode = 'photo',
  compact = false,
}) => {
  const t = getTranslations(lang);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleFiles = async (fileList: FileList | File[]) => {
    setError(null);
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const validFiles = files.filter((file) => {
      const mime = file.type.toLowerCase();
      if (ALLOWED_MIME_TYPES.includes(mime)) return true;
      return /\.(jpe?g|png|webp)$/i.test(file.name);
    });

    if (validFiles.length === 0) {
      setError(t.upload.errorType);
      return;
    }

    if (validFiles.length < files.length) {
      setError(t.upload.errorType);
    }

    setLoading(true);
    try {
      const loaded = await Promise.all(validFiles.map((f) => loadImageFile(f)));
      onAddImages(loaded);
    } catch {
      setError(t.upload.errorRead);
    } finally {
      setLoading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) {
      void handleFiles(e.dataTransfer.files);
    }
  };

  const handleSample = async (kind: 'photo' | 'logo') => {
    setError(null);
    setLoading(true);
    try {
      const file =
        kind === 'logo' ? await createSampleLogoFile() : await createSamplePhotoFile();
      const loaded = await loadImageFile(file);
      onAddImages([loaded]);
    } catch {
      setError(t.upload.errorRead);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            void handleFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {images.length === 0 ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-xl border-2 border-dashed transition-colors text-center ${
            compact ? 'p-6 sm:p-8' : 'p-8 sm:p-12'
          } ${
            isDragging
              ? 'border-blue-600 bg-blue-50/70'
              : 'border-slate-300 bg-slate-50/60 hover:border-blue-400 hover:bg-blue-50/30'
          }`}
        >
          <div className="mx-auto w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-700 mb-4">
            <Upload className="w-6 h-6" aria-hidden="true" />
          </div>
          <p className="font-display font-semibold text-base sm:text-lg text-slate-900">
            {t.upload.dragText}
          </p>
          <p className="mt-1.5 text-sm text-slate-500">{t.upload.formats}</p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={loading}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-2 min-h-[44px] px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <ImagePlus className="w-4 h-4" aria-hidden="true" />
              <span>{loading ? t.actions.processing : t.upload.browseBtn}</span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => void handleSample(sampleMode)}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-blue-700"
            >
              <span>
                {sampleMode === 'logo' ? t.upload.sampleLogoBtn : t.upload.samplePhotoBtn}
              </span>
            </button>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-xl border transition-colors p-4 ${
            isDragging ? 'border-blue-600 bg-blue-50/50' : 'border-slate-200 bg-white'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2 text-sm">
              <span className="font-display font-semibold text-slate-900">
                {t.upload.queueTitle}
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="font-mono-nums text-xs text-slate-500">
                {images.length} {images.length === 1 ? 'file' : 'files'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{t.upload.addMoreBtn}</span>
              </button>
              <button
                type="button"
                onClick={onClearAll}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 text-xs font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.upload.clearAllBtn}</span>
              </button>
            </div>
          </div>

          <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
            {images.map((img, index) => {
              const active = img.id === selectedId;
              return (
                <div
                  key={img.id}
                  onClick={() => onSelect(img.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelect(img.id);
                    }
                  }}
                  className={`group relative shrink-0 w-44 rounded-lg border p-2 cursor-pointer transition-colors ${
                    active
                      ? 'border-blue-600 bg-blue-50/40'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="relative h-24 rounded-md overflow-hidden checkerboard-bg flex items-center justify-center">
                    <img
                      src={img.previewUrl}
                      alt={img.name}
                      referrerPolicy="no-referrer"
                      className="max-h-full max-w-full object-contain"
                    />
                    <button
                      type="button"
                      aria-label={t.upload.removeImage}
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveImage(img.id);
                      }}
                      className="absolute top-1 right-1 w-6 h-6 rounded-md bg-slate-900/75 text-white hover:bg-red-600 flex items-center justify-center transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="mt-2">
                    <p className="text-xs font-medium text-slate-900 truncate" title={img.name}>
                      {img.name}
                    </p>
                    <p className="text-[11px] text-slate-500 font-mono-nums mt-0.5">
                      {img.width}×{img.height} · {formatBytes(img.size)}
                    </p>
                  </div>

                  {onMoveImage && images.length > 1 && (
                    <div className="mt-2 pt-1.5 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[11px] font-mono-nums text-slate-500">
                        #{index + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={index === 0}
                          aria-label={t.converter.moveUp}
                          onClick={(e) => {
                            e.stopPropagation();
                            onMoveImage(index, -1);
                          }}
                          className="p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={index === images.length - 1}
                          aria-label={t.converter.moveDown}
                          onClick={(e) => {
                            e.stopPropagation();
                            onMoveImage(index, 1);
                          }}
                          className="p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};
