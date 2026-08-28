import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  AuthTokenPort,
  AuthTokenUser,
  RefreshTokenPayload,
} from '../domain/auth-token.port.js';

@Injectable()
export class JwtAuthTokenService implements AuthTokenPort {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async generateTokens(user: AuthTokenUser): Promise<{
    accessToken: string;
    refreshToken: string;
  }> {
    const payload = { sub: user.id, email: user.email, role: user.role };
    const accessExpiration = this.configService.get<string>(
      'JWT_EXPIRATION',
      '24h',
    );
    const refreshExpiration = this.configService.get<string>(
      'JWT_REFRESH_EXPIRATION',
      '7d',
    );

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.configService.get<string>('JWT_SECRET'),
        expiresIn: accessExpiration as never,
      }),
      this.jwtService.signAsync(
        { sub: user.id },
        {
          secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
          expiresIn: refreshExpiration as never,
        },
      ),
    ]);

    return { accessToken, refreshToken };
  }

  verifyRefreshToken(refreshToken: string): Promise<RefreshTokenPayload> {
    return Promise.resolve(
      this.jwtService.verify<RefreshTokenPayload>(refreshToken, {
        secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
      }),
    );
  }
}
