import * as React from 'react';
import { useParams } from 'react-router-dom';
import { api, type EpgEntry } from '../../lib/apiClient';
import { useSelectedAccount } from '../../lib/iptvStore';
import { Button } from '../../components/ui/Button';
import { HlsPlayer } from '../../components/media/HlsPlayer';
import EpgList from '../../components/iptv/EpgList';
import { SectionHeader } from '../../components/iptv/_shared';

export function LiveDetail() {
  const { id = '' } = useParams();
  const { selectedAccountId } = useSelectedAccount();

  const [epg, setEpg] = React.useState<EpgEntry[] | undefined>(undefined);
  const [epgLoading, setEpgLoading] = React.useState(false);
  const [epgError, setEpgError] = React.useState<string | null>(null);

  const [streamUrl, setStreamUrl] = React.useState<string | null>(null);
  const [playError, setPlayError] = React.useState<string | null>(null);
  const [resolving, setResolving] = React.useState(false);

  React.useEffect(() => {
    async function load() {
      if (!selectedAccountId || !id) {
        setEpg(undefined);
        return;
      }
      setEpgLoading(true);
      setEpgError(null);
      const res = await api.iptv.content.epg(selectedAccountId, id, 24);
      if (res.ok && res.data) {
        setEpg(res.data);
      } else {
        setEpgError(res.error || 'Failed to load EPG');
        setEpg([]);
      }
      setEpgLoading(false);
    }
    load();
  }, [selectedAccountId, id]);

  async function onPlay() {
    if (!selectedAccountId || !id) return;
    setResolving(true);
    setPlayError(null);
    const res = await api.iptv.content.streamUrl(selectedAccountId, 'live', id, 'm3u8');
    setResolving(false);
    if (res.ok && res.data) {
      setStreamUrl(res.data.url);
    } else {
      setPlayError(res.error || 'Failed to resolve stream URL');
      setStreamUrl(null);
    }
  }

  return (
    <section className="space-y-4">
      <SectionHeader title="Live Channel" />
      {!selectedAccountId ? (
        <div className="text-sm text-muted">Select an account on the Live page to load details.</div>
      ) : null}

      <div className="card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Channel {id}</h2>
          <Button onClick={onPlay} disabled={!selectedAccountId || resolving}>
            {resolving ? 'Resolving…' : streamUrl ? 'Reload' : 'Play'}
          </Button>
        </div>

        <div className="aspect-video w-full bg-black/60 rounded-md overflow-hidden">
          {streamUrl ? <HlsPlayer src={streamUrl} /> : (
            <div className="grid h-full place-items-center text-sm text-muted">
              Click Play to start playback
            </div>
          )}
        </div>
        {playError ? <div className="text-sm text-red-400">{playError}</div> : null}
      </div>

      <div className="card p-4">
        <h3 className="mb-2 font-semibold">Upcoming programs</h3>
        <EpgList entries={epg} loading={epgLoading} />
        {epgError ? <div className="mt-2 text-sm text-red-400">{epgError}</div> : null}
      </div>
    </section>
  );
}

export default LiveDetail;