import React from 'react';
import { Language, RouteId } from '../types';
import { getTranslations } from '../i18n/translations';

interface FooterProps {
  onNavigate: (route: RouteId) => void;
  lang: Language;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate, lang }) => {
  const t = getTranslations(lang);

  const linkClass =
    'text-sm text-slate-600 hover:text-blue-700 transition-colors text-left py-1 focus-visible:outline-2 focus-visible:outline-blue-700 rounded';

  return (
    <footer className="bg-slate-50 border-t border-slate-200 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-slate-200">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                <rect width="28" height="28" rx="6" fill="#1D4ED8" />
                <rect x="6" y="6" width="10" height="10" rx="2" stroke="#FFFFFF" strokeWidth="2" />
                <rect x="13" y="13" width="9" height="9" rx="2" fill="#F97316" />
              </svg>
              <span className="font-display font-bold text-base text-slate-900">
                {t.brandName}
              </span>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed max-w-xs">{t.footer.tagline}</p>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 mb-3">
              {t.footer.toolsTitle}
            </h3>
            <ul className="space-y-1.5">
              <li>
                <button type="button" onClick={() => onNavigate('image-resizer')} className={linkClass}>
                  {t.routeMeta['image-resizer'].navLabel}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('logo-resizer')} className={linkClass}>
                  {t.routeMeta['logo-resizer'].navLabel}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('image-compressor')} className={linkClass}>
                  {t.routeMeta['image-compressor'].navLabel}
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 mb-3">
              {t.footer.convertersTitle}
            </h3>
            <ul className="space-y-1.5">
              <li>
                <button type="button" onClick={() => onNavigate('image-to-jpg')} className={linkClass}>
                  {t.nav.jpg}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('image-to-png')} className={linkClass}>
                  {t.nav.png}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('image-to-pdf')} className={linkClass}>
                  {t.nav.pdf}
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 mb-3">
              {t.footer.companyTitle}
            </h3>
            <ul className="space-y-1.5">
              <li>
                <button type="button" onClick={() => onNavigate('about')} className={linkClass}>
                  {t.nav.about}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('privacy-policy')} className={linkClass}>
                  {t.nav.privacy}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('contact')} className={linkClass}>
                  {t.nav.contact}
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-500">
          <p>{t.footer.copyright}</p>
          <p className="font-mono-nums">JPG · PNG · WEBP · PDF · 72 / 150 / 300 DPI</p>
        </div>
      </div>
    </footer>
  );
};
