import { PrismaService } from '../prisma/prisma.service';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  const originalSecret = process.env.JWT_SECRET;

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalSecret;
    }
  });

  it('throws at construction when JWT_SECRET is missing', () => {
    delete process.env.JWT_SECRET;
    expect(() => new JwtStrategy({} as PrismaService)).toThrow(
      'Missing required environment variable: JWT_SECRET',
    );
  });
});
