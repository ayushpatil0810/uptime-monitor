import { RiErrorWarningLine } from '@remixicon/react';
import { BackToDashboard } from '../components/BackToDashboard';

export function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-6rem)] max-w-md items-center justify-center px-5 py-12">
      <section
        aria-labelledby="not-found-heading"
        className="flex w-full flex-col items-center gap-4 rounded-3xl border border-border-button-default bg-background-primary-default px-6 py-10 text-center"
      >
        <div className="rounded-xl bg-background-secondary-default p-3 text-foreground-icon-primary">
          <RiErrorWarningLine className="size-6" aria-hidden />
        </div>
        <span className="rounded-full bg-background-secondary-default px-3 py-1 text-caption-1-semibold text-text-secondary">
          404
        </span>
        <div className="flex flex-col gap-1">
          <h1 id="not-found-heading" className="text-title-2-medium text-text-primary">
            Page not found
          </h1>
          <p className="text-body-regular text-text-secondary">
            The page you are looking for doesn&apos;t exist or may have been moved.
          </p>
        </div>
        <div className="pt-2">
          <BackToDashboard />
        </div>
      </section>
    </main>
  );
}
