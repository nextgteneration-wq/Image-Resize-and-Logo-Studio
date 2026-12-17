import React, { useState } from 'react';
import { Globe, Menu, X } from 'lucide-react';
import { Language, RouteId } from '../types';
import { getTranslations } from '../i18n/translations';

interface HeaderProps {
  currentRoute: RouteId;
  onNavigate: (route: RouteId) => void;
  lang: Language;
  onToggleLang: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentRoute,
  onNavigate,
  lang,
  onToggleLang,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const t = getTranslations(lang);

  const isConverterRoute =
    currentRoute === 'image-to-jpg' ||
    currentRoute === 'image-to-png' ||
    currentRoute === 'image-to-pdf';

  const primaryLinks: Array<{ id: RouteId; label: string; active: boolean }> = [
    { id: 'home', label: t.nav.home, active: currentRoute === 'home' },
    { id: 'image-resizer', label: t.nav.resizer, active: currentRoute === 'image-resizer' },
    { id: 'logo-resizer', label: t.nav.logo, active: currentRoute === 'logo-resizer' },
    { id: 'image-compressor', label: t.nav.compressor, active: currentRoute === 'image-compressor' },
    { id: 'image-to-pdf', label: t.nav.convert, active: isConverterRoute },
  ];

  const allMobileLinks: Array<{ id: RouteId; label: string; group: 'tools' | 'info' }> = [
    { id: 'home', label: t.nav.home, group: 'tools' },
    { id: 'image-resizer', label: t.routeMeta['image-resizer'].navLabel, group: 'tools' },
    { id: 'logo-resizer', label: t.routeMeta['logo-resizer'].navLabel, group: 'tools' },
    { id: 'image-compressor', label: t.routeMeta['image-compressor'].navLabel, group: 'tools' },
    { id: 'image-to-jpg', label: t.nav.jpg, group: 'tools' },
    { id: 'image-to-png', label: t.nav.png, group: 'tools' },
    { id: 'image-to-pdf', label: t.nav.pdf, group: 'tools' },
    { id: 'about', label: t.nav.about, group: 'info' },
    { id: 'contact', label: t.nav.contact, group: 'info' },
    { id: 'privacy-policy', label: t.nav.privacy, group: 'info' },
  ];

  const handleNav = (id: RouteId) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 rounded-md"
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="28" height="28" rx="6" fill="#1D4ED8" />
            <rect x="6" y="6" width="10" height="10" rx="2" stroke="#FFFFFF" strokeWidth="2" />
            <rect x="13" y="13" width="9" height="9" rx="2" fill="#F97316" />
          </svg>
          <span className="font-display font-bold text-base sm:text-lg tracking-tight text-slate-900">
            <span className="hidden sm:inline">{t.brandName}</span>
            <span className="sm:hidden">{t.brandShort}</span>
          </span>
        </button>

        {/* Zone 2: 5 concise single-line text navigation links */}
        <nav
          aria-label="Primary"
          className="hidden lg:flex items-center gap-7 text-sm font-medium"
        >
          {primaryLinks.map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={() => handleNav(link.id)}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700 ${
                link.active
                  ? 'border-blue-700 text-blue-700 font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              {link.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Single right-hand language action (+ mobile drawer button on small screens) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleLang}
            aria-label={t.langSwitchAria}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-sm font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg border border-blue-200 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.langSwitchLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors focus-visible:outline-2 focus-visible:outline-blue-700"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Responsive mobile & tablet menu */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white">
          <div className="max-w-7xl mx-auto px-4 py-4 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {allMobileLinks
                .filter((item) => item.group === 'tools')
                .map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`min-h-[44px] px-3 py-2.5 text-left text-sm font-medium rounded-lg border transition-colors ${
                      currentRoute === item.id
                        ? 'bg-blue-50 border-blue-200 text-blue-700 font-semibold'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
            </div>
            <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-x-6 gap-y-2">
              {allMobileLinks
                .filter((item) => item.group === 'info')
                .map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`py-1.5 text-sm font-medium transition-colors ${
                      currentRoute === item.id
                        ? 'text-blue-700 font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
