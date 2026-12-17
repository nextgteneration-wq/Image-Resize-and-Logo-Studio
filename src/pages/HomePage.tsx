import React from 'react';
import {
  ArrowRight,
  FileImage,
  FileText,
  Gauge,
  Image as ImageIcon,
  Layers,
  Scaling,
} from 'lucide-react';
import { Language, RouteId, UploadedImage } from '../types';
import { getTranslations } from '../i18n/translations';
import { UploadZone } from '../components/UploadZone';
import { PURPOSE_PRESETS, ResizerPresetDef, SQUARE_PRESETS } from './ImageResizerPage';

interface HomePageProps {
  lang: Language;
  images: UploadedImage[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAddImagesAndOpenResizer: (imgs: UploadedImage[]) => void;
  onRemoveImage: (id: string) => void;
  onClearAll: () => void;
  onNavigate: (route: RouteId) => void;
  onOpenPreset: (preset: ResizerPresetDef) => void;
  onOpenCompressTarget: (kb: number) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  lang,
  images,
  selectedId,
  onSelect,
  onAddImagesAndOpenResizer,
  onRemoveImage,
  onClearAll,
  onNavigate,
  onOpenPreset,
  onOpenCompressTarget,
}) => {
  const t = getTranslations(lang);

  const toolCards: Array<{
    route: RouteId;
    title: string;
    desc: string;
    meta: string;
    icon: React.ReactNode;
    accent: 'blue' | 'orange';
  }> = [
    {
      route: 'image-resizer',
      title: t.home.tools.resizer.title,
      desc: t.home.tools.resizer.desc,
      meta: t.home.tools.resizer.meta,
      icon: <Scaling className="w-5 h-5" />,
      accent: 'blue',
    },
    {
      route: 'logo-resizer',
      title: t.home.tools.logo.title,
      desc: t.home.tools.logo.desc,
      meta: t.home.tools.logo.meta,
      icon: <Layers className="w-5 h-5" />,
      accent: 'orange',
    },
    {
      route: 'image-compressor',
      title: t.home.tools.compressor.title,
      desc: t.home.tools.compressor.desc,
      meta: t.home.tools.compressor.meta,
      icon: <Gauge className="w-5 h-5" />,
      accent: 'blue',
    },
    {
      route: 'image-to-jpg',
      title: t.home.tools.jpg.title,
      desc: t.home.tools.jpg.desc,
      meta: t.home.tools.jpg.meta,
      icon: <ImageIcon className="w-5 h-5" />,
      accent: 'blue',
    },
    {
      route: 'image-to-png',
      title: t.home.tools.png.title,
      desc: t.home.tools.png.desc,
      meta: t.home.tools.png.meta,
      icon: <FileImage className="w-5 h-5" />,
      accent: 'orange',
    },
    {
      route: 'image-to-pdf',
      title: t.home.tools.pdf.title,
      desc: t.home.tools.pdf.desc,
      meta: t.home.tools.pdf.meta,
      icon: <FileText className="w-5 h-5" />,
      accent: 'orange',
    },
  ];

  const passportIn = PURPOSE_PRESETS.find((p) => p.id === 'passport-in')!;
  const youtube = PURPOSE_PRESETS.find((p) => p.id === 'youtube')!;
  const igPost = PURPOSE_PRESETS.find((p) => p.id === 'ig-post')!;
  const waDp = PURPOSE_PRESETS.find((p) => p.id === 'wa-dp')!;
  const sq512 = SQUARE_PRESETS.find((p) => p.id === 'sq-512')!;
  const sq192 = SQUARE_PRESETS.find((p) => p.id === 'sq-192')!;

  const quickPresetButtons = [
    {
      label: t.resizer.presets.passportIn,
      spec: '35×45 mm · 300 DPI',
      onClick: () => onOpenPreset(passportIn),
    },
    {
      label: `${t.nav.compressor} · 20 KB`,
      spec: 'Exact KB target',
      onClick: () => onOpenCompressTarget(20),
    },
    {
      label: `${t.nav.compressor} · 50 KB`,
      spec: 'Exact KB target',
      onClick: () => onOpenCompressTarget(50),
    },
    {
      label: t.resizer.presets.youtube,
      spec: '1280×720 px',
      onClick: () => onOpenPreset(youtube),
    },
    {
      label: t.resizer.presets.instagramPost,
      spec: '1080×1080 px',
      onClick: () => onOpenPreset(igPost),
    },
    {
      label: t.resizer.presets.whatsappDp,
      spec: '500×500 px',
      onClick: () => onOpenPreset(waDp),
    },
    {
      label: 'App Icon / Logo',
      spec: '512×512 px',
      onClick: () => onOpenPreset(sq512),
    },
    {
      label: 'PWA / Favicon',
      spec: '192×192 px',
      onClick: () => onOpenPreset(sq192),
    },
  ];

  return (
    <div className="bg-white">
      {/* Hero Section */}
      <section className="border-b border-slate-200 bg-gradient-to-b from-blue-50/40 via-white to-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-xs sm:text-sm font-medium text-blue-700 tracking-tight">
                {t.home.kicker}
              </p>
              <h1 className="mt-3 font-display font-extrabold text-3xl sm:text-4xl lg:text-5xl text-slate-900 tracking-tight leading-[1.12] [text-wrap:balance]">
                {t.home.headline}
              </h1>
              <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                {t.home.subheadline}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('image-resizer')}
                  className="inline-flex items-center gap-2 min-h-[48px] px-6 py-3 text-sm sm:text-base font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  <span>{t.home.primaryCta}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('logo-resizer')}
                  className="inline-flex items-center gap-2 min-h-[48px] px-6 py-3 text-sm sm:text-base font-semibold text-orange-700 bg-orange-50 hover:bg-orange-100 border border-orange-200 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
                >
                  <span>{t.home.secondaryCta}</span>
                </button>
              </div>
            </div>

            {/* Instant Interactive Drop Entry */}
            <div className="lg:col-span-5 flex flex-col justify-center">
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="font-display font-semibold text-sm text-slate-900 mb-1">
                  {t.home.quickDropTitle}
                </p>
                <p className="text-xs text-slate-500 mb-4">{t.home.quickDropSub}</p>
                <UploadZone
                  images={images}
                  selectedId={selectedId}
                  onSelect={onSelect}
                  onAddImages={onAddImagesAndOpenResizer}
                  onRemoveImage={onRemoveImage}
                  onClearAll={onClearAll}
                  lang={lang}
                  sampleMode="photo"
                  compact
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Studio Tools Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="max-w-2xl">
          <h2 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 tracking-tight">
            {t.home.toolsHeading}
          </h2>
          <p className="mt-2 text-sm sm:text-base text-slate-600">{t.home.toolsSub}</p>
        </div>

        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {toolCards.map((card) => (
            <button
              key={card.route}
              type="button"
              onClick={() => onNavigate(card.route)}
              className="group text-left rounded-xl border border-slate-200 bg-white p-6 hover:border-blue-400 transition-colors flex flex-col justify-between focus-visible:outline-2 focus-visible:outline-blue-700"
            >
              <div>
                <div className="flex items-center justify-between gap-3 mb-4">
                  <div
                    className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                      card.accent === 'blue'
                        ? 'bg-blue-50 text-blue-700'
                        : 'bg-orange-50 text-orange-600'
                    }`}
                  >
                    {card.icon}
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-700 group-hover:translate-x-0.5 transition-transform" />
                </div>

                <h3 className="font-display font-bold text-lg text-slate-900 group-hover:text-blue-700 transition-colors">
                  {card.title}
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{card.desc}</p>
              </div>

              <p className="mt-5 pt-4 border-t border-slate-100 text-xs font-mono-nums text-slate-500">
                {card.meta}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Popular Presets Strip */}
      <section className="border-y border-slate-200 bg-slate-50/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="max-w-2xl">
            <h2 className="font-display font-bold text-2xl text-slate-900 tracking-tight">
              {t.home.presetsHeading}
            </h2>
            <p className="mt-1.5 text-sm sm:text-base text-slate-600">{t.home.presetsSub}</p>
          </div>

          <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {quickPresetButtons.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className="min-h-[60px] px-4 py-3 rounded-xl border border-slate-200 bg-white hover:border-blue-500 text-left transition-colors flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{item.label}</p>
                  <p className="text-xs font-mono-nums text-slate-500 mt-0.5">{item.spec}</p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Privacy & Speed Proof Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <h2 className="font-display font-bold text-2xl text-slate-900 tracking-tight">
          {t.home.trustHeading}
        </h2>
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-8">
          {t.home.trustItems.map((item, idx) => (
            <div key={item.title} className="space-y-2">
              <p className="font-mono-nums text-xs font-semibold text-blue-700">0{idx + 1}.</p>
              <h3 className="font-display font-bold text-base text-slate-900">{item.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
