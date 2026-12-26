import { HttpException, HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { handlePrismaError } from './prisma-error.handler';

describe('handlePrismaError', () => {
  it('rethrows existing HttpException untouched', () => {
    const err = new HttpException('Forbidden', HttpStatus.FORBIDDEN);
    expect(() => handlePrismaError(err, 'test')).toThrow(err);
  });

  it.each([
    ['P2002', HttpStatus.CONFLICT],
    ['P2025', HttpStatus.NOT_FOUND],
    ['P2003', HttpStatus.BAD_REQUEST],
    ['P2004', HttpStatus.BAD_REQUEST],
  ])('maps Prisma %s to HTTP %s', (code, status) => {
    const err = new Prisma.PrismaClientKnownRequestError('msg', {
      code,
      clientVersion: '6.16.3',
    });
    try {
      handlePrismaError(err, 'op');
      fail('Should have thrown');
    } catch (caught) {
      expect(caught).toBeInstanceOf(HttpException);
      expect((caught as HttpException).getStatus()).toBe(status);
    }
  });

  it('maps unknown errors to 500', () => {
    try {
      handlePrismaError(new Error('boom'), 'do thing');
      fail('Should have thrown');
    } catch (caught) {
      expect(caught).toBeInstanceOf(HttpException);
      expect((caught as HttpException).getStatus()).toBe(
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  });
});
