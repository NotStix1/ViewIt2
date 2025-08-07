import * as React from 'react';
import type { NormalizedItem } from '../../lib/apiClient';
import { useNavigate } from 'react-router-dom';

interface ContentCardProps {
  item: NormalizedItem;
  to: string | (() => string);
  className?: string;
}

const FALLBACK_IMG =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600"><rect width="100%" height="100%" fill="%231f2937"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="%239ca3af" font-size="20">No Image</text></svg>';

export function ContentCard({ item, to, className = '' }: ContentCardProps) {
  const navigate = useNavigate();
  const href = typeof to === 'function' ? to() : to;

  const handleActivate = () => {
    navigate(href);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleActivate();
    }
  };

  const title = item.title || 'Untitled';

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={title}
      onClick={handleActivate}
      onKeyDown={handleKeyDown}
      className={`group relative cursor-pointer rounded-md outline-none focus-visible:outline-none ${className}`}
    >
      <div className="aspect-[2/3] w-full overflow-hidden rounded-md bg-gray-900">
        <img
          src={item.imageUrl || FALLBACK_IMG}
          alt=""
          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
          loading="lazy"
          onError={(e) => {
            const img = e.currentTarget as HTMLImageElement;
            if (img.src !== FALLBACK_IMG) img.src = FALLBACK_IMG;
          }}
        />
      </div>
      <div className="mt-2 line-clamp-2 text-sm text-gray-200" aria-hidden="true">{title}</div>
      {/* Visible outline for keyboard focus using global focus-visible rules */}
      <span className="absolute inset-0 rounded-md ring-0 ring-emerald-500 ring-offset-[3px] ring-offset-[rgb(var(--color-bg))] pointer-events-none focus-visible:ring-2" />

      <div className="pointer-events-none absolute inset-0 hidden items-end justify-center bg-black/30 p-3 text-sm text-white group-hover:flex">
        View
      </div>
    </div>
  );
}

export default ContentCard;