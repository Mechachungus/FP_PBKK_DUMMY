import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';

function makeContext(role?: string): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ user: role ? { role } : undefined }),
    }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  it('allows access when no roles are required', () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(undefined) };
    const guard = new RolesGuard(reflector as unknown as Reflector);
    expect(guard.canActivate(makeContext('CUSTOMER'))).toBe(true);
  });

  it('allows access when user has a required role', () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(['SELLER']) };
    const guard = new RolesGuard(reflector as unknown as Reflector);
    expect(guard.canActivate(makeContext('SELLER'))).toBe(true);
  });

  it('throws ForbiddenException when user lacks required role', () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(['SELLER']) };
    const guard = new RolesGuard(reflector as unknown as Reflector);
    expect(() => guard.canActivate(makeContext('CUSTOMER'))).toThrow(
      ForbiddenException,
    );
    expect(() => guard.canActivate(makeContext(undefined))).toThrow(
      ForbiddenException,
    );
  });
});
