import { RiLogoutBoxRLine, RiPulseLine } from '@remixicon/react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/base/buttons/button';
import { useAuth } from '../hooks/useAuth';

export function Navbar() {
  const { user, logout } = useAuth();
  if (!user) {
    return null;
  }

  return (
    <header className="border-b border-separator-border bg-background-primary-default">
      <nav aria-label="Main" className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4">
        <Link to="/" className="flex items-center gap-2 text-headline-medium">
          <RiPulseLine aria-hidden className="size-5 text-foreground-icon-primary" />
          Service Uptime Monitor
        </Link>
        <div className="flex items-center gap-3">
          <bdi className="text-body-medium text-text-secondary">{user.name}</bdi>
          <Button leadingIcon={RiLogoutBoxRLine} variant="secondary" onClick={logout}>
            Logout
          </Button>
        </div>
      </nav>
    </header>
  );
}
