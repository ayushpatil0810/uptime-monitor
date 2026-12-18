import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { expect, test, vi } from 'vitest';
import * as authApi from '../api/authApi';
import { ApiError, TOKEN_KEY } from '../api/axiosClient';
import { AuthProvider } from '../context/AuthContext';
import { LoginPage } from '../pages/LoginPage';

vi.mock('../api/authApi');

const credentials = { email: 'asha@example.com', password: 'test-password' };

function renderLogin() {
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/login']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<h1>Monitors</h1>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

async function submitLogin() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/^Email/), credentials.email);
  await user.type(screen.getByLabelText(/^Password/), credentials.password);
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
}

test('shows inline required-field errors without submitting', async () => {
  renderLogin();
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByText('Email is required')).toBeVisible();
  expect(screen.getByText('Password is required')).toBeVisible();
  expect(authApi.login).not.toHaveBeenCalled();
});

test('submits credentials, persists the session, and navigates to the dashboard', async () => {
  vi.mocked(authApi.login).mockResolvedValue({
    token: 'test-token',
    user: { id: 'test-user', name: 'Asha Patel', email: credentials.email, createdAt: '2026-12-18T00:00:00Z' },
  });
  renderLogin();
  await submitLogin();
  expect(await screen.findByRole('heading', { name: 'Monitors' })).toBeVisible();
  expect(authApi.login).toHaveBeenCalledWith(credentials);
  expect(localStorage.getItem(TOKEN_KEY)).toBe('test-token');
});

test('shows the server message after a failed login', async () => {
  vi.mocked(authApi.login).mockRejectedValue(new ApiError('Invalid email or password', [], 401));
  renderLogin();
  await submitLogin();
  expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
});
