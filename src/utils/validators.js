export const EMAIL_PATTERN = '[a-zA-Z0-9._%+\\-]+@[a-zA-Z0-9.\\-]+\\.[a-zA-Z]{2,}';

export function onlyDigits(value, maxLength) {
  const digits = String(value ?? '').replace(/\D/g, '');
  return typeof maxLength === 'number' ? digits.slice(0, maxLength) : digits;
}

export function sanitizePhone(value) {
  return onlyDigits(value, 10);
}

export function sanitizePincode(value) {
  return onlyDigits(value, 6);
}

// Allows English letters, Hindi Devanagari letters, spaces, dots, and hyphens (blocks digits & special symbols)
export function sanitizeName(value) {
  return String(value ?? '')
    .replace(/[^a-zA-Z\u0900-\u097F\s.\-]/g, '')
    .replace(/\s{2,}/g, ' ');
}

export function sanitizeEmail(value) {
  return String(value ?? '').replace(/\s+/g, '').toLowerCase();
}

export function isValidPhone(value) {
  return /^\d{10}$/.test(String(value ?? '').trim());
}

export function isValidPincode(value) {
  return /^\d{6}$/.test(String(value ?? '').trim());
}

export function isValidEmail(value) {
  return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(String(value ?? '').trim());
}

export function isValidName(value) {
  return String(value ?? '').trim().length >= 2;
}
