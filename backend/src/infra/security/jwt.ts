import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { RoleName } from '../../domain/enums';

export interface TokenPayload {
  sub: number; // user id
  companyId: number;
  role: RoleName;
}

export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, env.jwtSecret, { expiresIn: env.jwtExpiresIn } as SignOptions);
}

export function verifyToken(token: string): TokenPayload {
  const decoded = jwt.verify(token, env.jwtSecret) as unknown as TokenPayload;
  return { sub: Number(decoded.sub), companyId: Number(decoded.companyId), role: decoded.role };
}
