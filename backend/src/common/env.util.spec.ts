import { getRequiredEnv, validateRequiredEnv } from './env.util';

describe('env util', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('returns the trimmed value when set', () => {
    process.env.JWT_SECRET = '  super-secret-value  ';
    expect(getRequiredEnv('JWT_SECRET')).toBe('super-secret-value');
  });

  it('throws when a required env var is missing or blank', () => {
    delete process.env.JWT_SECRET;
    expect(() => getRequiredEnv('JWT_SECRET')).toThrow(
      'Missing required environment variable: JWT_SECRET',
    );

    process.env.JWT_REFRESH_SECRET = '   ';
    expect(() => getRequiredEnv('JWT_REFRESH_SECRET')).toThrow(
      'Missing required environment variable: JWT_REFRESH_SECRET',
    );
  });

  it('validateRequiredEnv throws if either JWT secret is missing', () => {
    process.env.JWT_SECRET = 'access-secret';
    delete process.env.JWT_REFRESH_SECRET;
    expect(() => validateRequiredEnv()).toThrow(
      'Missing required environment variable: JWT_REFRESH_SECRET',
    );

    delete process.env.JWT_SECRET;
    process.env.JWT_REFRESH_SECRET = 'refresh-secret';
    expect(() => validateRequiredEnv()).toThrow(
      'Missing required environment variable: JWT_SECRET',
    );
  });

  it('validateRequiredEnv passes when both JWT secrets are set', () => {
    process.env.JWT_SECRET = 'access-secret';
    process.env.JWT_REFRESH_SECRET = 'refresh-secret';
    expect(() => validateRequiredEnv()).not.toThrow();
  });
});
