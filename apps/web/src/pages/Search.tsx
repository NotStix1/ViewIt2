import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, type DiscoverItem } from '../lib/apiClient';
import { iptvStore } from '../lib/iptvStore';
import ContentGrid from '../components/iptv/ContentGrid';

function useQueryParam(name: string) {
  const [value, setValue] = React.useState<string>(() => {
    const u = new URL(window.location.href);
    return u.searchParams.get(name) ?? '';
  });

  React.useEffect(() => {
    const onPop = () => {
      const u = new URL(window.location.href);
      setValue(u.searchParams.get(name) ?? '');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [name]);

  return [value, (v: string) => setValue(v)] as const;
}

export default function Search() {
  const accountId = iptvStore.getSelectedAccountId();
  const [rawQ, setRawQ] = useQueryParam('q');

  // Local state for input with 300ms debounce
  const [input, setInput] = React.useState<string>(rawQ || '');
  React.useEffect(() => setInput(rawQ || ''), [rawQ]);

  const [types, setTypes] = React.useState<Array<'live' | 'movie' | 'series'>>(['live', 'movie', 'series']);

  // Debounce
  const [debounced, setDebounced] = React.useState(input);
  React.useEffect(() => {
    const id = setTimeout(() => setDebounced(input), 300);
    return () => clearTimeout(id);
  }, [input]);

  const { data, isLoading } = useQuery<{ items: DiscoverItem[] }>({
    queryKey: ['iptv', 'discover', 'search', accountId, debounced, types.join(','), { limit: 48 }],
    queryFn: async () => {
      if (!accountId) return { items: [] as DiscoverItem[] };
      if (!debounced || debounced.trim().length < 2) return { items: [] as DiscoverItem[] };
      const res = await api.iptv.discover.search(accountId, debounced.trim(), { types, limit: 48 });
      return res.ok && res.data ? res.data : { items: [] as DiscoverItem[] };
    },
    enabled: Boolean(accountId),
    staleTime: 10_000
  });

  const toggleType = (t: 'live' | 'movie' | 'series') => {
    setTypes((prev) => {
      if (prev.includes(t)) return prev.filter((x) => x !== t);
      return [...prev, t];
    });
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const next = new URL(window.location.href);
    if (input.trim()) next.searchParams.set('q', input.trim());
    else next.searchParams.delete('q');
    window.history.pushState({}, '', next.toString());
  };

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">Search</h1>

      <form onSubmit={onSubmit} className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Search live, movies, series"
          className="min-w-[240px] flex-1 rounded-md border border-gray-700 bg-gray-900 px-3 py-2 text-sm outline-none focus:border-emerald-600"
        />
        <div className="flex items-center gap-2 text-sm">
          {(['live', 'movie', 'series'] as const).map((t) => {
            const active = types.includes(t);
            return (
              <button
                key={t}
                type="button"
                onClick={() => toggleType(t)}
                className={`rounded-full px-3 py-1.5 ${active ? 'bg-emerald-600 text-white' : 'bg-gray-800 text-muted hover:bg-gray-700'}`}
              >
                {t.toUpperCase()}
              </button>
            );
          })}
        </div>
        <button
          type="submit"
          className="rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium hover:bg-emerald-500"
        >
          Apply
        </button>
      </form>

      <ContentGrid
        items={data?.items as any}
        loading={isLoading}
        emptyMessage={debounced.trim().length < 2 ? 'Type at least 2 characters to search' : 'No results'}
        page={1}
        limit={48}
        onPageChange={() => {}}
        buildHref={(it: any) => {
          const t = (it as DiscoverItem).type;
          if (t === 'MOVIE') return `/movies/${it.id}`;
          if (t === 'SERIES') return `/series/${it.id}`;
          return `/live/${it.id}`;
        }}
        className="pt-2"
      />
    </section>
  );
}