import { sanitizeEmail, sanitizeText } from './sanitize.util';

describe('sanitize util', () => {
  it('strips HTML tags and trims text', () => {
    expect(sanitizeText('  <b>Hello</b> <script>alert(1)</script>World  ')).toBe(
      'Hello alert(1)World',
    );
  });

  it('removes control characters while optionally preserving newlines', () => {
    expect(sanitizeText('line1\u0000\nline2')).toBe('line1line2');
    expect(sanitizeText('line1\u0000\nline2', true)).toBe('line1\nline2');
  });

  it('returns non-string values unchanged', () => {
    expect(sanitizeText(123)).toBe(123);
    expect(sanitizeEmail(null)).toBeNull();
  });

  it('trims and lowercases emails', () => {
    expect(sanitizeEmail('  User@Example.COM  ')).toBe('user@example.com');
  });
});
