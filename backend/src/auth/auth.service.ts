import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { createHash, randomUUID } from 'crypto';
import { UserRole } from '../common/constants';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, JwtPayload } from './dto/jwt-payload.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

const BCRYPT_ROUNDS = 10;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  private get accessSecret(): string {
    return process.env.JWT_SECRET || 'dev-jwt-secret-fallback';
  }

  private get refreshSecret(): string {
    return process.env.JWT_REFRESH_SECRET || 'dev-jwt-refresh-secret-fallback';
  }

  private get accessExpiresIn(): string {
    return process.env.JWT_ACCESS_EXPIRES_IN || '15m';
  }

  private get refreshExpiresIn(): string {
    return process.env.JWT_REFRESH_EXPIRES_IN || '7d';
  }

  private generateTokens(user: AuthUser) {
    const accessPayload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = this.jwtService.sign(accessPayload, {
      secret: this.accessSecret,
      expiresIn: this.accessExpiresIn as never,
    });

    // Include a random jti so every rotated refresh token is unique
    const refreshPayload: JwtPayload = {
      ...accessPayload,
      jti: randomUUID(),
    };

    const refreshToken = this.jwtService.sign(refreshPayload, {
      secret: this.refreshSecret,
      expiresIn: this.refreshExpiresIn as never,
    });

    return { accessToken, refreshToken };
  }

  // bcrypt only reads the first 72 bytes, so SHA-256 digest the full JWT first
  // to ensure the unique jti and signature are always part of the hash check.
  private digestToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private async saveRefreshTokenHash(userId: string, refreshToken: string) {
    const hashed = await bcrypt.hash(
      this.digestToken(refreshToken),
      BCRYPT_ROUNDS,
    );
    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshToken: hashed },
    });
  }

  private toAuthUser(user: {
    id: string;
    email: string;
    name: string;
    role: string;
  }): AuthUser {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role as UserRole,
    };
  }

  async register(registerDto: RegisterDto) {
    const existing = await this.prisma.user.findUnique({
      where: { email: registerDto.email },
    });
    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    const hashedPassword = await bcrypt.hash(
      registerDto.password,
      BCRYPT_ROUNDS,
    );

    const created = await this.prisma.user.create({
      data: {
        email: registerDto.email,
        name: registerDto.name,
        password: hashedPassword,
        role: registerDto.role ?? 'CUSTOMER',
      },
      select: { id: true, email: true, name: true, role: true },
    });

    const user = this.toAuthUser(created);
    const { accessToken, refreshToken } = this.generateTokens(user);
    await this.saveRefreshTokenHash(user.id, refreshToken);

    return { accessToken, refreshToken, user };
  }

  async login(loginDto: LoginDto) {
    const found = await this.prisma.user.findUnique({
      where: { email: loginDto.email },
    });

    if (!found || !(await bcrypt.compare(loginDto.password, found.password))) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const user = this.toAuthUser(found);
    const { accessToken, refreshToken } = this.generateTokens(user);
    await this.saveRefreshTokenHash(user.id, refreshToken);

    return { accessToken, refreshToken, user };
  }

  async refresh(incomingRefreshToken: string | undefined) {
    if (!incomingRefreshToken) {
      throw new UnauthorizedException('Refresh token is missing');
    }

    let payload: JwtPayload;
    try {
      payload = this.jwtService.verify<JwtPayload>(incomingRefreshToken, {
        secret: this.refreshSecret,
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const found = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });

    if (!found || !found.refreshToken) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const matches = await bcrypt.compare(
      this.digestToken(incomingRefreshToken),
      found.refreshToken,
    );
    if (!matches) {
      throw new UnauthorizedException('Refresh token has been revoked');
    }

    const user = this.toAuthUser(found);
    const { accessToken, refreshToken } = this.generateTokens(user);
    await this.saveRefreshTokenHash(user.id, refreshToken);

    return { accessToken, refreshToken, user };
  }

  async logout(userId: string) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshToken: null },
    });

    return { message: 'Logged out successfully' };
  }
}
