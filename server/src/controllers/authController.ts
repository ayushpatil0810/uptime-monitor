import type { RequestHandler } from 'express';
import { matchedData } from 'express-validator';
import * as authService from '../services/authService';
import { ApiError } from '../utils/ApiError';

export const register: RequestHandler = async (req, res) => {
  const input = matchedData<authService.RegisterInput>(req, { locations: ['body'] });
  const data = await authService.register(input);
  res.status(201).json({ success: true, data });
};

export const login: RequestHandler = async (req, res) => {
  const input = matchedData<authService.LoginInput>(req, { locations: ['body'] });
  const data = await authService.login(input);
  res.json({ success: true, data });
};

export const me: RequestHandler = async (req, res) => {
  if (!req.user) {
    throw new ApiError(401, 'Missing authenticated user');
  }

  const user = await authService.getUserById(req.user.id);
  res.json({ success: true, data: { user } });
};
