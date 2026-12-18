import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <main className="mx-auto flex max-w-md flex-col items-start gap-4 px-5 py-16">
      <h1 className="text-title-2-medium">Page not found</h1>
      <Link className="text-body-medium underline" to="/">Back to dashboard</Link>
    </main>
  );
}
