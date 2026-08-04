import { Body, Controller, Get, HttpCode, Ip, Post } from '@nestjs/common';

import { CurrentUser, Public } from './auth.decorators';
import { LoginDto, RefreshDto } from './auth.dto';
import { AuthService, type LoginResult } from './auth.service';
import type { AuthenticatedUser, TokenPair } from './auth.types';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto, @Ip() ip: string): Promise<LoginResult> {
    return this.authService.login(dto.identifier, dto.password, ip);
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  refresh(@Body() dto: RefreshDto): Promise<TokenPair> {
    return this.authService.refresh(dto.refreshToken);
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Body() dto: RefreshDto, @CurrentUser() user: AuthenticatedUser): Promise<void> {
    await this.authService.logout(dto.refreshToken, user.userId);
  }

  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser): AuthenticatedUser {
    return user;
  }
}
