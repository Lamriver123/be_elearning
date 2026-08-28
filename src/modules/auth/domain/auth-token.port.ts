import { Role } from '../../users/domain/user.enums.js';

export const AUTH_TOKEN_SERVICE = Symbol('AUTH_TOKEN_SERVICE');

export type AuthTokenUser = {
  id: string;
  email: string;
  role: Role;
};

export type RefreshTokenPayload = {
  sub: string;
};

export interface AuthTokenPort {
  generateTokens(user: AuthTokenUser): Promise<{
    accessToken: string;
    refreshToken: string;
  }>;
  verifyRefreshToken(refreshToken: string): Promise<RefreshTokenPayload>;
}
