import { useEffect, useRef } from 'react';
import { getLanguage } from '../i18n/index.js';

const READY = '__claimCrmRecaptchaReady';
let scriptPromise;

// Loads Google's script once. Its text language is fixed when it loads (the page language at that moment).
function loadScript() {
  if (window.grecaptcha?.render) return Promise.resolve(window.grecaptcha);
  scriptPromise ??= new Promise((resolve, reject) => {
    window[READY] = () => resolve(window.grecaptcha);
    const script = document.createElement('script');
    script.src = `https://www.google.com/recaptcha/api.js?render=explicit&onload=${READY}&hl=${getLanguage()}`;
    script.async = true;
    script.onerror = () => { scriptPromise = undefined; reject(new Error('CAPTCHA_LOAD_FAILED')); };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

// Google reCAPTCHA v2 "I'm not a robot" check (NFR-03). Calls onToken with a token, or '' when it expires or fails.
// Changing resetKey renders a fresh check (a token can be used only once).
export default function Recaptcha({ siteKey, onToken, onLoadError, resetKey }) {
  const host = useRef(null);
  const callbacks = useRef({ onToken, onLoadError });
  callbacks.current = { onToken, onLoadError };

  useEffect(() => {
    if (!siteKey || !host.current) return undefined;
    let cancelled = false;
    const box = document.createElement('div'); // a fresh element each time: Google renders only once per element
    host.current.appendChild(box);
    loadScript().then((grecaptcha) => {
      if (cancelled) return;
      grecaptcha.render(box, {
        sitekey: siteKey,
        theme: 'light',
        // The normal widget is 304px wide; on narrow phones use the compact one so it is not cut off.
        size: host.current.clientWidth < 304 ? 'compact' : 'normal',
        callback: (token) => callbacks.current.onToken(token),
        'expired-callback': () => callbacks.current.onToken(''),
        'error-callback': () => callbacks.current.onToken(''),
      });
    }).catch(() => callbacks.current.onLoadError?.());
    return () => {
      cancelled = true;
      box.remove();
    };
  }, [siteKey, resetKey]);

  return <div ref={host} className="min-h-[78px] w-full" />;
}
