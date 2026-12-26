/**
 * Basic input sanitization for user-supplied strings:
 * - removes HTML tags (mitigates stored XSS if data is ever rendered unsafely)
 * - removes ASCII control characters (except newlines/tabs when allowed)
 * - trims surrounding whitespace
 */
export function sanitizeText(value: unknown, allowNewlines = false): unknown {
  if (typeof value !== 'string') {
    return value;
  }

  const withoutTags = value.replace(/<[^>]*>/g, '');
  const withoutControls = allowNewlines
    ? withoutTags.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    : withoutTags.replace(/[\u0000-\u001F\u007F]/g, '');

  return withoutControls.trim();
}

export function sanitizeEmail(value: unknown): unknown {
  if (typeof value !== 'string') {
    return value;
  }
  return value.trim().toLowerCase();
}
