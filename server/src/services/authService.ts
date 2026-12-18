import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { User } from '../models/User';
import { ApiError } from '../utils/ApiError';

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput extends LoginInput {
  name: string;
}

type UserDocument = InstanceType<typeof User>;
type JwtDuration = Extract<SignOptions['expiresIn'], string>;

function isJwtDuration(value: string): value is JwtDuration {
  return /^\d+(?:\.\d+)?(?: ?(?:ms|msecs?|milliseconds?|s|secs?|seconds?|m|mins?|minutes?|h|hrs?|hours?|d|days?|w|weeks?|y|yrs?|years?))?$/i.test(value);
}

function readTokenLifetime(value: string): JwtDuration {
  if (!isJwtDuration(value)) {
    throw new Error('JWT_EXPIRES_IN must be a duration such as 1h or 7d');
  }

  return value;
}

const tokenLifetime = readTokenLifetime(env.jwtExpiresIn);

function toUserDto(user: UserDocument) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

function createSession(document: UserDocument) {
  const user = toUserDto(document);
  const token = jwt.sign({ id: user.id, email: user.email }, env.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: tokenLifetime,
  });

  return { user, token };
}

export async function register({ name, email, password }: RegisterInput) {
  if (Buffer.byteLength(password, 'utf8') > 72) {
    throw new ApiError(400, 'Validation failed', [
      { field: 'password', message: 'Password must be at most 72 bytes' },
    ]);
  }

  await User.init();
  const passwordHash = await bcrypt.hash(password, 10);

  try {
    const user = await User.create({ name, email, passwordHash });
    return createSession(user);
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 11000) {
      throw new ApiError(409, 'Email is already registered');
    }
    throw error;
  }
}

export async function login({ email, password }: LoginInput) {
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
  if (
    !user ||
    Buffer.byteLength(password, 'utf8') > 72 ||
    !(await bcrypt.compare(password, user.passwordHash))
  ) {
    throw new ApiError(401, 'Invalid email or password');
  }

  return createSession(user);
}

export async function getUserById(userId: string) {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(401, 'Invalid or expired token');
  }

  return toUserDto(user);
}
