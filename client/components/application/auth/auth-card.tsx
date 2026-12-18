import type { FormEvent, ReactNode } from 'react';
import { Button } from '@/components/base/buttons/button';
import { LinkButton } from '@/components/base/buttons/link-button';
import { Input, type InputProps } from '@/components/base/input/input';

interface AuthCardProps {
  mode: 'signin' | 'signup';
  logo?: ReactNode;
  busy?: boolean;
  status?: ReactNode;
  nameProps?: Partial<InputProps>;
  emailProps?: Partial<InputProps>;
  passwordProps?: Partial<InputProps>;
  onSubmit: (data: FormData) => void;
}

// Board UI Auth Card adapted for the app's email and password flow.
export function AuthCard({
  mode, logo, busy, status, nameProps, emailProps, passwordProps, onSubmit,
}: AuthCardProps) {
  const signup = mode === 'signup';
  const action = signup ? 'Create account' : 'Sign in';

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!busy) onSubmit(new FormData(event.currentTarget));
  }

  return (
    <section className="w-full max-w-md rounded-3xl border border-border-button-default bg-background-primary-default p-6 shadow-xs sm:p-8">
      {logo && <div className="mb-5 flex">{logo}</div>}
      <div className="flex flex-col gap-1.5">
        <h1 className="text-title-2-medium text-text-primary">
          {signup ? 'Create your account' : 'Welcome back'}
        </h1>
        <p className="text-body-regular text-text-secondary">
          {signup ? 'Create an account to start monitoring your services.' : 'Sign in to view your monitors.'}
        </p>
      </div>

      <form noValidate onSubmit={submit} className="mt-6 flex flex-col gap-4">
        {signup && (
          <Input name="name" label="Full name" autoComplete="name" isRequired {...nameProps} />
        )}
        <Input
          name="email"
          type="email"
          label="Email"
          placeholder="you@company.com"
          autoComplete="email"
          isRequired
          {...emailProps}
        />
        <Input
          name="password"
          type="password"
          label="Password"
          placeholder={signup ? 'At least 8 characters' : 'Enter your password'}
          autoComplete={signup ? 'new-password' : 'current-password'}
          isRequired
          {...passwordProps}
        />
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? (signup ? 'Creating account...' : 'Signing in...') : action}
        </Button>
        {status}
      </form>

      <p className="mt-6 text-center text-body-regular text-text-secondary">
        {signup ? 'Already have an account?' : 'New here?'}{' '}
        <LinkButton href={signup ? '/login' : '/register'}>
          {signup ? 'Sign in' : 'Create an account'}
        </LinkButton>
      </p>
    </section>
  );
}
