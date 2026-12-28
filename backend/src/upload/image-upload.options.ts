import { BadRequestException } from '@nestjs/common';
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import { randomUUID } from 'crypto';
import { mkdirSync } from 'fs';
import { readFile } from 'fs/promises';
import { createRequire } from 'module';
import type * as multer from 'multer';
import { extname } from 'path';

// Reuses the H08 backend-multer pattern: load multer from @nestjs/platform-express
const requireFromPlatformExpress = createRequire(
  require.resolve('@nestjs/platform-express'),
);
const { diskStorage } = requireFromPlatformExpress('multer') as typeof multer;

export function getUploadDir(): string {
  return process.env.UPLOAD_DIR || './uploads';
}

export function getMaxFileSizeBytes(): number {
  const raw = Number(process.env.MAX_FILE_SIZE_BYTES);
  return Number.isFinite(raw) && raw > 0 ? raw : 5 * 1024 * 1024;
}

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
] as const;

export const MAX_IMAGES_PER_PRODUCT = 5;

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

export const EXT_TO_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

/**
 * Inspect the leading bytes (magic bytes) of a file buffer to verify it is
 * genuinely a JPEG, PNG, GIF, or WebP image — not a renamed script or text file.
 */
export function detectImageMimeFromBytes(buffer: Buffer): string | null {
  if (buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // GIF: "GIF87a" or "GIF89a"
  const header6 = buffer.subarray(0, 6).toString('ascii');
  if (header6 === 'GIF87a' || header6 === 'GIF89a') {
    return 'image/gif';
  }

  // WebP: "RIFF" .... "WEBP"
  const riff = buffer.subarray(0, 4).toString('ascii');
  const webp = buffer.subarray(8, 12).toString('ascii');
  if (riff === 'RIFF' && webp === 'WEBP') {
    return 'image/webp';
  }

  return null;
}

export async function verifyUploadedImageContent(
  files: Express.Multer.File[],
): Promise<void> {
  for (const file of files) {
    const buffer = await readFile(file.path);
    const detectedMime = detectImageMimeFromBytes(buffer);
    if (
      !detectedMime ||
      !(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(detectedMime)
    ) {
      throw new BadRequestException(
        `File "${file.originalname}" is not a valid image`,
      );
    }
  }
}

export function buildImageUploadOptions(): MulterOptions {
  return {
    storage: diskStorage({
      destination: (_req, _file, cb) => {
        const dir = getUploadDir();
        mkdirSync(dir, { recursive: true });
        cb(null, dir);
      },
      filename: (_req, file, cb) => {
        const rawExt = extname(file.originalname).toLowerCase();
        const ext = EXT_TO_MIME[rawExt]
          ? rawExt
          : (MIME_TO_EXT[file.mimetype] ?? '.bin');
        cb(null, `product-${Date.now()}-${randomUUID()}${ext}`);
      },
    }),
    fileFilter: (_req, file, cb) => {
      if (
        !(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(file.mimetype)
      ) {
        return cb(
          new BadRequestException(
            'Only JPEG, PNG, WebP, and GIF image files are allowed',
          ),
          false,
        );
      }
      cb(null, true);
    },
    limits: {
      fileSize: getMaxFileSizeBytes(),
      files: MAX_IMAGES_PER_PRODUCT,
    },
  };
}
