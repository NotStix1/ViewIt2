import * as React from 'react';
import { authStore } from '../../lib/authStore';

export function Navbar({ onMenu }: { onMenu: () => void }) {
  const [q, setQ] = React.useState('');
  const [isAuthed, setIsAuthed] = React.useState<boolean>(Boolean(authStore.getToken()));

  React.useEffect(() => {
    const unsub = authStore.subscribe(() => {
      setIsAuthed(Boolean(authStore.getToken()));
    });
    return () => unsub();
  }, []);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const search = q.trim();
    const url = search ? `/search?q=${encodeURIComponent(search)}` : '/search';
    window.location.assign(url);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-gray-800 bg-[rgb(var(--color-bg))]/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4">
        <button
          className="md:hidden inline-flex items-center justify-center rounded-md p-2 hover:bg-gray-800 focus-visible:outline-none"
          onClick={onMenu}
          aria-label="Toggle menu"
          aria-controls="sidebar"
          aria-expanded={undefined}
        >
          <svg
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" />
          </svg>
        </button>

        <nav className="flex items-center gap-2" aria-label="Application">
          <span className="h-3 w-3 rounded-full bg-emerald-500 shadow-[0_0_12px] shadow-emerald-500/60" />
          <a href="/" className="font-semibold tracking-tight focus-visible:outline-none">ViewIt</a>
        </nav>

        <nav className="hidden md:flex items-center gap-4 text-sm" role="navigation" aria-label="Primary">
          <a href="/" className="hover:text-white text-muted focus-visible:outline-none">Home</a>
          <a href="/live" className="hover:text-white text-muted focus-visible:outline-none">Live</a>
          <a href="/movies" className="hover:text-white text-muted focus-visible:outline-none">Movies</a>
          <a href="/series" className="hover:text-white text-muted focus-visible:outline-none">Series</a>
        </nav>

        <div className="flex items-center gap-2">
          {isAuthed ? (
            <>
              <form onSubmit={onSubmit} className="hidden md:flex items-center" role="search" aria-label="Site">
                <input
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search…"
                  className="w-56 rounded-md border border-gray-700 bg-gray-900 px-3 py-1.5 text-sm outline-none focus:border-emerald-600"
                  aria-label="Search"
                />
              </form>
              {/* Compact search on small screens */}
              <form onSubmit={onSubmit} className="md:hidden flex items-center" role="search" aria-label="Site">
                <input
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search…"
                  className="w-36 rounded-md border border-gray-700 bg-gray-900 px-2 py-1.5 text-sm outline-none focus:border-emerald-600"
                  aria-label="Search"
                />
              </form>
            </>
          ) : (
            <a
              href="/auth/login"
              className="inline-flex items-center rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium hover:bg-emerald-500 focus-visible:outline-none"
            >
              Sign in
            </a>
          )}
        </div>
      </div>
    </header>
  );
}