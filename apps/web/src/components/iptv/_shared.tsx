import * as React from 'react';

export function LoadingInline({ className = '' }: { className?: string }) {
  return <div className={`h-5 w-24 animate-pulse rounded bg-gray-800/70 ${className}`} />;
}

export function EmptyInline({ message = 'Nothing to show', className = '' }: { message?: string; className?: string }) {
  return <div className={`text-sm text-muted ${className}`}>{message}</div>;
}

export function SkeletonRow({ className = '' }: { className?: string }) {
  return <div className={`h-10 w-full animate-pulse rounded bg-gray-800/70 ${className}`} />;
}

export function SectionHeader({
  title,
  right
}: {
  title: string;
  right?: React.ReactNode;
}) {
  return (
    <header className="flex items-center justify-between">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {right}
    </header>
  );
}