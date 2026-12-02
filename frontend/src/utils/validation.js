/**
 * Shared input sanitizers and regex validators for forms.
 */

export const NAME_REGEX = /^[a-zA-Z\u00C0-\u024F\s.'-]{3,}$/;
export const WA_PHONE_REGEX = /^(\+62|62|0)8[1-9][0-9]{7,12}$/;

/** Strip numeric digits from name inputs as user types. */
export function sanitizeNameInput(value = "") {
  return String(value).replace(/[0-9]/g, "");
}

/** Validate full name: min 3 chars, letters/spaces/punctuation only (no numbers). */
export function isValidName(value = "") {
  return NAME_REGEX.test(String(value).trim());
}

/** Allow only digits (and optional leading '+') for WhatsApp/phone inputs. */
export function sanitizePhoneInput(value = "") {
  return String(value).replace(/(?!^\+)[^\d]/g, "");
}

/** Validate Indonesian mobile/WhatsApp number format. Empty string is allowed when optional. */
export function isValidWhatsAppNumber(value = "", required = false) {
  const cleaned = String(value).trim();
  if (!cleaned) return !required;
  return WA_PHONE_REGEX.test(cleaned);
}
