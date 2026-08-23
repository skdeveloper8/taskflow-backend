import * as jwt from 'jsonwebtoken';
import * as crypto from 'crypto';
import getConfig from '../config/app.config';

export const REFRESH_TOKEN_TTL_MS = getConfig().REFRESH_TOKEN_TTL_MS;

export interface JwtPayload {
  sub: string; // userId
  email: string;
  iat?: number;
  exp?: number;
}

/**
 * Generates a signed JWT Access Token (15-minute validity).
 */
export function generateAccessToken(payload: { userId: string; email: string }): string {
  const config = getConfig();
  return jwt.sign(
    {
      sub: payload.userId,
      email: payload.email,
    },
    config.JWT_SECRET,
    { expiresIn: config.ACCESS_DURATION_MIN as any }
  );
}

/**
 * Verifies and decodes a JWT Access Token.
 */
export function verifyAccessToken(token: string): JwtPayload {
  const config = getConfig();
  return jwt.verify(token, config.JWT_SECRET) as JwtPayload;
}

/**
 * Generates a high-entropy random refresh token string.
 */
export function generateRawRefreshToken(): string {
  return crypto.randomBytes(40).toString('hex');
}

/**
 * Hashes a refresh token with SHA-256 before database insertion/lookup.
 */
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}
