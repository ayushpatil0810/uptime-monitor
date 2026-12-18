import { RiGithubFill, RiLogoutBoxRLine, RiPulseLine } from '@remixicon/react';
import { Link } from 'react-router-dom';
import { Button, ButtonLink } from '@/components/base/buttons/button';
import { useAuth } from '../hooks/useAuth';

export function Navbar() {
  const { user, logout } = useAuth();
  if (!user) {
    return null;
  }

  return (
    <header className="mx-auto max-w-6xl px-5 pt-4 sm:pt-6">
      <nav aria-label="Main" className="flex items-center justify-between gap-3 rounded-full border border-border-button-default bg-background-primary-default px-3 py-2 sm:px-4">
        <Link to="/" className="flex min-w-0 items-center gap-2 rounded-full text-body-medium outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring">
          <span className="shrink-0 rounded-full bg-background-secondary-default p-2">
            <RiPulseLine aria-hidden className="size-4 text-foreground-icon-primary" />
          </span>
          <span className="truncate">Service Uptime Monitor</span>
        </Link>
        <div className="flex shrink-0 items-center gap-2">
          <bdi className="hidden max-w-40 truncate text-body-regular text-text-secondary sm:block">
            {user.name}
          </bdi>
          <ButtonLink
            href="https://github.com/ayushpatil0810/uptime-monitor"
            target="_blank"
            rel="noopener noreferrer"
            variant="secondary"
            iconOnly
            leadingIcon={RiGithubFill}
            aria-label="GitHub repository"
            className="rounded-full"
          />
          <Button
            variant="secondary"
            iconOnly
            leadingIcon={RiLogoutBoxRLine}
            aria-label="Logout"
            className="rounded-full"
            onClick={logout}
          />
        </div>
      </nav>
    </header>
  );
}
