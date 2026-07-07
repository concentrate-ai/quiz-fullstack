// Minimal ambient types for `jsonwebtoken`.
// The project is pinned to the dependencies in the root package.json, and
// `@types/jsonwebtoken` is not part of that set, so we declare the surface we use.
declare module 'jsonwebtoken' {
  export type Secret = string | Buffer;

  export interface SignOptions {
    expiresIn?: number | string;
    notBefore?: number | string;
    algorithm?: string;
    subject?: string;
    issuer?: string;
    audience?: string | string[];
    jwtid?: string;
  }

  export interface VerifyOptions {
    algorithms?: string[];
    issuer?: string | string[];
    audience?: string | RegExp | Array<string | RegExp>;
    subject?: string;
    clockTolerance?: number;
    maxAge?: string | number;
  }

  export class JsonWebTokenError extends Error {
    constructor(message: string, error?: Error);
  }
  export class TokenExpiredError extends JsonWebTokenError {
    expiredAt: Date;
  }
  export class NotBeforeError extends JsonWebTokenError {
    date: Date;
  }

  export function sign(
    payload: string | Buffer | object,
    secretOrPrivateKey: Secret,
    options?: SignOptions
  ): string;

  export function verify(
    token: string,
    secretOrPublicKey: Secret,
    options?: VerifyOptions
  ): string | Record<string, unknown>;

  export function decode(
    token: string
  ): null | string | Record<string, unknown>;

  const jwt: {
    sign: typeof sign;
    verify: typeof verify;
    decode: typeof decode;
    JsonWebTokenError: typeof JsonWebTokenError;
    TokenExpiredError: typeof TokenExpiredError;
    NotBeforeError: typeof NotBeforeError;
  };
  export default jwt;
}
