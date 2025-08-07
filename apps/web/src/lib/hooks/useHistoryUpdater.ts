import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, type ContentType } from '../../lib/apiClient';
import { useProfileId } from './useProfileId';

type Params = {
  contentId: string;
  contentType: Extract<ContentType, 'MOVIE' | 'SERIES'>;
  durationSeconds: number | null;
  title?: string;
  poster?: string | null;
};

export function useHistoryUpdater({ contentId, contentType, durationSeconds, title, poster }: Params) {
  const profileId = useProfileId();
  const queryClient = useQueryClient();
  const lastSentRef = React.useRef<number>(0);
  const runningRef = React.useRef<boolean>(false);

  const upsertMut = useMutation({
    mutationFn: async (positionSeconds: number) => {
      if (!profileId) return { ok: false as const };
      const dur = Math.max(1, Math.floor(durationSeconds ?? 0));
      const pos = Math.max(0, Math.floor(positionSeconds));
      return api.userData.history.upsert({
        profileId,
        contentId,
        contentType,
        positionSeconds: pos,
        durationSeconds: dur
      });
    },
    onSuccess: () => {
      if (!profileId) return;
      // Invalidate or prefetch the history list for this profile
      queryClient.invalidateQueries({ queryKey: ['userData', 'history', profileId] });
    }
  });

  function start() {
    runningRef.current = true;
  }
  function stop() {
    runningRef.current = false;
  }

  async function onTimeUpdate(currentSeconds: number) {
    if (!profileId) return;
    if (!runningRef.current) return;
    // duration guard; contentType is already narrowed to MOVIE | SERIES by Params type
    if (durationSeconds == null) return;
    const now = Date.now();
    if (now - lastSentRef.current < 10_000) return; // throttle 10s
    lastSentRef.current = now;
    await upsertMut.mutateAsync(currentSeconds);
  }

  return {
    start,
    stop,
    onTimeUpdate,
    busy: upsertMut.isPending
  };
}