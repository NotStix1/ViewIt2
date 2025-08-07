import * as React from 'react';
import type { Category } from '../../lib/apiClient';

interface CategoryListProps {
  categories?: Category[];
  loading?: boolean;
  selectedCategoryId?: string | number | null;
  onSelect: (id: string | number | null) => void;
  className?: string;
}

export function CategoryList({
  categories,
  loading,
  selectedCategoryId = null,
  onSelect,
  className = ''
}: CategoryListProps) {
  if (loading) {
    return (
      <div className={`flex items-center gap-2 overflow-x-auto ${className}`} aria-label="Loading categories">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-8 w-20 shrink-0 animate-pulse rounded-full bg-gray-800/70" />
        ))}
      </div>
    );
  }

  if (!categories || categories.length === 0) {
    return <div className={`text-sm text-muted ${className}`}>No categories</div>;
  }

  const isSelected = (id: string | number | null) => {
    if (id === null && (selectedCategoryId === null || selectedCategoryId === undefined)) return true;
    return String(selectedCategoryId) === String(id);
  };

  const base =
    'shrink-0 rounded-full px-3 py-1.5 text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500';
  const selected = 'bg-emerald-600 text-white';
  const idle = 'bg-gray-800 hover:bg-gray-700 text-gray-100';

  return (
    <nav className={`flex items-center gap-2 overflow-x-auto ${className}`} aria-label="Categories">
      <button
        type="button"
        className={`${base} ${isSelected(null) ? selected : idle}`}
        onClick={() => onSelect(null)}
      >
        All
      </button>
      {categories.map((c) => (
        <button
          key={String(c.id)}
          type="button"
          className={`${base} ${isSelected(c.id) ? selected : idle}`}
          onClick={() => onSelect(c.id)}
        >
          {c.name}
          {typeof c.count === 'number' ? <span className="ml-1 text-xs opacity-80">({c.count})</span> : null}
        </button>
      ))}
    </nav>
  );
}

export default CategoryList;