import { useCallback, useEffect, useState } from 'react';
import { Language, RouteId, UploadedImage } from './types';
import { getTranslations } from './i18n/translations';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { ImageResizerPage, ResizerPresetDef } from './pages/ImageResizerPage';
import { LogoStudioPage } from './pages/LogoStudioPage';
import { ImageCompressorPage } from './pages/ImageCompressorPage';
import { ConverterPage } from './pages/ConverterPage';
import { AboutPage, ContactPage, PrivacyPolicyPage } from './pages/InfoPages';

const VALID_ROUTES: RouteId[] = [
  'home',
  'image-resizer',
  'logo-resizer',
  'image-compressor',
  'image-to-jpg',
  'image-to-png',
  'image-to-pdf',
  'contact',
  'privacy-policy',
  'about',
];

function getRouteFromLocation(): RouteId {
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  if (VALID_ROUTES.includes(hash as RouteId)) return hash as RouteId;
  const path = window.location.pathname.replace(/^\//, '').trim();
  if (VALID_ROUTES.includes(path as RouteId)) return path as RouteId;
  return 'home';
}

function getInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem('irls_lang');
    if (saved === 'hi' || saved === 'en') return saved;
  } catch {
    // Ignore storage restriction
  }
  return 'en';
}

export default function App() {
  const [route, setRoute] = useState<RouteId>(() => getRouteFromLocation());
  const [lang, setLang] = useState<Language>(() => getInitialLanguage());

  // Shared uploaded image queue so users can move seamlessly between tools
  const [images, setImages] = useState<UploadedImage[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Quick-launch presets from Home
  const [pendingPreset, setPendingPreset] = useState<ResizerPresetDef | null>(null);
  const [pendingCompressKb, setPendingCompressKb] = useState<number | null>(null);

  const navigate = useCallback((nextRoute: RouteId) => {
    setRoute(nextRoute);
    const nextHash = nextRoute === 'home' ? '#/' : `#/${nextRoute}`;
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, '', nextHash);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const handleHashOrPop = () => {
      setRoute(getRouteFromLocation());
    };
    window.addEventListener('hashchange', handleHashOrPop);
    window.addEventListener('popstate', handleHashOrPop);
    return () => {
      window.removeEventListener('hashchange', handleHashOrPop);
      window.removeEventListener('popstate', handleHashOrPop);
    };
  }, []);

  // Keep <title>, meta description, OG tags, and <html lang> synced per page for SEO
  useEffect(() => {
    const t = getTranslations(lang);
    const meta = t.routeMeta[route];
    document.documentElement.lang = lang;
    document.title = meta.title;

    const setMeta = (selector: string, content: string) => {
      const el = document.querySelector(selector);
      if (el) el.setAttribute('content', content);
    };
    setMeta('meta[name="description"]', meta.description);
    setMeta('meta[property="og:title"]', meta.title);
    setMeta('meta[property="og:description"]', meta.description);
    setMeta('meta[name="twitter:title"]', meta.title);
    setMeta('meta[name="twitter:description"]', meta.description);
  }, [route, lang]);

  const toggleLang = useCallback(() => {
    setLang((prev) => {
      const next: Language = prev === 'en' ? 'hi' : 'en';
      try {
        localStorage.setItem('irls_lang', next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const handleAddImages = useCallback((newImages: UploadedImage[]) => {
    if (newImages.length === 0) return;
    setImages((prev) => [...prev, ...newImages]);
    setSelectedId((prev) => prev || newImages[0].id);
  }, []);

  const handleAddImagesAndOpenResizer = useCallback(
    (newImages: UploadedImage[]) => {
      if (newImages.length === 0) return;
      setImages((prev) => [...prev, ...newImages]);
      setSelectedId(newImages[0].id);
      navigate('image-resizer');
    },
    [navigate]
  );

  const handleRemoveImage = useCallback((id: string) => {
    setImages((prev) => {
      const target = prev.find((img) => img.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      const remaining = prev.filter((img) => img.id !== id);
      setSelectedId((cur) => (cur === id ? remaining[0]?.id || null : cur));
      return remaining;
    });
  }, []);

  const handleClearAll = useCallback(() => {
    setImages((prev) => {
      prev.forEach((img) => URL.revokeObjectURL(img.previewUrl));
      return [];
    });
    setSelectedId(null);
  }, []);

  const handleMoveImage = useCallback((index: number, direction: -1 | 1) => {
    setImages((prev) => {
      const nextIdx = index + direction;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  }, []);

  const handleOpenPreset = useCallback(
    (preset: ResizerPresetDef) => {
      setPendingPreset(preset);
      navigate('image-resizer');
    },
    [navigate]
  );

  const handleOpenCompressTarget = useCallback(
    (kb: number) => {
      setPendingCompressKb(kb);
      navigate('image-compressor');
    },
    [navigate]
  );

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <Header
        currentRoute={route}
        onNavigate={navigate}
        lang={lang}
        onToggleLang={toggleLang}
      />

      <main className="flex-1">
        {route === 'home' && (
          <HomePage
            lang={lang}
            images={images}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onAddImagesAndOpenResizer={handleAddImagesAndOpenResizer}
            onRemoveImage={handleRemoveImage}
            onClearAll={handleClearAll}
            onNavigate={navigate}
            onOpenPreset={handleOpenPreset}
            onOpenCompressTarget={handleOpenCompressTarget}
          />
        )}

        {route === 'image-resizer' && (
          <ImageResizerPage
            lang={lang}
            images={images}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onAddImages={handleAddImages}
            onRemoveImage={handleRemoveImage}
            onClearAll={handleClearAll}
            initialPreset={pendingPreset}
            onConsumeInitialPreset={() => setPendingPreset(null)}
          />
        )}

        {route === 'logo-resizer' && (
          <LogoStudioPage
            lang={lang}
            images={images}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onAddImages={handleAddImages}
            onRemoveImage={handleRemoveImage}
            onClearAll={handleClearAll}
          />
        )}

        {route === 'image-compressor' && (
          <ImageCompressorPage
            lang={lang}
            images={images}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onAddImages={handleAddImages}
            onRemoveImage={handleRemoveImage}
            onClearAll={handleClearAll}
            initialTargetKb={pendingCompressKb}
            onConsumeInitialTarget={() => setPendingCompressKb(null)}
          />
        )}

        {(route === 'image-to-jpg' || route === 'image-to-png' || route === 'image-to-pdf') && (
          <ConverterPage
            mode={route === 'image-to-jpg' ? 'jpg' : route === 'image-to-png' ? 'png' : 'pdf'}
            lang={lang}
            images={images}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onAddImages={handleAddImages}
            onRemoveImage={handleRemoveImage}
            onClearAll={handleClearAll}
            onMoveImage={handleMoveImage}
            onNavigate={navigate}
          />
        )}

        {route === 'about' && <AboutPage lang={lang} />}
        {route === 'privacy-policy' && <PrivacyPolicyPage lang={lang} />}
        {route === 'contact' && <ContactPage lang={lang} />}
      </main>

      <Footer onNavigate={navigate} lang={lang} />
    </div>
  );
}
