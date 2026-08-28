declare module 'passport-jwt' {
  import type { Request } from 'express';

  export type JwtFromRequestFunction = (request: Request) => string | null;

  export interface StrategyOptions {
    jwtFromRequest: JwtFromRequestFunction;
    secretOrKey: string | Buffer;
    ignoreExpiration?: boolean;
    issuer?: string | string[];
    audience?: string | string[];
    algorithms?: string[];
    jsonWebTokenOptions?: Record<string, unknown>;
  }

  export class Strategy {
    constructor(
      options: StrategyOptions,
      verify?: (...args: unknown[]) => void,
    );
    name: string;
  }

  export const ExtractJwt: {
    fromAuthHeaderAsBearerToken(): JwtFromRequestFunction;
    fromAuthHeaderWithScheme(authScheme: string): JwtFromRequestFunction;
    fromBodyField(fieldName: string): JwtFromRequestFunction;
    fromUrlQueryParameter(paramName: string): JwtFromRequestFunction;
    fromHeader(headerName: string): JwtFromRequestFunction;
    fromExtractors(
      extractors: JwtFromRequestFunction[],
    ): JwtFromRequestFunction;
  };
}
