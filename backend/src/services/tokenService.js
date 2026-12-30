import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

export function generateOpaqueToken(prefix = 'rr_mcp_') {
  const random = crypto.randomBytes(32).toString('base64url');
  return `${prefix}${random}`;
}

export function signJwt(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      name: user.name,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export function verifyJwt(token) {
  return jwt.verify(token, env.jwtSecret);
}

export function verifyPkceS256(codeVerifier, codeChallenge) {
  const digest = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  return digest === codeChallenge;
}
