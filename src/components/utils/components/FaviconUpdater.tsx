import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { API_REMOTE_URL } from '../../services/apiRoutes';
import { resolveAssetUrl } from '../../services/resolveAssetUrl';
import { isOwnSite } from '../../services/ownSite';

interface Props {
  companyName?: string;
  companyLogo?: string;
  companyLogoDark?: string;
}

const FaviconUpdater = ({ companyName, companyLogo, companyLogoDark }: Props) => {
  const environment = useSelector((state: any) => state.settings?.data?.env);
  const [prefersDarkScheme, setPrefersDarkScheme] = useState(
    () => window.matchMedia?.('(prefers-color-scheme: dark)')?.matches ?? false,
  );

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!media?.addEventListener) return;

    const onChange = (event: MediaQueryListEvent) => setPrefersDarkScheme(event.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const slugify = (text: string) => {
      return text
        .toLowerCase()
        .replace(/[^\w\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-');
    };

    // The tab strip follows the OS/browser theme, not the app theme, so the
    // favicon variant is chosen by prefers-color-scheme. Each variant falls
    // back to the other when only one logo is uploaded.
    const activeLogo = prefersDarkScheme
      ? companyLogoDark || companyLogo
      : companyLogo || companyLogoDark;
    const logoFaviconUrl = resolveAssetUrl(activeLogo, environment);
    const api_remote_url =  API_REMOTE_URL  

    const dynamicFaviconUrl = companyName
      ? `${api_remote_url}/public/backend/${slugify(companyName)}.png`
      : '';
    // Before login there is no company to brand the tab with, so the bundled
    // CashBookBD icon stays — never another tenant's logo.
    // ?v= busts the browser's cached copy of the old "CB" icon at the same
    // path; bump it whenever public/favicon.ico changes (and in index.html).
    const fallbackFaviconUrl = '/favicon.ico?v=2';

    // A fresh <link> each time: Chrome often ignores an href change on the
    // tag it already has, and a stale second icon tag could win. index.html
    // declares no type, so the browser sniffs PNG/SVG/ICO by itself.
    const updateFavicon = (url: string) => {
      document.querySelectorAll("link[rel~='icon']").forEach((el) => el.remove());
      const link = document.createElement('link');
      link.rel = 'icon';
      link.href = url === fallbackFaviconUrl ? url : `${url}${url.includes('?') ? '&' : '?'}v=${Date.now()}`;
      document.head.appendChild(link);
    };

    // Try the uploaded logo, then the old /public/backend/<slug>.png, then the
    // CashBookBD mark; a candidate is used only once it has actually loaded,
    // so a missing file never leaves the tab blank.
    // CashBookBD's own sites (ownSite.ts) always wear its own mark.
    const candidates =
      isOwnSite()
        ? []
        : [logoFaviconUrl, dynamicFaviconUrl].filter(Boolean);
    // Probes are slow; when the logo arrives (or the branch changes) while one
    // is in flight, its late answer must not overwrite the newer choice. It
    // used to: a 404 on the slug probe landed after the logo and put the
    // CashBookBD mark back — the "wrong icon" the tab kept showing.
    let cancelled = false;
    const tryNext = (i: number) => {
      if (cancelled) return;
      if (i >= candidates.length) return updateFavicon(fallbackFaviconUrl);
      const img = new Image();
      img.onload = () => !cancelled && updateFavicon(candidates[i]);
      img.onerror = () => tryNext(i + 1);
      img.src = candidates[i];
    };
    tryNext(0);
    return () => {
      cancelled = true;
    };
  }, [companyName, companyLogo, companyLogoDark, environment, prefersDarkScheme]);

  return null; // This component doesn't render anything
};

export default FaviconUpdater;
