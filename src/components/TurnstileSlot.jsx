import { useEffect, useRef } from 'react';
import { Shield, ShieldCheck } from 'lucide-react';

const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || '';

/**
 * Renders the real Cloudflare Turnstile widget when VITE_TURNSTILE_SITE_KEY is set.
 * When no site key is configured (local design preview), renders a clearly labeled
 * UI integration slot matching the NOID design system so developers can preview
 * layout and states without bypassing or spoofing any real CAPTCHA check.
 */
export default function TurnstileSlot({ status, onVerify, onPreviewToggle }) {
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);

  useEffect(() => {
    if (!SITE_KEY || !containerRef.current) return undefined;

    let cancelled = false;
    const renderWidget = () => {
      if (cancelled || !window.turnstile || !containerRef.current) return;
      if (widgetIdRef.current !== null) return;
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: SITE_KEY,
        theme: 'dark',
        callback: (token) => onVerify?.(token),
        'expired-callback': () => onVerify?.(null),
        'error-callback': () => onVerify?.(null),
      });
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      const existing = document.querySelector('script[data-turnstile-script]');
      if (!existing) {
        const script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        script.dataset.turnstileScript = 'true';
        script.onload = renderWidget;
        document.head.appendChild(script);
      } else {
        existing.addEventListener('load', renderWidget, { once: true });
      }
    }

    return () => {
      cancelled = true;
      if (widgetIdRef.current !== null && window.turnstile?.remove) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [onVerify]);

  if (SITE_KEY) {
    return (
      <div className="turnstile-wrapper">
        <div ref={containerRef} className="turnstile-real-mount" />
      </div>
    );
  }

  const isComplete = status === 'complete';

  return (
    <div className="turnstile-wrapper">
      <div
        className={`turnstile-slot ${isComplete ? 'is-complete' : ''}`}
        role="group"
        aria-label="Cloudflare Turnstile integration slot"
      >
        <button
          type="button"
          className="turnstile-preview-btn"
          onClick={onPreviewToggle}
          aria-pressed={isComplete}
        >
          <span className={`turnstile-check-orb ${isComplete ? 'is-complete' : ''}`} aria-hidden="true">
            {isComplete ? <ShieldCheck size={16} strokeWidth={2.4} /> : <Shield size={15} strokeWidth={2} />}
          </span>
          <span className="turnstile-copy">
            <span className="turnstile-status-text">
              {isComplete ? 'Turnstile UI: Verified state' : 'Click to preview Turnstile state'}
            </span>
            <span className="turnstile-subtext">
              Set <code>VITE_TURNSTILE_SITE_KEY</code> for live verification
            </span>
          </span>
        </button>

        <div className="turnstile-meta" aria-hidden="true">
          <span className="turnstile-badge">PREVIEW</span>
          <span className="turnstile-cf-label">CLOUDFLARE</span>
        </div>
      </div>

      <p className={`turnstile-helper ${isComplete ? 'is-complete' : ''}`}>
        {isComplete
          ? 'Preview ready. Live Cloudflare Turnstile mounts automatically in production.'
          : 'Security verification slot powered by Cloudflare Turnstile.'}
      </p>
    </div>
  );
}
