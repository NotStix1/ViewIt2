import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type HistoryItem, type FavoriteItem, type DiscoverItem } from '../lib/apiClient';
import { profileStore } from '../lib/profileStore';
import { iptvStore } from '../lib/iptvStore';
import ContentRail from '../components/iptv/ContentRail';
import ProgressBar from '../components/iptv/ProgressBar';
import ContentGrid from '../components/iptv/ContentGrid';

const PAGE_SIZE = 12;

type RailItem = {
  id: string;
  title: string;
  imageUrl?: string;
  _contentType: 'MOVIE' | 'SERIES' | 'LIVE';
  _progress?: { pos: number; dur: number };
};

export function Home() {
  const [, force] = React.useReducer((x: number) => x + 1, 0);
  const queryClient = useQueryClient();
  React.useEffect(() => {
    const unsub = profileStore.subscribe(() => {
      force();
      const pid = profileStore.getSelectedId();
      if (pid) {
        // Invalidate user rails when profile switches
        queryClient.invalidateQueries({ queryKey: ['userData', 'favorites', pid] });
        queryClient.invalidateQueries({ queryKey: ['userData', 'history', pid] });
      }
    });
    return () => {
      unsub();
    };
  }, [queryClient]);
  const profileId = profileStore.getSelectedId();
  const accountId = iptvStore.getSelectedAccountId();

  const { data: trendingData, isLoading: trendingLoading } = useQuery<{ items: DiscoverItem[] }>({
    queryKey: ['iptv', 'discover', 'trending', accountId, { limit: 24 }],
    queryFn: async () => {
      if (!accountId) return { items: [] as DiscoverItem[] };
      const res = await api.iptv.discover.trending(accountId, { limit: 24 });
      return res.ok && res.data ? res.data : { items: [] as DiscoverItem[] };
    },
    enabled: Boolean(accountId),
    staleTime: 15_000
  });

  const { data: historyResp, isLoading: histLoading } = useQuery<{ items: HistoryItem[] }>({
    queryKey: ['userData', 'history', profileId, { page: 1, limit: PAGE_SIZE }],
    queryFn: async () => {
      if (!profileId) return { items: [] as HistoryItem[] };
      const res = await api.userData.history.list(profileId, { page: 1, limit: PAGE_SIZE });
      const anyData: any = res.ok && res.data ? res.data : { items: [] };
      const items: HistoryItem[] = Array.isArray(anyData) ? anyData : anyData.items ?? [];
      return { items };
    },
    enabled: Boolean(profileId),
    staleTime: 15_000
  });

  const { data: favResp, isLoading: favLoading } = useQuery<{ items: FavoriteItem[] }>({
    queryKey: ['userData', 'favorites', profileId, { page: 1, limit: PAGE_SIZE }],
    queryFn: async () => {
      if (!profileId) return { items: [] as FavoriteItem[] };
      const res = await api.userData.favorites.list(profileId, { page: 1, limit: PAGE_SIZE });
      const anyData: any = res.ok && res.data ? res.data : { items: [] };
      const items: FavoriteItem[] = Array.isArray(anyData) ? anyData : anyData.items ?? [];
      return { items };
    },
    enabled: Boolean(profileId),
    staleTime: 15_000
  });

  const continueWatchingItems: RailItem[] =
    (historyResp?.items || [])
      .slice()
      .sort((a: HistoryItem, b: HistoryItem) => (b.lastWatchedAt ? Date.parse(b.lastWatchedAt) : 0) - (a.lastWatchedAt ? Date.parse(a.lastWatchedAt) : 0))
      .map((it: HistoryItem): RailItem => ({
        id: it.contentId,
        title: it.title || 'Untitled',
        imageUrl: it.poster || undefined,
        _progress: { pos: it.positionSeconds, dur: it.durationSeconds },
        _contentType: it.contentType
      }));

  const favoriteItems: RailItem[] = (favResp?.items || []).map((it: FavoriteItem): RailItem => ({
    id: it.contentId,
    title: it.title,
    imageUrl: it.poster || undefined,
    _contentType: it.contentType
  }));

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold">Welcome to ViewIt</h1>
      <p className="text-muted">
        Explore Live channels, Movies, and Series. Use the sidebar to navigate.
      </p>

      {accountId ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-medium">Trending</h2>
            <a href="/search" className="text-sm text-emerald-500 hover:underline">See all</a>
          </div>
          <ContentGrid
            items={trendingData?.items as any}
            loading={trendingLoading}
            emptyMessage="No trending items right now."
            page={1}
            limit={24}
            onPageChange={() => {}}
            buildHref={(it: any) => {
              const t = (it as DiscoverItem).type;
              if (t === 'MOVIE') return `/movies/${it.id}`;
              if (t === 'SERIES') return `/series/${it.id}`;
              return `/live/${it.id}`;
            }}
          />
        </div>
      ) : null}

      {profileId ? (
        <div className="space-y-8">
          <ContentRail
            title="Continue Watching"
            items={continueWatchingItems}
            loading={histLoading}
            emptyMessage="No watch history yet. Start playing a movie or series."
            renderProgress={(item) =>
              item._progress ? (
                <ProgressBar positionSeconds={item._progress.pos} durationSeconds={item._progress.dur} />
              ) : null
            }
            buildHref={(item) => {
              const t = item._contentType;
              if (t === 'MOVIE') return `/movies/${item.id}`;
              if (t === 'SERIES') return `/series/${item.id}`;
              return `/live/${item.id}`;
            }}
          />

          <ContentRail
            title="Favorites"
            items={favoriteItems}
            loading={favLoading}
            emptyMessage="No favorites yet. Add some from detail pages."
            buildHref={(item) => {
              const t = item._contentType;
              if (t === 'MOVIE') return `/movies/${item.id}`;
              if (t === 'SERIES') return `/series/${item.id}`;
              return `/live/${item.id}`;
            }}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="card p-4">
            <h2 className="mb-2 text-lg font-medium">Live</h2>
            <p className="text-sm text-muted">Watch live channels with adaptive HLS playback.</p>
          </div>
          <div className="card p-4">
            <h2 className="mb-2 text-lg font-medium">Movies</h2>
            <p className="text-sm text-muted">Browse trending and popular films.</p>
          </div>
          <div className="card p-4">
            <h2 className="mb-2 text-lg font-medium">Series</h2>
            <p className="text-sm text-muted">Binge your favorite shows.</p>
          </div>
        </div>
      )}
    </section>
  );
}