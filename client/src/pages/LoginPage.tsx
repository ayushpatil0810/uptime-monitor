import { RiPulseLine } from '@remixicon/react';
import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { AuthCard } from '@/components/application/auth/auth-card';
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

  async function submit(form: FormData) {
    if (submitting) {
      return;
    }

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
    <AuthCard
      mode={registering ? 'signup' : 'signin'}
      busy={submitting}
      onSubmit={submit}
      nameProps={{ isInvalid: Boolean(errors.name), errorMessage: errors.name }}
      emailProps={{ isInvalid: Boolean(errors.email), errorMessage: errors.email }}
      passwordProps={{ isInvalid: Boolean(errors.password), errorMessage: errors.password }}
      logo={
        <div className="flex items-center gap-2 text-headline-medium">
          <span className="rounded-xl bg-background-secondary-default p-2">
            <RiPulseLine className="size-5 text-foreground-icon-primary" aria-hidden />
          </span>
          Service Uptime Monitor
        </div>
      }
      status={formError && (
        <p
          role="alert"
          className="rounded-xl border border-border-error-default bg-background-tertiary-error px-3 py-2 text-body-regular text-text-error-primary"
        >
          {formError}
        </p>
      )}
    />
  );
}

export function LoginPage() {
  return <AuthForm mode="login" />;
}
