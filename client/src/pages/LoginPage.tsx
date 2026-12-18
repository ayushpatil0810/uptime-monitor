import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import { Spinner } from '@/components/base/spinner/spinner';
import type { Registration } from '../api/authApi';
import { ApiError } from '../api/axiosClient';
import { useAuth } from '../hooks/useAuth';

type FieldErrors = Partial<Record<keyof Registration, string>>;

function validate(input: Registration, registering: boolean): FieldErrors {
  const errors: FieldErrors = {};
  if (registering && (input.name.length < 2 || input.name.length > 80)) {
    errors.name = 'Name must be 2 to 80 characters';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) {
    errors.email = input.email ? 'Enter a valid email address' : 'Email is required';
  }
  if (!input.password) {
    errors.password = 'Password is required';
  } else if (registering && input.password.length < 8) {
    errors.password = 'Password must be at least 8 characters';
  } else if (registering && new TextEncoder().encode(input.password).length > 72) {
    errors.password = 'Password must be at most 72 bytes';
  }
  return errors;
}

function readField(form: FormData, field: keyof Registration): string {
  const value = form.get(field);
  return typeof value === 'string' ? value : '';
}

function getFieldErrors(error: ApiError): FieldErrors {
  const fields: FieldErrors = {};
  for (const { field, message } of error.errors) {
    if (field === 'name' || field === 'email' || field === 'password') {
      fields[field] ??= message;
    }
  }
  return fields;
}

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const { user, isInitializing, login, register } = useAuth();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const registering = mode === 'register';
  const title = registering ? 'Create account' : 'Sign in';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) {
      return;
    }

    const form = new FormData(event.currentTarget);
    const email = readField(form, 'email').trim();
    const password = readField(form, 'password');
    const input = { email, password, name: readField(form, 'name').trim() };
    const validation = validate(input, registering);
    setErrors(validation);
    setFormError('');
    if (Object.keys(validation).length) {
      return;
    }

    setSubmitting(true);
    try {
      if (registering) {
        await register(input);
      } else {
        await login({ email, password });
      }
    } catch (error) {
      setFormError(error instanceof ApiError ? error.message : 'Unable to submit the form');
      if (error instanceof ApiError) {
        setErrors(getFieldErrors(error));
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (isInitializing) {
    return (
      <div className="flex justify-center py-8">
        <Spinner aria-label="Checking your session" />
      </div>
    );
  }
  if (user) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-2-medium">{title}</h1>
      {formError && (
        <p
          role="alert"
          className="rounded-xl border border-border-error-default bg-background-tertiary-error px-3 py-2 text-body-regular text-text-error-primary"
        >
          {formError}
        </p>
      )}
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        {registering && (
          <Input
            label="Name"
            name="name"
            autoComplete="name"
            isRequired
            isInvalid={Boolean(errors.name)}
            errorMessage={errors.name}
          />
        )}
        <Input
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          isRequired
          isInvalid={Boolean(errors.email)}
          errorMessage={errors.email}
        />
        <Input
          label="Password"
          name="password"
          type="password"
          autoComplete={registering ? 'new-password' : 'current-password'}
          isRequired
          isInvalid={Boolean(errors.password)}
          errorMessage={errors.password}
        />
        <Button type="submit" disabled={submitting} className="mt-2 w-full">
          {submitting ? (registering ? 'Creating account...' : 'Signing in...') : title}
        </Button>
      </form>
      <p className="text-center text-body-regular text-text-secondary">
        {registering ? 'Already have an account? ' : 'New to Service Uptime Monitor? '}
        <Link
          to={registering ? '/login' : '/register'}
          className="rounded-sm text-body-medium text-text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-border-focus-ring"
        >
          {registering ? 'Sign in' : 'Register'}
        </Link>
      </p>
    </div>
  );
}

export function LoginPage() {
  return <AuthForm mode="login" />;
}
