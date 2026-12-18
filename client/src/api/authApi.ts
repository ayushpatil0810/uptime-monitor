import { axiosClient, type ApiSuccess } from './axiosClient';

export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface Credentials {
  email: string;
  password: string;
}

export interface Registration extends Credentials {
  name: string;
}

export interface AuthSession {
  token: string;
  user: User;
}

export async function register(input: Registration): Promise<AuthSession> {
  const { data } = await axiosClient.post<ApiSuccess<AuthSession>>('/auth/register', input);
  return data.data;
}

export async function login(input: Credentials): Promise<AuthSession> {
  const { data } = await axiosClient.post<ApiSuccess<AuthSession>>('/auth/login', input);
  return data.data;
}

export async function getMe(): Promise<User> {
  const { data } = await axiosClient.get<ApiSuccess<{ user: User }>>('/auth/me');
  return data.data.user;
}
