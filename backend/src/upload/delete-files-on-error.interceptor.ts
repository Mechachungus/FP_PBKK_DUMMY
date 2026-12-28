import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Request } from 'express';
import { unlink } from 'fs/promises';
import { Observable, catchError, from, switchMap, throwError } from 'rxjs';

/**
 * Removes any files already written to disk by Multer if validation or the
 * database write fails, preventing orphaned files in ./uploads.
 * Extends H08's DeleteFileOnErrorInterceptor to handle both single and multi-file uploads.
 */
@Injectable()
export class DeleteFilesOnErrorInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<Request>();

    return next.handle().pipe(
      catchError((error: unknown) => {
        const paths: string[] = [];

        if (req.file?.path) {
          paths.push(req.file.path);
        }

        if (Array.isArray(req.files)) {
          for (const file of req.files) {
            if (file?.path) {
              paths.push(file.path);
            }
          }
        }

        if (paths.length === 0) {
          return throwError(() => error);
        }

        const cleanup = Promise.all(
          paths.map((filePath) => unlink(filePath).catch(() => undefined)),
        );

        return from(cleanup).pipe(switchMap(() => throwError(() => error)));
      }),
    );
  }
}
