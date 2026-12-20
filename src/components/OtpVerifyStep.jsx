import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, CheckCircle2, Loader2, RefreshCw } from 'lucide-react';

const CODE_LENGTH = 6;

export default function OtpVerifyStep({ email, firstName, onBack, onVerified, onFocusChange }) {
  const [digits, setDigits] = useState(Array(CODE_LENGTH).fill(''));
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [cooldown, setCooldown] = useState(28);
  const inputsRef = useRef([]);

  useEffect(() => {
    inputsRef.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleChange = (index, rawValue) => {
    const clean = rawValue.replace(/\D/g, '');
    if (!clean) {
      const next = [...digits];
      next[index] = '';
      setDigits(next);
      setError('');
      return;
    }

    if (clean.length > 1) {
      const spread = clean.slice(0, CODE_LENGTH).split('');
      const next = Array(CODE_LENGTH).fill('');
      spread.forEach((ch, idx) => {
        next[idx] = ch;
      });
      setDigits(next);
      setError('');
      const focusIdx = Math.min(spread.length, CODE_LENGTH - 1);
      inputsRef.current[focusIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = clean;
    setDigits(next);
    setError('');
    if (index < CODE_LENGTH - 1) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputsRef.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < CODE_LENGTH - 1) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const code = digits.join('');
    if (code.length < CODE_LENGTH) {
      setError('Enter all 6 digits from your email.');
      return;
    }
    setVerifying(true);
    setError('');
    await new Promise((resolve) => setTimeout(resolve, 850));
    setVerifying(false);
    onVerified?.(code);
  };

  const handleResend = () => {
    if (cooldown > 0) return;
    setCooldown(30);
    setError('');
  };

  const isComplete = digits.every(Boolean);

  return (
    <form className="otp-form" onSubmit={handleSubmit} noValidate>
      <div className="otp-kicker-row">
        <span className="kicker-dot" aria-hidden="true" />
        <span className="form-kicker">VERIFICATION</span>
      </div>

      <h1 className="form-title">
        Check your email<span className="title-dot">.</span>
      </h1>
      <p className="form-subtitle">
        We sent a six-digit code to <strong className="text-highlight">{email}</strong>.
        {firstName ? ` Almost inside orbit, ${firstName}.` : ''}
      </p>

      <div className="otp-grid" role="group" aria-label="Six-digit verification code">
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(el) => {
              inputsRef.current[index] = el;
            }}
            type="text"
            inputMode="numeric"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            maxLength={6}
            value={digit}
            aria-label={`Digit ${index + 1} of ${CODE_LENGTH}`}
            className={`otp-cell ${digit ? 'is-filled' : ''} ${error ? 'is-error' : ''}`}
            onChange={(e) => handleChange(index, e.target.value)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            onFocus={() => onFocusChange?.('otp')}
            onBlur={() => onFocusChange?.(null)}
          />
        ))}
      </div>

      {error ? (
        <p className="field-status is-error" role="alert">
          {error}
        </p>
      ) : (
        <p className="field-helper">
          Enter any 6 digits to preview the post-verification transition.
        </p>
      )}

      <button type="submit" className="btn-submit" disabled={verifying || !isComplete}>
        {verifying ? (
          <>
            <Loader2 size={17} className="spin" aria-hidden="true" />
            <span>VERIFYING CODE...</span>
          </>
        ) : (
          <>
            <span>VERIFY &amp; CONTINUE</span>
            <ArrowUpRight size={17} strokeWidth={2.2} aria-hidden="true" />
          </>
        )}
      </button>

      <div className="otp-actions">
        <button type="button" className="link-ghost" onClick={onBack}>
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Edit details</span>
        </button>

        <button
          type="button"
          className="link-ghost"
          onClick={handleResend}
          disabled={cooldown > 0}
        >
          <RefreshCw size={13} aria-hidden="true" />
          <span>{cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}</span>
        </button>
      </div>
    </form>
  );
}

export function VerifiedState({ firstName, email, onReset }) {
  return (
    <div className="verified-state" role="status" aria-live="polite">
      <div className="verified-icon-wrap" aria-hidden="true">
        <CheckCircle2 size={32} strokeWidth={2} />
      </div>
      <div className="otp-kicker-row">
        <span className="kicker-dot is-emerald" aria-hidden="true" />
        <span className="form-kicker is-emerald">IDENTITY VERIFIED</span>
      </div>
      <h1 className="form-title">
        Welcome aboard<span className="title-dot is-emerald">.</span>
      </h1>
      <p className="form-subtitle">
        {firstName ? `${firstName}, ` : ''}
        <strong className="text-highlight">{email}</strong> is verified in NOID Orbit. Next step:
        set your account password to claim your node.
      </p>
      <div className="verified-telemetry">
        <div>
          <span className="vt-label">STATUS</span>
          <span className="vt-val is-emerald">ONLINE</span>
        </div>
        <div>
          <span className="vt-label">CHANNEL</span>
          <span className="vt-val">ORBIT</span>
        </div>
        <div>
          <span className="vt-label">STEP</span>
          <span className="vt-val">02 / 02</span>
        </div>
      </div>
      <button type="button" className="btn-submit is-emerald" onClick={onReset}>
        <span>RESTART PREVIEW</span>
        <ArrowUpRight size={17} strokeWidth={2.2} aria-hidden="true" />
      </button>
    </div>
  );
}
