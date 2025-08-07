import * as React from 'react';
import Hls from 'hls.js';
import { getEnv } from '../../config/env';

export interface HlsPlayerProps {
  src?: string;
  className?: string;
  onTimeUpdate?: (currentSeconds: number, durationSeconds: number) => void;
  onPlayStateChange?: (playing: boolean) => void;
}

export function HlsPlayer({ src, className = '', onTimeUpdate, onPlayStateChange }: HlsPlayerProps) {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const [error, setError] = React.useState<string | null>(null);
  const { VITE_DEMO_HLS_URL } = getEnv();
  const effectiveSrc = src || VITE_DEMO_HLS_URL;

  React.useEffect(() => {
    let hls: Hls | null = null;

    function teardown(el: HTMLVideoElement | null) {
      if (hls) {
        hls.destroy();
        hls = null;
      }
      if (el) {
        try {
          el.pause();
          el.removeAttribute('src');
          el.load();
        } catch {
          /* ignore */
        }
      }
    }

    async function setup() {
      try {
        // Reset previous
        setError(null);
        const el = videoRef.current;
        if (!el) return;
        if (el.canPlayType('application/vnd.apple.mpegURL')) {
          el.src = effectiveSrc;
        } else if (Hls.isSupported()) {
          hls = new Hls({ enableWorker: true });
          hls.loadSource(effectiveSrc);
          hls.attachMedia(el);
        } else {
          setError('HLS is not supported in this browser.');
        }
      } catch (e: any) {
        setError(e?.message || 'Failed to initialize HLS');
      }
    }

    setup();

    return () => {
      teardown(videoRef.current);
    };
  }, [effectiveSrc]);

  React.useEffect(() => {
    const el = videoRef.current;
    if (!el) return;

    const handleTime = () => {
      if (!onTimeUpdate) return;
      const pos = Math.floor(el.currentTime || 0);
      const dur = Math.max(Math.floor(el.duration || 0), 0);
      onTimeUpdate(pos, dur);
    };
    const handlePlay = () => onPlayStateChange?.(true);
    const handlePause = () => onPlayStateChange?.(false);

    el.addEventListener('timeupdate', handleTime);
    el.addEventListener('playing', handlePlay);
    el.addEventListener('pause', handlePause);
    el.addEventListener('ended', handlePause);

    return () => {
      el.removeEventListener('timeupdate', handleTime);
      el.removeEventListener('playing', handlePlay);
      el.removeEventListener('pause', handlePause);
      el.removeEventListener('ended', handlePause);
    };
  }, [onTimeUpdate, onPlayStateChange]);

  return (
    <div className={`relative h-full w-full ${className}`}>
      <video
        ref={videoRef}
        className="h-full w-full rounded-md bg-black"
        controls
        playsInline
        // Do not autoplay; user must click Play in parent
        autoPlay={false}
        muted={false}
      />
      {error ? (
        <div className="absolute inset-0 grid place-items-center">
          <div className="rounded-md bg-black/70 px-4 py-3 text-sm text-red-300">{error}</div>
        </div>
      ) : null}
    </div>
  );
}

export default HlsPlayer;