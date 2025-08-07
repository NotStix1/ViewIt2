import * as React from 'react';
import type { NormalizedItem } from '../../lib/apiClient';
import ContentCard from './ContentCard';

interface ContentGridProps {
  items?: NormalizedItem[];
  loading?: boolean;
  emptyMessage?: string;
  page: number;
  limit: number;
  onPageChange: (nextPage: number) => void;
  buildHref: (item: NormalizedItem) => string;
  className?: string;
}

function SkeletonCard() {
  return <div className="aspect-[2/3] w-full animate-pulse rounded-md bg-gray-800/70" />;
}

export function ContentGrid({
  items,
  loading,
  emptyMessage = 'Nothing to show',
  page,
  limit,
  onPageChange,
  buildHref,
  className = ''
}: ContentGridProps) {
  const totalSkeletons = Math.min(limit, 24);
  const itemCount = items?.length ?? 0;

  return (
    <div className={`space-y-4 ${className}`}>
      <div
        role="grid"
        aria-busy={loading ? 'true' : 'false'}
        aria-live="polite"
        className="grid grid-cols-2 gap-3 xs:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8"
      >
        {loading
          ? Array.from({ length: totalSkeletons }).map((_, i) => <SkeletonCard key={i} />)
          : itemCount > 0
          ? items!.map((it) => (
              <ContentCard key={it.id} item={it} to={buildHref(it)} className="w-full" />
            ))
          : null}
      </div>

      {!loading && (!items || items.length === 0) ? (
        <div className="text-sm text-muted">{emptyMessage}</div>
      ) : null}

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          className="btn bg-gray-700 text-white hover:bg-gray-600 disabled:opacity-50"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1 || loading}
        >
          Prev
        </button>
        <span className="text-sm text-muted" aria-live="polite">
          Page <strong>{page}</strong>
        </span>
        <button
          type="button"
          className="btn bg-gray-700 text-white hover:bg-gray-600 disabled:opacity-50"
          onClick={() => onPageChange(page + 1)}
          disabled={loading}
        >
          Next
        </button>
      </div>
    </div>
  );
}

export default ContentGrid;