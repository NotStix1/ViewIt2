import * as React from 'react';
// Local project already uses react-query in Home.tsx, import path is '@tanstack/react-query'
import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { api, type ContentType, type FavoriteItem } from '../../lib/apiClient';
import { useProfileId } from './useProfileId';

type UseFavoriteParams = {
  contentId: string;
  contentType: ContentType;
  title?: string;
  poster?: string | null;
};

type FavoritesList = { items: FavoriteItem[] };

export function useFavorite({ contentId, contentType, title, poster }: UseFavoriteParams) {
  const profileId = useProfileId();
  const queryClient = useQueryClient();

  const listKeyBase: QueryKey = React.useMemo(
    () => ['userData', 'favorites', profileId],
    [profileId]
  );

  const { data } = useQuery<FavoritesList>({
    queryKey: [...listKeyBase, { page: 1, limit: 200, contentType: 'all' }],
    enabled: Boolean(profileId),
    queryFn: async (): Promise<FavoritesList> => {
      if (!profileId) return { items: [] };
      const res = await api.userData.favorites.list(profileId, { page: 1, limit: 200 });
      if (res.ok && res.data) {
        const anyData: any = res.data as any;
        const items: FavoriteItem[] = Array.isArray(anyData) ? anyData : anyData.items ?? [];
        return { items };
      }
      return { items: [] };
    },
    staleTime: 15_000
  });

  const isFavorite = React.useMemo<boolean>(() => {
    const items = data?.items ?? [];
    return items.some((f: FavoriteItem) => f.contentId === contentId && f.contentType === contentType);
  }, [data, contentId, contentType]);

  const addMut = useMutation({
    mutationFn: async () => {
      if (!profileId) return { ok: false as const };
      return api.userData.favorites.add({
        profileId,
        contentId,
        contentType,
        title: title ?? `${contentType} ${contentId}`,
        poster: poster ?? undefined
      });
    },
    onSuccess: () => {
      if (!profileId) return;
      queryClient.invalidateQueries({ queryKey: listKeyBase });
    }
  });

  const removeMut = useMutation({
    mutationFn: async () => {
      if (!profileId) return { ok: false as const };
      return api.userData.favorites.remove({
        profileId,
        contentId,
        contentType
      });
    },
    onSuccess: () => {
      if (!profileId) return;
      queryClient.invalidateQueries({ queryKey: listKeyBase });
    }
  });

  async function toggleFavorite() {
    if (!profileId) return;
    if (!isFavorite) {
      await addMut.mutateAsync();
    } else {
      await removeMut.mutateAsync();
    }
  }

  return {
    isFavorite,
    toggleFavorite,
    adding: addMut.isPending,
    removing: removeMut.isPending,
    busy: addMut.isPending || removeMut.isPending
  };
}