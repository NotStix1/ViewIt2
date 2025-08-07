import * as React from 'react';

export default function ProgressBar({
  positionSeconds,
  durationSeconds,
  className = ''
}: {
  positionSeconds: number;
  durationSeconds: number;
  className?: string;
}) {
  const pos = Math.max(0, positionSeconds || 0);
  const dur = Math.max(1, durationSeconds || 1);
  const pct = Math.max(0, Math.min(100, Math.round((pos / dur) * 100)));

  return (
    <div className={`h-1.5 w-full rounded bg-gray-800 ${className}`} aria-label="Progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div
        className="h-full rounded bg-emerald-500 transition-[width] duration-300"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}