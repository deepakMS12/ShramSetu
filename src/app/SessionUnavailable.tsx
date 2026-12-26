import { useAuth } from './auth';
import { Button } from '@/components/ui/button';

/** Shown when a saved session could not be checked (server busy or no internet). The person stays signed in. */
export function SessionUnavailable() {
  const { retry, signOut } = useAuth();
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center" role="alert">
      <img src="/brand-art-192.webp" alt="" width="88" height="88" className="rounded-3xl bg-white shadow-lg" />
      <h1 className="text-xl font-bold">Could not reach Shram Setu</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        The server is busy or your internet is down. You are still signed in, and we will keep trying.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button icon="Refresh" onClick={retry}>Try again</Button>
        <Button variant="ghost" onClick={signOut}>Sign out</Button>
      </div>
    </main>
  );
}
