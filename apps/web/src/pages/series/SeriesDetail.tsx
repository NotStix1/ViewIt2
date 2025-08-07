import * as React from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../../lib/apiClient';
import { useSelectedAccount } from '../../lib/iptvStore';
import { Button } from '../../components/ui/Button';
import { HlsPlayer } from '../../components/media/HlsPlayer';
import { SectionHeader } from '../../components/iptv/_shared';
import { useFavorite } from '../../lib/hooks/useFavorite';
import { useHistoryUpdater } from '../../lib/hooks/useHistoryUpdater';
import { useProfileId } from '../../lib/hooks/useProfileId';

export function SeriesDetail() {
  const { id = '' } = useParams();
  const { selectedAccountId } = useSelectedAccount();
  const profileId = useProfileId();

  const [streamUrl, setStreamUrl] = React.useState<string | null>(null);
  const [playError, setPlayError] = React.useState<string | null>(null);
  const [resolving, setResolving] = React.useState(false);

  const title = `Series ${id}`;
  const { isFavorite, toggleFavorite, busy: favBusy } = useFavorite({
    contentId: id,
    contentType: 'SERIES',
    title
  });

  const historyUpdater = useHistoryUpdater({
    contentId: id,
    contentType: 'SERIES',
    durationSeconds: null
  });

  async function onPlay() {
    if (!selectedAccountId || !id) return;
    setResolving(true);
    setPlayError(null);
    const res = await api.iptv.content.streamUrl(selectedAccountId, 'series', id, 'm3u8');
    setResolving(false);
    if (res.ok && res.data) {
      setStreamUrl(res.data.url);
      historyUpdater.start();
    } else {
      setPlayError(res.error || 'Failed to resolve stream URL');
      setStreamUrl(null);
      historyUpdater.stop();
    }
  }

  // Fallback interval (no-op placeholder)
  React.useEffect(() => {
    let t: any;
    if (streamUrl) {
      t = setInterval(() => {}, 5_000);
    }
    return () => {
      if (t) clearInterval(t);
    };
  }, [streamUrl]);

  return (
    <section className="space-y-4">
      <SectionHeader title="Series" right={
        <Button onClick={toggleFavorite} disabled={!profileId || favBusy}>
          {isFavorite ? '★ Favorited' : '☆ Favorite'}
        </Button>
      } />
      {!selectedAccountId ? (
        <div className="text-sm text-muted">Select an account on the Series page to load details.</div>
      ) : null}

      <div className="card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">{title}</h2>
          <Button onClick={onPlay} disabled={!selectedAccountId || resolving}>
            {resolving ? 'Resolving…' : streamUrl ? 'Reload' : 'Play'}
          </Button>
        </div>

        <div className="aspect-video w-full bg-black/60 rounded-md overflow-hidden">
          {streamUrl ? (
            <div className="relative h-full w-full">
              <HlsPlayer src={streamUrl} />
            </div>
          ) : (
            <div className="grid h-full place-items-center text-sm text-muted">
              Click Play to start playback
            </div>
          )}
        </div>
        {playError ? <div className="text-sm text-red-400">{playError}</div> : null}
      </div>

      <div className="card p-4">
        <h3 className="mb-2 font-semibold">Overview</h3>
        <p className="text-sm text-muted">Seasons and episodes will be added in a later pass. For now, basic metadata only.</p>
      </div>
    </section>
  );
}

export default SeriesDetail;