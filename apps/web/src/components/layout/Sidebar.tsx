import * as React from 'react';

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <>
      {/* Overlay for mobile */}
      <div
        className={`fixed inset-0 z-30 bg-black/50 transition-opacity md:hidden ${open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        id="sidebar"
        aria-label="Sidebar"
        role="complementary"
        className={`fixed z-40 inset-y-0 left-0 w-64 transform bg-[rgb(var(--color-card))] border-r border-gray-800 p-4 transition-transform md:static md:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <nav className="space-y-1 text-sm" aria-label="Secondary">
          <a href="/" className="block rounded px-3 py-2 hover:bg-gray-800 focus-visible:outline-none">
            Home
          </a>
          <a href="/live" className="block rounded px-3 py-2 hover:bg-gray-800 focus-visible:outline-none">
            Live
          </a>
          <a href="/movies" className="block rounded px-3 py-2 hover:bg-gray-800 focus-visible:outline-none">
            Movies
          </a>
          <a href="/series" className="block rounded px-3 py-2 hover:bg-gray-800 focus-visible:outline-none">
            Series
          </a>
          <a href="/profiles" className="block rounded px-3 py-2 hover:bg-gray-800 focus-visible:outline-none">
            Profiles
          </a>
        </nav>
      </aside>
    </>
  );
}