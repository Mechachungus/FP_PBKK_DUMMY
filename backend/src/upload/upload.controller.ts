import {
  Controller,
  Get,
  NotFoundException,
  Param,
  StreamableFile,
} from '@nestjs/common';
import { createReadStream, existsSync, statSync } from 'fs';
import { basename, extname, relative, resolve } from 'path';
import { EXT_TO_MIME, getUploadDir } from './image-upload.options';

/**
 * Public read-only endpoint for serving uploaded product images.
 * No directory listing route (GET /upload) exists, and strict basename +
 * resolved-path checks block path traversal (e.g. "../", "%2e%2e%2f").
 * Adapted from H08's UploadController.
 */
@Controller('upload')
export class UploadController {
  @Get(':filename')
  getFile(@Param('filename') filename: string): StreamableFile {
    if (
      !filename ||
      basename(filename) !== filename ||
      filename.includes('..') ||
      filename.includes('/') ||
      filename.includes('\\')
    ) {
      throw new NotFoundException('File not found');
    }

    const ext = extname(filename).toLowerCase();
    const contentType = EXT_TO_MIME[ext];
    if (!contentType) {
      throw new NotFoundException('File not found');
    }

    const uploadsRoot = resolve(getUploadDir());
    const filePath = resolve(uploadsRoot, filename);
    const rel = relative(uploadsRoot, filePath);

    if (
      !rel ||
      rel.startsWith('..') ||
      rel.includes('/') ||
      rel.includes('\\')
    ) {
      throw new NotFoundException('File not found');
    }

    if (!existsSync(filePath) || !statSync(filePath).isFile()) {
      throw new NotFoundException('File not found');
    }

    return new StreamableFile(createReadStream(filePath), {
      type: contentType,
      disposition: `inline; filename="${filename.replace(/"/g, '')}"`,
      length: statSync(filePath).size,
    });
  }
}
