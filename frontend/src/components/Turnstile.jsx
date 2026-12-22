import { useEffect, useRef } from 'react';
import { getLanguage } from '../i18n/index.js';

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let scriptPromise;

function loadScript() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  scriptPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve(window.turnstile);
    script.onerror = () => { scriptPromise = undefined; reject(new Error('CAPTCHA_LOAD_FAILED')); };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

// Cloudflare Turnstile spam check (NFR-03). Calls onToken with a token, or '' when it expires or fails.
// Changing resetKey renders a fresh check (a token can be used only once).
export default function Turnstile({ siteKey, onToken, onLoadError, resetKey }) {
  const box = useRef(null);
  const callbacks = useRef({ onToken, onLoadError });
  callbacks.current = { onToken, onLoadError };

  useEffect(() => {
    if (!siteKey) return undefined;
    let widgetId;
    let cancelled = false;
    loadScript().then((turnstile) => {
      if (cancelled || !box.current) return;
      widgetId = turnstile.render(box.current, {
        sitekey: siteKey,
        theme: 'light',
        language: getLanguage(), // widget text in the page language when it is drawn
        // The normal widget is 300px wide; on narrow phones use the compact 150px one so it is not cut off.
        size: box.current.clientWidth < 300 ? 'compact' : 'normal',
        callback: (token) => callbacks.current.onToken(token),
        'expired-callback': () => callbacks.current.onToken(''),
        'error-callback': () => callbacks.current.onToken(''),
      });
    }).catch(() => callbacks.current.onLoadError?.());
    return () => {
      cancelled = true;
      if (widgetId !== undefined) window.turnstile?.remove(widgetId);
    };
  }, [siteKey, resetKey]);

  return <div ref={box} className="min-h-[65px] w-full" />;
}
