import * as React from 'react';
import type { EpgEntry } from '../../lib/apiClient';

interface EpgListProps {
  entries?: EpgEntry[];
  loading?: boolean;
  className?: string;
  hours?: number;
}

function formatRange(startIso: string, endIso: string) {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const pad = (n: number) => String(n).padStart(2, '0');
  const s = `${pad(start.getHours())}:${pad(start.getMinutes())}`;
  const e = `${pad(end.getHours())}:${pad(end.getMinutes())}`;
  return `${s} - ${e}`;
}

function isNow(startIso: string, endIso: string) {
  const now = Date.now();
  return now >= new Date(startIso).getTime() && now <= new Date(endIso).getTime();
}

export function EpgList({ entries, loading, className = '' }: EpgListProps) {
  if (loading) {
    return (
      <div className={`space-y-2 ${className}`}>
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-10 animate-pulse rounded-md bg-gray-800/70" />
        ))}
      </div>
    );
  }

  if (!entries || entries.length === 0) {
    return <div className={`text-sm text-muted ${className}`}>No upcoming programs</div>;
  }

  return (
    <ul className={`divide-y divide-gray-800 rounded-md border border-gray-800 ${className}`}>
      {entries.map((e) => {
        const now = isNow(e.start, e.end);
        return (
          <li key={`${e.id ?? e.start}-${e.end}`} className="flex items-center gap-3 p-3">
            <div className="w-32 shrink-0 text-xs text-gray-400">{formatRange(e.start, e.end)}</div>
            <div className="flex-1">
              <div className="text-sm text-gray-100">{e.title}</div>
              {e.description ? <div className="text-xs text-gray-400">{e.description}</div> : null}
            </div>
            {now ? <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-xs text-white">Now</span> : null}
          </li>
        );
      })}
    </ul>
  );
}

export default EpgList;