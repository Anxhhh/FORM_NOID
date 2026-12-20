import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Loader2,
  Mail,
} from 'lucide-react';
import noidWordmark from './assets/noid-wordmark.png';
import noidLogo from './assets/noid-logo.webp';
import OrbitBackground from './components/OrbitBackground';
import TurnstileSlot from './components/TurnstileSlot';
import OtpVerifyStep, { VerifiedState } from './components/OtpVerifyStep';
import {
  COUNTRY_CODES,
  checkEmailAvailability,
  checkMobileAvailability,
  formatPhoneDigits,
  validateEmailFormat,
  validateMobileFormat,
  validateName,
} from './utils/validation';

const TURNSTILE_CONFIGURED = Boolean(import.meta.env.VITE_TURNSTILE_SITE_KEY);

export default function App() {
  const uid = useId();

  // Auth flow state: 'form' | 'submitting' | 'verify' | 'success' | 'signin'
  const [phase, setPhase] = useState('form');
  const [focusedField, setFocusedField] = useState(null);

  // Create account fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [mobile, setMobile] = useState('');
  const [signInEmail, setSignInEmail] = useState('');
  const [signInSent, setSignInSent] = useState(false);

  // Touched / availability tracking
  const [touched, setTouched] = useState({});
  const [emailAvail, setEmailAvail] = useState({ state: 'idle', message: '' }); // idle | checking | available | taken
  const [mobileAvail, setMobileAvail] = useState({ state: 'idle', message: '' });
  const [turnstileStatus, setTurnstileStatus] = useState(
    TURNSTILE_CONFIGURED ? 'pending' : 'complete'
  );
  const [turnstileToken, setTurnstileToken] = useState(null);
  const [submitError, setSubmitError] = useState('');

  const firstNameCheck = useMemo(() => validateName(firstName), [firstName]);
  const lastNameCheck = useMemo(() => validateName(lastName), [lastName]);
  const emailFormatCheck = useMemo(() => validateEmailFormat(email), [email]);
  const mobileFormatCheck = useMemo(
    () => validateMobileFormat(mobile, countryCode),
    [mobile, countryCode]
  );

  // Debounced async email availability check
  useEffect(() => {
    if (!emailFormatCheck.valid) {
      setEmailAvail({ state: 'idle', message: '' });
      return undefined;
    }
    let active = true;
    setEmailAvail({ state: 'checking', message: 'Checking availability...' });
    const timer = setTimeout(async () => {
      const res = await checkEmailAvailability(email);
      if (!active) return;
      setEmailAvail({
        state: res.available ? 'available' : 'taken',
        message: res.message,
      });
    }, 360);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [email, emailFormatCheck.valid]);

  // Debounced async mobile availability check
  useEffect(() => {
    if (!mobileFormatCheck.valid) {
      setMobileAvail({ state: 'idle', message: '' });
      return undefined;
    }
    let active = true;
    setMobileAvail({ state: 'checking', message: 'Checking availability...' });
    const full = `${countryCode}${mobile.replace(/\s+/g, '')}`;
    const timer = setTimeout(async () => {
      const res = await checkMobileAvailability(full);
      if (!active) return;
      setMobileAvail({
        state: res.available ? 'available' : 'taken',
        message: res.message,
      });
    }, 360);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [mobile, countryCode, mobileFormatCheck.valid]);

  const validFields = useMemo(
    () => [
      firstNameCheck.valid,
      lastNameCheck.valid,
      emailFormatCheck.valid && emailAvail.state === 'available',
      mobileFormatCheck.valid && mobileAvail.state === 'available',
    ],
    [
      firstNameCheck.valid,
      lastNameCheck.valid,
      emailFormatCheck.valid,
      emailAvail.state,
      mobileFormatCheck.valid,
      mobileAvail.state,
    ]
  );

  const completedCount = validFields.filter(Boolean).length;
  const progress = completedCount / 4;

  const sceneState = useMemo(
    () => ({
      progress,
      validFields,
      focusedField,
      phase,
    }),
    [progress, validFields, focusedField, phase]
  );

  const handleTurnstileVerify = useCallback((token) => {
    setTurnstileToken(token);
    setTurnstileStatus(token ? 'complete' : 'pending');
    if (token) setSubmitError('');
  }, []);

  const handlePreviewTurnstileToggle = useCallback(() => {
    setTurnstileStatus((prev) => (prev === 'complete' ? 'pending' : 'complete'));
    setSubmitError('');
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTouched({ firstName: true, lastName: true, email: true, mobile: true });
    setSubmitError('');

    if (!firstNameCheck.valid || !lastNameCheck.valid) {
      setSubmitError('Please enter your first and last name.');
      return;
    }
    if (!emailFormatCheck.valid || emailAvail.state === 'taken') {
      setSubmitError(
        emailAvail.state === 'taken'
          ? emailAvail.message
          : 'Please enter a valid, available email address.'
      );
      return;
    }
    if (!mobileFormatCheck.valid || mobileAvail.state === 'taken') {
      setSubmitError(
        mobileAvail.state === 'taken'
          ? mobileAvail.message
          : 'Please enter a valid, available mobile number.'
      );
      return;
    }
    if (emailAvail.state === 'checking' || mobileAvail.state === 'checking') {
      setSubmitError('Still checking availability. Try again in a moment.');
      return;
    }
    if (TURNSTILE_CONFIGURED && !turnstileToken) {
      setSubmitError('Please complete the Cloudflare security check.');
      return;
    }

    setPhase('submitting');
    await new Promise((resolve) => setTimeout(resolve, 950));
    setPhase('verify');
  };

  const handleSignInSubmit = async (e) => {
    e.preventDefault();
    if (!validateEmailFormat(signInEmail).valid) {
      setSubmitError('Enter a valid email address to continue.');
      return;
    }
    setSubmitError('');
    setPhase('submitting');
    await new Promise((resolve) => setTimeout(resolve, 750));
    setSignInSent(true);
    setPhase('signin');
  };

  const handleReset = () => {
    setPhase('form');
    setFirstName('');
    setLastName('');
    setEmail('');
    setMobile('');
    setTouched({});
    setEmailAvail({ state: 'idle', message: '' });
    setMobileAvail({ state: 'idle', message: '' });
    setSubmitError('');
    setSignInSent(false);
  };

  const showFirstNameErr = touched.firstName && !firstNameCheck.valid;
  const showLastNameErr = touched.lastName && !lastNameCheck.valid;
  const showEmailErr =
    (touched.email && (!emailFormatCheck.valid || emailAvail.state === 'taken')) ||
    emailAvail.state === 'taken';
  const showMobileErr =
    (touched.mobile && (!mobileFormatCheck.valid || mobileAvail.state === 'taken')) ||
    mobileAvail.state === 'taken';

  const headerTag =
    phase === 'signin'
      ? 'ORBIT / SIGN IN'
      : phase === 'verify'
        ? 'ORBIT / VERIFY'
        : phase === 'success'
          ? 'ORBIT / ONLINE'
          : 'ORBIT / CREATE ACCOUNT';

  return (
    <div className="auth-shell">
      <OrbitBackground sceneState={sceneState} />

      <main className="auth-layout">
        {/* Desktop Spatial Orbit Showcase */}
        <section className="orbit-showcase" aria-label="NOID Orbit identity showcase">
          <div className="showcase-top">
            <img src={noidLogo} alt="NOID Orbit" className="showcase-orbit-pill" />
            <span className="status-pill">
              <span className={`status-dot ${phase === 'success' ? 'is-emerald' : ''}`} />
              <span>{phase === 'success' ? 'NODE VERIFIED' : 'ECLIPSE NODE · ONLINE'}</span>
            </span>
          </div>

          <div className="showcase-bottom">
            <div className="showcase-emblem-row">
              <img src={noidLogo} alt="NOID Orbit" className="showcase-orbit-mark" />
              <div className="showcase-orbit-meta">
                <span className="meta-mono">GATEWAY // 01</span>
                <span className="meta-title">IDENTITY BEYOND REALITY</span>
              </div>
            </div>

            <p className="showcase-lead">
              One persistent node for your profile, signal, portfolio, and storefront inside NOID
              Orbit.
            </p>

            <div className="orbital-sync-bar" aria-label="Form completion progress">
              <div className="sync-header">
                <span className="meta-mono">ORBITAL SYNC</span>
                <span className="meta-mono sync-count">
                  {phase === 'success'
                    ? '04 / 04 LOCKED'
                    : `0${completedCount} / 04`}
                </span>
              </div>
              <div className="sync-segments">
                {['NAME', 'SURNAME', 'EMAIL', 'MOBILE'].map((label, idx) => {
                  const locked = validFields[idx] || phase === 'success';
                  return (
                    <div key={label} className={`sync-seg ${locked ? 'is-active' : ''} ${phase === 'success' ? 'is-emerald' : ''}`}>
                      <span className="sync-seg-track" />
                      <span className="sync-seg-label">{label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Glassmorphic Auth Card Column */}
        <section className="auth-card-column">
          <div className={`auth-card ${phase === 'success' ? 'is-verified' : ''}`}>
            {/* Glowing Top Crimson Rail */}
            <div className="card-top-rail" aria-hidden="true">
              <div
                className={`card-rail-progress ${phase === 'success' ? 'is-emerald' : ''}`}
                style={{ width: `${phase === 'verify' || phase === 'success' ? 100 : Math.max(12, progress * 100)}%` }}
              />
            </div>

            {/* Card Header */}
            <header className="card-header">
              <a
                href="#top"
                className="brand-link"
                onClick={(e) => {
                  e.preventDefault();
                  handleReset();
                }}
                aria-label="NOID Home"
              >
                <img src={noidWordmark} alt="NOID." className="brand-wordmark" />
              </a>
              <span className="header-tag">{headerTag}</span>
            </header>

            <div className="card-divider" />

            {/* Card Body */}
            <div className="card-body">
              {phase === 'verify' ? (
                <OtpVerifyStep
                  email={email}
                  firstName={firstName}
                  onBack={() => setPhase('form')}
                  onVerified={() => setPhase('success')}
                  onFocusChange={setFocusedField}
                />
              ) : phase === 'success' ? (
                <VerifiedState firstName={firstName} email={email} onReset={handleReset} />
              ) : phase === 'signin' ? (
                <form className="auth-form" onSubmit={handleSignInSubmit} noValidate>
                  <div className="otp-kicker-row">
                    <span className="kicker-dot" aria-hidden="true" />
                    <span className="form-kicker">WELCOME BACK</span>
                  </div>
                  <h1 className="form-title">
                    Sign in to Orbit<span className="title-dot">.</span>
                  </h1>
                  <p className="form-subtitle">
                    Enter your registered email and we&apos;ll send a one-time access link.
                  </p>

                  {signInSent ? (
                    <div className="inline-banner is-success" role="status">
                      <Check size={16} aria-hidden="true" />
                      <span>
                        If an account exists for <strong>{signInEmail}</strong>, a sign-in link is on
                        its way.
                      </span>
                    </div>
                  ) : (
                    <div className="field-group">
                      <label htmlFor={`${uid}-signin-email`} className="field-label">
                        Email address
                      </label>
                      <div className={`input-shell ${focusedField === 'signIn' ? 'is-focused' : ''}`}>
                        <Mail size={16} className="input-icon" aria-hidden="true" />
                        <input
                          id={`${uid}-signin-email`}
                          type="email"
                          inputMode="email"
                          autoComplete="email"
                          placeholder="name@example.com"
                          value={signInEmail}
                          onChange={(e) => {
                            setSignInEmail(e.target.value);
                            setSubmitError('');
                          }}
                          onFocus={() => setFocusedField('signIn')}
                          onBlur={() => setFocusedField(null)}
                          className="field-input has-icon"
                        />
                      </div>
                    </div>
                  )}

                  {submitError ? (
                    <div className="inline-banner is-error" role="alert">
                      <AlertCircle size={15} aria-hidden="true" />
                      <span>{submitError}</span>
                    </div>
                  ) : null}

                  {!signInSent ? (
                    <button type="submit" className="btn-submit">
                      <span>SEND ACCESS LINK</span>
                      <ArrowUpRight size={17} strokeWidth={2.2} aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn-submit"
                      onClick={() => {
                        setSignInSent(false);
                        setSignInEmail('');
                      }}
                    >
                      <span>USE ANOTHER EMAIL</span>
                      <ArrowUpRight size={17} strokeWidth={2.2} aria-hidden="true" />
                    </button>
                  )}

                  <p className="switch-row">
                    New to NOID?{' '}
                    <button
                      type="button"
                      className="switch-link"
                      onClick={() => {
                        setSubmitError('');
                        setSignInSent(false);
                        setPhase('form');
                      }}
                    >
                      <span>Create account</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  </p>
                </form>
              ) : (
                <form className="auth-form" onSubmit={handleSubmit} noValidate>
                  <div className="otp-kicker-row">
                    <span className="kicker-dot" aria-hidden="true" />
                    <span className="form-kicker">GET STARTED</span>
                    <span className="mobile-sync-pill" aria-hidden="true">
                      {completedCount}/4
                    </span>
                  </div>

                  <h1 className="form-title">
                    Create your account<span className="title-dot">.</span>
                  </h1>
                  <p className="form-subtitle">
                    Enter your details. We&apos;ll send a verification code to your email.
                  </p>

                  {/* Name Row */}
                  <div className="field-row-2">
                    <div className="field-group">
                      <label htmlFor={`${uid}-first`} className="field-label">
                        First name
                      </label>
                      <div
                        className={`input-shell ${focusedField === 'firstName' ? 'is-focused' : ''} ${showFirstNameErr ? 'is-error' : ''} ${firstNameCheck.valid ? 'is-valid' : ''}`}
                      >
                        <input
                          id={`${uid}-first`}
                          name="firstName"
                          type="text"
                          autoComplete="given-name"
                          placeholder="First name"
                          value={firstName}
                          aria-invalid={showFirstNameErr}
                          onChange={(e) => {
                            setFirstName(e.target.value);
                            setSubmitError('');
                          }}
                          onFocus={() => setFocusedField('firstName')}
                          onBlur={() => {
                            setFocusedField(null);
                            setTouched((prev) => ({ ...prev, firstName: true }));
                          }}
                          className="field-input"
                        />
                        {firstNameCheck.valid ? (
                          <span className="input-check" aria-hidden="true">
                            <Check size={14} strokeWidth={2.5} />
                          </span>
                        ) : null}
                      </div>
                      {showFirstNameErr ? (
                        <p className="field-status is-error">{firstNameCheck.message}</p>
                      ) : null}
                    </div>

                    <div className="field-group">
                      <label htmlFor={`${uid}-last`} className="field-label">
                        Last name
                      </label>
                      <div
                        className={`input-shell ${focusedField === 'lastName' ? 'is-focused' : ''} ${showLastNameErr ? 'is-error' : ''} ${lastNameCheck.valid ? 'is-valid' : ''}`}
                      >
                        <input
                          id={`${uid}-last`}
                          name="lastName"
                          type="text"
                          autoComplete="family-name"
                          placeholder="Last name"
                          value={lastName}
                          aria-invalid={showLastNameErr}
                          onChange={(e) => {
                            setLastName(e.target.value);
                            setSubmitError('');
                          }}
                          onFocus={() => setFocusedField('lastName')}
                          onBlur={() => {
                            setFocusedField(null);
                            setTouched((prev) => ({ ...prev, lastName: true }));
                          }}
                          className="field-input"
                        />
                        {lastNameCheck.valid ? (
                          <span className="input-check" aria-hidden="true">
                            <Check size={14} strokeWidth={2.5} />
                          </span>
                        ) : null}
                      </div>
                      {showLastNameErr ? (
                        <p className="field-status is-error">{lastNameCheck.message}</p>
                      ) : null}
                    </div>
                  </div>

                  {/* Email Address */}
                  <div className="field-group">
                    <label htmlFor={`${uid}-email`} className="field-label">
                      Email address
                    </label>
                    <div
                      className={`input-shell ${focusedField === 'email' ? 'is-focused' : ''} ${showEmailErr ? 'is-error' : ''} ${emailAvail.state === 'available' ? 'is-valid' : ''}`}
                    >
                      <input
                        id={`${uid}-email`}
                        name="email"
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        placeholder="name@example.com"
                        value={email}
                        aria-invalid={showEmailErr}
                        aria-describedby={`${uid}-email-help`}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          setSubmitError('');
                        }}
                        onFocus={() => setFocusedField('email')}
                        onBlur={() => {
                          setFocusedField(null);
                          if (email) setTouched((prev) => ({ ...prev, email: true }));
                        }}
                        className="field-input"
                      />
                      {emailAvail.state === 'checking' ? (
                        <Loader2 size={15} className="input-spinner spin" aria-hidden="true" />
                      ) : emailAvail.state === 'available' ? (
                        <span className="input-check" aria-hidden="true">
                          <Check size={14} strokeWidth={2.5} />
                        </span>
                      ) : null}
                    </div>
                    <p
                      id={`${uid}-email-help`}
                      aria-live="polite"
                      className={`field-status ${
                        showEmailErr
                          ? 'is-error'
                          : emailAvail.state === 'available'
                            ? 'is-available'
                            : 'is-muted'
                      }`}
                    >
                      {showEmailErr
                        ? emailAvail.state === 'taken'
                          ? emailAvail.message
                          : emailFormatCheck.message || 'Enter a valid email address.'
                        : emailAvail.state !== 'idle'
                          ? emailAvail.message
                          : "We'll check whether this email is available."}
                    </p>
                  </div>

                  {/* Mobile Number */}
                  <div className="field-group">
                    <label htmlFor={`${uid}-mobile`} className="field-label">
                      Mobile number
                    </label>
                    <div
                      className={`input-shell has-prefix ${focusedField === 'mobile' ? 'is-focused' : ''} ${showMobileErr ? 'is-error' : ''} ${mobileAvail.state === 'available' ? 'is-valid' : ''}`}
                    >
                      <div className="country-select-wrap">
                        <span className="country-select-display" aria-hidden="true">
                          <span>{countryCode}</span>
                          <ChevronDown size={13} className="select-chevron" />
                        </span>
                        <select
                          aria-label="Country calling code"
                          value={countryCode}
                          onChange={(e) => {
                            const nextCode = e.target.value;
                            setCountryCode(nextCode);
                            setMobile((prev) => formatPhoneDigits(prev, nextCode));
                          }}
                          className="country-select-native"
                        >
                          {COUNTRY_CODES.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <span className="prefix-divider" aria-hidden="true" />
                      <input
                        id={`${uid}-mobile`}
                        name="mobile"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel-national"
                        placeholder={countryCode === '+91' ? '98765 43210' : '555 019 2834'}
                        value={mobile}
                        aria-invalid={showMobileErr}
                        aria-describedby={`${uid}-mobile-help`}
                        onChange={(e) => {
                          setMobile(formatPhoneDigits(e.target.value, countryCode));
                          setSubmitError('');
                        }}
                        onFocus={() => setFocusedField('mobile')}
                        onBlur={() => {
                          setFocusedField(null);
                          if (mobile) setTouched((prev) => ({ ...prev, mobile: true }));
                        }}
                        className="field-input"
                      />
                      {mobileAvail.state === 'checking' ? (
                        <Loader2 size={15} className="input-spinner spin" aria-hidden="true" />
                      ) : mobileAvail.state === 'available' ? (
                        <span className="input-check" aria-hidden="true">
                          <Check size={14} strokeWidth={2.5} />
                        </span>
                      ) : null}
                    </div>
                    <p
                      id={`${uid}-mobile-help`}
                      aria-live="polite"
                      className={`field-status ${
                        showMobileErr
                          ? 'is-error'
                          : mobileAvail.state === 'available'
                            ? 'is-available'
                            : 'is-muted'
                      }`}
                    >
                      {showMobileErr
                        ? mobileAvail.state === 'taken'
                          ? mobileAvail.message
                          : mobileFormatCheck.message || 'Enter a valid mobile number.'
                        : mobileAvail.state !== 'idle'
                          ? mobileAvail.message
                          : 'Enter your mobile number to check availability.'}
                    </p>
                  </div>

                  <p className="verification-note">
                    We&apos;ll email you a six-digit code. You&apos;ll create your password after
                    verification.
                  </p>

                  {/* Cloudflare Turnstile Integration Slot */}
                  <TurnstileSlot
                    status={turnstileStatus}
                    onVerify={handleTurnstileVerify}
                    onPreviewToggle={handlePreviewTurnstileToggle}
                  />

                  {submitError ? (
                    <div className="inline-banner is-error" role="alert">
                      <AlertCircle size={15} aria-hidden="true" />
                      <span>{submitError}</span>
                    </div>
                  ) : null}

                  <button
                    type="submit"
                    className="btn-submit"
                    disabled={phase === 'submitting'}
                  >
                    {phase === 'submitting' ? (
                      <>
                        <Loader2 size={17} className="spin" aria-hidden="true" />
                        <span>SENDING CODE...</span>
                      </>
                    ) : (
                      <>
                        <span>SEND VERIFICATION CODE</span>
                        <ArrowUpRight size={17} strokeWidth={2.2} aria-hidden="true" />
                      </>
                    )}
                  </button>

                  <p className="switch-row">
                    Already have an account?{' '}
                    <button
                      type="button"
                      className="switch-link"
                      onClick={() => {
                        setSubmitError('');
                        setPhase('signin');
                      }}
                    >
                      <span>Sign in</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  </p>
                </form>
              )}
            </div>

            {/* Card Footer */}
            <footer className="card-footer">
              <span>© 2026 NOID®. ALL RIGHTS RESERVED.</span>
              <span className="footer-tagline">IDENTITY BEYOND REALITY</span>
            </footer>
          </div>
        </section>
      </main>
    </div>
  );
}
