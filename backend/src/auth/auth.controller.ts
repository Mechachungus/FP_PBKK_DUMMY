import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { handlePrismaError } from '../common/prisma-error.handler';
import {
  getClearRefreshCookieOptions,
  getRefreshCookieOptions,
  REFRESH_TOKEN_COOKIE,
} from './auth.constants';
import { AuthService } from './auth.service';
import { AuthUser } from './dto/jwt-payload.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { JwtAuthGuard } from './jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  async register(
    @Body() registerDto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    try {
      const { accessToken, refreshToken, user } =
        await this.authService.register(registerDto);
      res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, getRefreshCookieOptions());
      return { access_token: accessToken, user };
    } catch (error) {
      handlePrismaError(error, 'register user');
    }
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() loginDto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    try {
      const { accessToken, refreshToken, user } =
        await this.authService.login(loginDto);
      res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, getRefreshCookieOptions());
      return { access_token: accessToken, user };
    } catch (error) {
      handlePrismaError(error, 'login user');
    }
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    try {
      const cookies = req.cookies as Record<string, string | undefined>;
      const token = cookies?.[REFRESH_TOKEN_COOKIE];
      const { accessToken, refreshToken, user } =
        await this.authService.refresh(token);
      res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, getRefreshCookieOptions());
      return { access_token: accessToken, user };
    } catch (error) {
      handlePrismaError(error, 'refresh token');
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  async logout(
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    try {
      res.clearCookie(REFRESH_TOKEN_COOKIE, getClearRefreshCookieOptions());
      return await this.authService.logout(user.id);
    } catch (error) {
      handlePrismaError(error, 'logout user');
    }
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthUser) {
    return { user };
  }
}
