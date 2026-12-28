import { detectImageMimeFromBytes } from './image-upload.options';

describe('detectImageMimeFromBytes', () => {
  it('detects JPEG magic bytes', () => {
    const buf = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
    ]);
    expect(detectImageMimeFromBytes(buf)).toBe('image/jpeg');
  });

  it('detects PNG magic bytes', () => {
    const buf = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    expect(detectImageMimeFromBytes(buf)).toBe('image/png');
  });

  it('detects GIF89a magic bytes', () => {
    const buf = Buffer.from('GIF89a\x01\x00\x01\x00\x00\x00', 'ascii');
    expect(detectImageMimeFromBytes(buf)).toBe('image/gif');
  });

  it('detects WebP magic bytes', () => {
    const buf = Buffer.concat([
      Buffer.from('RIFF', 'ascii'),
      Buffer.alloc(4),
      Buffer.from('WEBP', 'ascii'),
    ]);
    expect(detectImageMimeFromBytes(buf)).toBe('image/webp');
  });

  it('returns null for short buffers or non-image content', () => {
    expect(detectImageMimeFromBytes(Buffer.from('tiny'))).toBeNull();
    expect(
      detectImageMimeFromBytes(Buffer.from('<script>alert(1)</script>')),
    ).toBeNull();
  });
});
