import type { RequestHandler } from 'express';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import { env } from '../config/env';
import { ApiError } from '../utils/ApiError';

interface AuthenticatedUser {
  id: string;
  email: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export const authMiddleware: RequestHandler = (req, _res, next) => {
  const token = /^Bearer\s+(\S+)$/i.exec(req.get('Authorization') ?? '')?.[1];
  if (!token) {
    throw new ApiError(401, 'Missing or invalid authorization token');
  }

  let payload: JwtPayload | string;
  try {
    payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    throw new ApiError(401, 'Invalid or expired token');
  }

  if (
    typeof payload === 'string' ||
    typeof payload.id !== 'string' ||
    !/^[a-f\d]{24}$/i.test(payload.id) ||
    typeof payload.email !== 'string' ||
    !payload.email
  ) {
    throw new ApiError(401, 'Invalid token payload');
  }

  req.user = { id: payload.id, email: payload.email };
  next();
};
