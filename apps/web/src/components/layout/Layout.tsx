import * as React from 'react';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';

export function Layout({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  return (
    <div className="min-h-screen bg-bg text-text">
      <Navbar onMenu={() => setOpen((v) => !v)} />
      <div className="flex">
        <Sidebar open={open} onClose={() => setOpen(false)} />
        <main id="main" role="main" className="flex-1 p-4 md:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}