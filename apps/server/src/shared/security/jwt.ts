import jwt, { SignOptions, VerifyOptions } from 'jsonwebtoken';
import { env } from '../env.js';

type JwtPayload = Record<string, unknown> & { sub?: string };

// jsonwebtoken types allow expiresIn to be a string like '7d' or a number (seconds)
const DEFAULT_EXPIRES_IN = '7d';

export function signJwt(payload: JwtPayload, expiresIn: string | number = DEFAULT_EXPIRES_IN): string {
  const options: SignOptions = { algorithm: 'HS256', expiresIn: expiresIn as unknown as number };
  return jwt.sign(payload, env.JWT_SECRET as unknown as jwt.Secret, options);
}

export function verifyJwt(token: string): JwtPayload | null {
  try {
    const options: VerifyOptions = { algorithms: ['HS256'] };
    return jwt.verify(token, env.JWT_SECRET as unknown as jwt.Secret, options) as JwtPayload;
  } catch {
    return null;
  }
}