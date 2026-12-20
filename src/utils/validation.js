export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const COUNTRY_CODES = [
  { code: '+91', iso: 'IN', label: 'India (+91)' },
  { code: '+1', iso: 'US', label: 'United States (+1)' },
  { code: '+44', iso: 'GB', label: 'United Kingdom (+44)' },
  { code: '+65', iso: 'SG', label: 'Singapore (+65)' },
  { code: '+971', iso: 'AE', label: 'UAE (+971)' },
];

export function validateName(value) {
  const trimmed = value.trim();
  if (!trimmed) return { valid: false, message: 'Required.' };
  if (trimmed.length < 2) return { valid: false, message: 'Enter at least 2 characters.' };
  if (!/^[a-zA-Z\s'-]+$/.test(trimmed)) {
    return { valid: false, message: 'Use letters only.' };
  }
  return { valid: true, message: '' };
}

export function validateEmailFormat(value) {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) return { valid: false, message: '' };
  if (!EMAIL_REGEX.test(trimmed)) {
    return { valid: false, message: 'Enter a valid email address.' };
  }
  return { valid: true, message: '' };
}

export function formatPhoneDigits(raw, countryCode) {
  const digits = raw.replace(/\D/g, '').slice(0, countryCode === '+91' ? 10 : 12);
  if (countryCode === '+91') {
    if (digits.length > 5) return `${digits.slice(0, 5)} ${digits.slice(5)}`;
    return digits;
  }
  if (digits.length > 6) return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
  if (digits.length > 3) return `${digits.slice(0, 3)} ${digits.slice(3)}`;
  return digits;
}

export function validateMobileFormat(raw, countryCode) {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return { valid: false, message: '' };
  if (countryCode === '+91') {
    if (!/^[6-9]\d{9}$/.test(digits)) {
      return { valid: false, message: 'Enter a valid 10-digit Indian mobile number.' };
    }
    return { valid: true, message: '' };
  }
  if (digits.length < 7 || digits.length > 12) {
    return { valid: false, message: 'Enter a valid mobile number.' };
  }
  return { valid: true, message: '' };
}

// Local mock availability check (swap with real API fetch in production)
const RESERVED_DEMO_EMAILS = new Set(['taken@wearenoid.com', 'admin@noid.com']);
const RESERVED_DEMO_PHONES = new Set(['+919999999999']);

export async function checkEmailAvailability(email) {
  await new Promise((resolve) => setTimeout(resolve, 420));
  if (RESERVED_DEMO_EMAILS.has(email.trim().toLowerCase())) {
    return { available: false, message: 'This email is already registered.' };
  }
  return { available: true, message: 'Email address is available.' };
}

export async function checkMobileAvailability(fullPhone) {
  await new Promise((resolve) => setTimeout(resolve, 420));
  const normalized = fullPhone.replace(/\s+/g, '');
  if (RESERVED_DEMO_PHONES.has(normalized)) {
    return { available: false, message: 'This mobile number is already linked.' };
  }
  return { available: true, message: 'Mobile number is available.' };
}
