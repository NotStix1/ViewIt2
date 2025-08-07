import * as React from 'react';
import type { NormalizedItem } from '../../lib/apiClient';
import ContentCard from './ContentCard';
import { EmptyInline, LoadingInline } from './_shared';

type RailItem = Pick<NormalizedItem, 'id' | 'title' | 'imageUrl'> & {
  _contentType?: 'MOVIE' | 'SERIES' | 'LIVE';
  _progress?: { pos: number; dur: number };
};

export default function ContentRail({
  title,
  items,
  loading,
  emptyMessage = 'Nothing to show',
  buildHref,
  renderProgress
}: {
  title: string;
  items: RailItem[];
  loading?: boolean;
  emptyMessage?: string;
  buildHref: (item: RailItem) => string;
  renderProgress?: (item: RailItem) => React.ReactNode;
}) {
  const scrollerRef = React.useRef<HTMLDivElement>(null);

  const scrollBy = (dir: 'start' | 'end') => {
    const el = scrollerRef.current;
    if (!el) return;
    const amount = Math.floor(el.clientWidth * 0.9);
    el.scrollBy({ left: dir === 'start' ? -amount : amount, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  return (
    <section className="space-y-3">
      <header className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{title}</h2>
        {!loading && items.length > 0 ? (
          <div className="hidden gap-2 sm:flex">
            <button
              type="button"
              className="btn bg-gray-800 text-sm hover:bg-gray-700"
              onClick={() => scrollBy('start')}
              aria-label="Scroll to start"
            >
              ◀
            </button>
            <button
              type="button"
              className="btn bg-gray-800 text-sm hover:bg-gray-700"
              onClick={() => scrollBy('end')}
              aria-label="Scroll to end"
            >
              ▶
            </button>
          </div>
        ) : null}
      </header>
      {loading ? (
        <div className="flex gap-3 overflow-hidden">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="w-36 shrink-0">
              <div className="aspect-[2/3] w-full rounded-md bg-gray-800/70 animate-pulse" />
              <LoadingInline className="mt-2" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyInline message={emptyMessage} />
      ) : (
        <div
          ref={scrollerRef}
          className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2"
          role="region"
          aria-label={`${title} carousel`}
          tabIndex={0}
        >
          {items.map((it) => (
            <div key={`${it.id}`} className="w-36 shrink-0 snap-start">
              <ContentCard item={{ id: it.id, title: it.title, imageUrl: it.imageUrl }} to={buildHref(it)} />
              {renderProgress ? <div className="mt-1">{renderProgress(it)}</div> : null}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}