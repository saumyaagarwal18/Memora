import React, { useEffect, useRef, useState } from 'react';
import { MusicTrack, ThemeConfig } from '../types/museum';
import { audioEngine } from '../lib/audioEngine';
import { loadMediaUrl, processAndStoreMediaFile } from '../lib/storage';
import {
  extractYoutubeId,
  getYoutubeThumbUrl,
  loadYoutubeIframeApi,
  YTPlayerInstance,
} from '../lib/youtubeHelper';
import {
  ChevronDown,
  ChevronUp,
  ListMusic,
  Music,
  Pause,
  Play,
  Plus,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Upload,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface Props {
  playlist: MusicTrack[];
  currentIndex: number;
  isPlaying: boolean;
  volume: number;
  repeat: boolean;
  shuffle: boolean;
  theme: ThemeConfig;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSelectTrack: (index: number) => void;
  onVolumeChange: (v: number) => void;
  onToggleRepeat: () => void;
  onToggleShuffle: () => void;
  onAddCustomTrack?: (track: MusicTrack, playNow?: boolean) => void;
}

export const MusicPlayer: React.FC<Props> = ({
  playlist,
  currentIndex,
  isPlaying,
  volume,
  repeat,
  shuffle,
  theme,
  onTogglePlay,
  onPrev,
  onNext,
  onSelectTrack,
  onVolumeChange,
  onToggleRepeat,
  onToggleShuffle,
  onAddCustomTrack,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [showPlaylist, setShowPlaylist] = useState(false);
  const [showVideo, setShowVideo] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(0);
  const [ytReady, setYtReady] = useState(false);
  const [ytError, setYtError] = useState(false);
  const [customYtUrl, setCustomYtUrl] = useState('');
  const [customYtTitle, setCustomYtTitle] = useState('');
  const [customMsg, setCustomMsg] = useState('');

  const ytMountRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const activeYtIdRef = useRef<string | null>(null);
  const latestPropsRef = useRef({ isPlaying, volume, repeat, playlistLength: playlist.length, onNext });
  latestPropsRef.current = { isPlaying, volume, repeat, playlistLength: playlist.length, onNext };

  const track = playlist[currentIndex] || playlist[0];
  const isYoutube = Boolean(track && track.sourceType === 'youtube' && track.youtubeId);

  // Sync volume to both Web Audio / HTMLAudioEngine and active YouTube player
  useEffect(() => {
    audioEngine.setVolume(volume);
    if (ytPlayerRef.current && ytReady) {
      try {
        ytPlayerRef.current.setVolume(Math.round(volume * 100));
        if (volume === 0) ytPlayerRef.current.mute();
        else ytPlayerRef.current.unMute();
      } catch {
        // Ignore transient YT bridge errors before ready
      }
    }
  }, [volume, ytReady]);

  // Persistent YouTube IFrame API controller (stays mounted even when player bar is collapsed!)
  useEffect(() => {
    let cancelled = false;

    if (!isYoutube || !track?.youtubeId) {
      // Pause YT when switching away to ambient or uploaded audio
      if (ytPlayerRef.current && ytReady) {
        try {
          ytPlayerRef.current.pauseVideo();
        } catch {
          // ignore
        }
      }
      setYtError(false);
      return;
    }

    const videoId = track.youtubeId;
    audioEngine.pause();
    setYtError(false);

    loadYoutubeIframeApi().then((YT) => {
      if (cancelled || !YT || !YT.Player || !ytMountRef.current) return;

      if (ytPlayerRef.current) {
        if (activeYtIdRef.current !== videoId) {
          activeYtIdRef.current = videoId;
          try {
            ytPlayerRef.current.loadVideoById(videoId);
            if (!latestPropsRef.current.isPlaying) {
              window.setTimeout(() => ytPlayerRef.current?.pauseVideo(), 120);
            }
          } catch {
            // Recreate if iframe handle detached
          }
        } else if (latestPropsRef.current.isPlaying) {
          try {
            ytPlayerRef.current.playVideo();
          } catch {
            // ignore
          }
        } else {
          try {
            ytPlayerRef.current.pauseVideo();
          } catch {
            // ignore
          }
        }
        return;
      }

      // Create fresh persistent player node inside mount div
      ytMountRef.current.innerHTML = '';
      const playerEl = document.createElement('div');
      ytMountRef.current.appendChild(playerEl);
      activeYtIdRef.current = videoId;

      ytPlayerRef.current = new YT.Player(playerEl, {
        width: '100%',
        height: '100%',
        videoId,
        playerVars: {
          autoplay: latestPropsRef.current.isPlaying ? 1 : 0,
          controls: 1,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          origin: typeof window !== 'undefined' ? window.location.origin : '',
        },
        events: {
          onReady: (event) => {
            if (cancelled) return;
            setYtReady(true);
            const p = latestPropsRef.current;
            try {
              event.target.setVolume(Math.round(p.volume * 100));
              if (p.volume === 0) event.target.mute();
              else event.target.unMute();
              const d = event.target.getDuration();
              if (d > 0) setDuration(d);
              if (p.isPlaying) event.target.playVideo();
            } catch {
              // ignore
            }
          },
          onStateChange: (event) => {
            if (cancelled) return;
            if (event.data === YT.PlayerState.ENDED) {
              const p = latestPropsRef.current;
              if (p.playlistLength <= 1 && p.repeat) {
                try {
                  event.target.seekTo(0, true);
                  event.target.playVideo();
                } catch {
                  // ignore
                }
              } else {
                p.onNext();
              }
            } else if (event.data === YT.PlayerState.PLAYING) {
              const d = event.target.getDuration();
              if (d > 0) setDuration(d);
            }
          },
          onError: () => {
            if (!cancelled) setYtError(true);
          },
        },
      });
    });

    return () => {
      cancelled = true;
    };
  }, [isYoutube, track?.youtubeId]);

  // Cleanup YouTube player only on full unmount of MusicPlayer
  useEffect(() => {
    return () => {
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // ignore
        }
        ytPlayerRef.current = null;
      }
      audioEngine.pause();
    };
  }, []);

  // React to play/pause toggles cleanly for both YT and ambient/upload tracks
  useEffect(() => {
    if (!track) return;
    if (isYoutube) {
      audioEngine.pause();
      if (ytPlayerRef.current && ytReady) {
        try {
          if (isPlaying) ytPlayerRef.current.playVideo();
          else ytPlayerRef.current.pauseVideo();
        } catch {
          // ignore
        }
      }
      return;
    }

    if (isPlaying) {
      if (track.sourceType === 'upload' && track.audioSrc) {
        loadMediaUrl(track.audioSrc).then((url) => {
          audioEngine.play(track, url);
        });
      } else {
        audioEngine.play(track);
      }
    } else {
      audioEngine.pause();
    }
  }, [track, isPlaying, isYoutube, ytReady]);

  // Poll playback progress for active track (YouTube or ambient/upload)
  useEffect(() => {
    setElapsed(0);
    setDuration(track?.durationSec || 0);
    const id = window.setInterval(() => {
      if (isYoutube && ytPlayerRef.current && ytReady) {
        try {
          const cur = ytPlayerRef.current.getCurrentTime();
          const dur = ytPlayerRef.current.getDuration();
          if (Number.isFinite(cur)) setElapsed(cur);
          if (Number.isFinite(dur) && dur > 0) setDuration(dur);
        } catch {
          // ignore
        }
      } else {
        setElapsed(audioEngine.getElapsed());
      }
    }, 300);
    return () => window.clearInterval(id);
  }, [track?.id, track?.durationSec, isYoutube, ytReady]);

  const handleQuickYoutube = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddCustomTrack) return;
    const vidId = extractYoutubeId(customYtUrl);
    if (!vidId) {
      setCustomMsg('Paste a valid YouTube link.');
      return;
    }
    const newTrack: MusicTrack = {
      id: `yt-${Date.now().toString(36)}`,
      title: customYtTitle.trim() || 'Custom YouTube Song',
      artist: 'YouTube',
      durationSec: 240,
      sourceType: 'youtube',
      youtubeId: vidId,
      assignedRoom: 'all',
      coverAccent: theme.accentColor,
    };
    onAddCustomTrack(newTrack, true);
    setCustomYtUrl('');
    setCustomYtTitle('');
    setCustomMsg('');
    setShowPlaylist(false);
  };

  const handleQuickAudioUpload = async (file: File | undefined) => {
    if (!file || !onAddCustomTrack) return;
    const src = await processAndStoreMediaFile(file, 'music');
    const newTrack: MusicTrack = {
      id: `trk-${Date.now().toString(36)}`,
      title: file.name.replace(/\.[^.]+$/, ''),
      artist: 'Uploaded Audio',
      durationSec: 200,
      sourceType: 'upload',
      audioSrc: src,
      assignedRoom: 'all',
      coverAccent: theme.accentColor,
    };
    onAddCustomTrack(newTrack, true);
    setShowPlaylist(false);
  };

  if (!track) {
    if (!onAddCustomTrack) return null;
    return (
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center pointer-events-none">
        {showPlaylist && (
          <form
            onSubmit={handleQuickYoutube}
            className="mb-2 w-[330px] max-w-[92vw] rounded-xl p-3 shadow-xl pointer-events-auto space-y-2"
            style={{
              backgroundColor: `${theme.cardBgColor}F8`,
              border: `1px solid ${theme.paperBorderColor}`,
              color: theme.inkColor,
            }}
          >
            <p className="text-[11px] font-medium uppercase tracking-widest opacity-70">Play Any Song</p>
            <input
              type="text"
              placeholder="Song title (optional)"
              value={customYtTitle}
              onChange={(e) => setCustomYtTitle(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg text-xs border bg-white text-stone-900 border-stone-300"
            />
            <div className="flex gap-1.5">
              <input
                type="text"
                placeholder="Paste YouTube URL…"
                value={customYtUrl}
                onChange={(e) => {
                  setCustomYtUrl(e.target.value);
                  setCustomMsg('');
                }}
                className="flex-1 px-2.5 py-1.5 rounded-lg text-xs border bg-white text-stone-900 border-stone-300"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                style={{ backgroundColor: theme.accentColor, color: theme.accentTextColor }}
              >
                Play
              </button>
            </div>
            {customMsg && <p className="text-[11px] text-rose-600">{customMsg}</p>}
            <label className="w-full px-3 py-1.5 rounded-lg border border-dashed border-stone-400 text-[11px] flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-85">
              <Upload className="w-3.5 h-3.5" />
              <span>Or upload MP3 / WAV / M4A</span>
              <input
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => handleQuickAudioUpload(e.target.files?.[0])}
              />
            </label>
          </form>
        )}
        <button
          type="button"
          onClick={() => setShowPlaylist((s) => !s)}
          className="pointer-events-auto px-4 py-2 rounded-full shadow-lg text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
          style={{
            backgroundColor: `${theme.cardBgColor}F5`,
            border: `1px solid ${theme.paperBorderColor}`,
            color: theme.inkColor,
          }}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add YouTube or MP3 Music</span>
        </button>
      </div>
    );
  }

  const formatTime = (s: number) => {
    const safe = Math.max(0, Math.floor(s || 0));
    const mins = Math.floor(safe / 60);
    const secs = safe % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const displayDuration = duration > 0 ? duration : track.durationSec;
  const progressPct = displayDuration > 0 ? Math.min(100, (elapsed / displayDuration) * 100) : 0;

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center max-w-[94vw] pointer-events-none">
      {/* Playlist Drawer */}
      {showPlaylist && !collapsed && (
        <div
          className="mb-2 w-[340px] max-w-[92vw] rounded-xl p-2.5 shadow-xl pointer-events-auto studio-scroll max-h-72 overflow-y-auto space-y-2"
          style={{
            backgroundColor: `${theme.cardBgColor}F8`,
            border: `1px solid ${theme.paperBorderColor}`,
            color: theme.inkColor,
          }}
        >
          {onAddCustomTrack && (
            <form
              onSubmit={handleQuickYoutube}
              className="p-2 rounded-lg space-y-1.5 border"
              style={{ borderColor: `${theme.paperBorderColor}99`, backgroundColor: 'rgba(0,0,0,0.03)' }}
            >
              <p className="text-[10px] font-semibold uppercase tracking-widest opacity-70">
                Play Any YouTube Song or MP3
              </p>
              <input
                type="text"
                placeholder="Song title (optional)"
                value={customYtTitle}
                onChange={(e) => setCustomYtTitle(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-md text-xs border bg-white text-stone-900 border-stone-300"
              />
              <div className="flex gap-1.5">
                <input
                  type="text"
                  placeholder="Paste YouTube URL…"
                  value={customYtUrl}
                  onChange={(e) => {
                    setCustomYtUrl(e.target.value);
                    setCustomMsg('');
                  }}
                  className="flex-1 px-2.5 py-1.5 rounded-md text-xs border bg-white text-stone-900 border-stone-300"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer shrink-0"
                  style={{ backgroundColor: theme.accentColor, color: theme.accentTextColor }}
                >
                  Play
                </button>
              </div>
              {customMsg && <p className="text-[11px] text-rose-600">{customMsg}</p>}
              <label className="w-full px-2.5 py-1 rounded-md border border-dashed border-stone-400 text-[11px] flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-85">
                <Upload className="w-3 h-3" />
                <span>Upload MP3 / WAV / M4A</span>
                <input
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => handleQuickAudioUpload(e.target.files?.[0])}
                />
              </label>
            </form>
          )}
          <p
            className="px-1.5 pt-1 text-[10px] font-medium uppercase tracking-widest"
            style={{ color: theme.mutedTextColor }}
          >
            Museum Soundtrack
          </p>
          {playlist.map((t, idx) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                onSelectTrack(idx);
                setShowPlaylist(false);
              }}
              className="w-full text-left px-2.5 py-2 rounded-lg text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors"
              style={{
                backgroundColor: idx === currentIndex ? `${theme.accentColor}22` : 'transparent',
                color: theme.inkColor,
              }}
            >
              <span className="flex items-center gap-2 min-w-0">
                {t.sourceType === 'youtube' && t.youtubeId ? (
                  <img
                    src={getYoutubeThumbUrl(t.youtubeId)}
                    alt=""
                    className="w-7 h-5 rounded object-cover shrink-0"
                  />
                ) : (
                  <span
                    className="w-5 h-5 rounded flex items-center justify-center shrink-0"
                    style={{ backgroundColor: t.coverAccent || theme.accentColor }}
                  >
                    <Music className="w-3 h-3 text-white" />
                  </span>
                )}
                <span className="truncate font-medium">{t.title}</span>
              </span>
              <span className="text-[11px] tabular-nums opacity-60 shrink-0">
                {t.sourceType === 'youtube' ? 'YT' : formatTime(t.durationSec)}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Persistent YouTube Player Container — stays mounted even when collapsed so audio plays uninterrupted */}
      <div
        className={
          isYoutube && showVideo && !collapsed
            ? 'mb-2 w-[280px] h-[158px] rounded-xl overflow-hidden shadow-xl pointer-events-auto bg-black'
            : 'fixed bottom-0 right-0 w-[200px] h-[112px] opacity-[0.001] pointer-events-none overflow-hidden -z-10'
        }
        style={
          isYoutube && showVideo && !collapsed
            ? { border: `1px solid ${theme.paperBorderColor}` }
            : undefined
        }
        aria-hidden={!(isYoutube && showVideo && !collapsed)}
      >
        <div ref={ytMountRef} className="w-full h-full" />
      </div>

      {/* Inline error message if YouTube restricts embedding */}
      {isYoutube && ytError && !collapsed && (
        <div
          className="mb-1.5 px-3 py-1.5 rounded-lg text-[11px] pointer-events-auto shadow"
          style={{
            backgroundColor: `${theme.cardBgColor}F5`,
            border: `1px solid ${theme.paperBorderColor}`,
            color: theme.inkColor,
          }}
        >
          This YouTube video cannot be embedded. Try another video link in Creator Studio.
        </div>
      )}

      {/* Collapse Toggle Tab */}
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        aria-label={collapsed ? 'Show music player' : 'Hide music player'}
        className="mb-1 px-3 py-1 rounded-t-lg text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer pointer-events-auto transition-opacity hover:opacity-90"
        style={{
          backgroundColor: `${theme.cardBgColor}EB`,
          color: theme.mutedTextColor,
          borderTop: `1px solid ${theme.paperBorderColor}`,
          borderLeft: `1px solid ${theme.paperBorderColor}`,
          borderRight: `1px solid ${theme.paperBorderColor}`,
          borderBottom: collapsed ? `1px solid ${theme.paperBorderColor}` : 'none',
        }}
      >
        <Music className="w-3 h-3" />
        <span className="max-w-[180px] truncate">{collapsed ? track.title : 'Music'}</span>
        {collapsed ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
      </button>

      {/* Main Compact Player Bar (no backdrop-filter over WebGL!) */}
      {!collapsed && (
        <div
          className="pointer-events-auto flex items-center gap-3 px-4 py-2.5 rounded-2xl shadow-[0_14px_38px_rgba(24,14,18,0.2)] w-[min(560px,92vw)]"
          style={{
            backgroundColor: `${theme.cardBgColor}F5`,
            border: `1px solid ${theme.paperBorderColor}`,
            color: theme.inkColor,
          }}
        >
          {/* Album swatch or YouTube thumbnail */}
          {isYoutube && track.youtubeId ? (
            <img
              src={getYoutubeThumbUrl(track.youtubeId)}
              alt={track.title}
              className="w-10 h-9 rounded-lg object-cover shrink-0 border"
              style={{ borderColor: `${theme.paperBorderColor}99` }}
            />
          ) : (
            <div
              className="w-9 h-9 rounded-lg shrink-0 flex items-center justify-center"
              style={{ backgroundColor: track.coverAccent || theme.accentColor }}
            >
              <Music className="w-4 h-4 text-white" />
            </div>
          )}

          {/* Track info & progress bar */}
          <div className="flex-1 min-w-0">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium truncate">{track.title}</span>
              <span className="text-[10px] tabular-nums opacity-65 shrink-0">
                {formatTime(elapsed)} / {formatTime(displayDuration)}
              </span>
            </div>
            <div
              className="mt-1.5 h-1.5 rounded-full overflow-hidden cursor-pointer"
              style={{ backgroundColor: `${theme.accentColor}26` }}
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                const nextSec = ratio * displayDuration;
                if (isYoutube && ytPlayerRef.current && ytReady) {
                  try {
                    ytPlayerRef.current.seekTo(nextSec, true);
                  } catch {
                    // ignore
                  }
                } else {
                  audioEngine.seek(nextSec);
                }
                setElapsed(nextSec);
              }}
            >
              <div
                className="h-full rounded-full"
                style={{ width: `${progressPct}%`, backgroundColor: theme.accentColor }}
              />
            </div>
          </div>

          {/* Playback controls */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous track"
              className="p-1.5 rounded-full cursor-pointer hover:opacity-75"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause music' : 'Play music'}
              className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-transform active:scale-95"
              style={{ backgroundColor: theme.accentColor, color: theme.accentTextColor }}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={onNext}
              aria-label="Next track"
              className="p-1.5 rounded-full cursor-pointer hover:opacity-75"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Utility controls (desktop) */}
          <div
            className="hidden sm:flex items-center gap-1 shrink-0 pl-1 border-l"
            style={{ borderColor: `${theme.paperBorderColor}99` }}
          >
            {isYoutube && (
              <button
                type="button"
                onClick={() => setShowVideo((v) => !v)}
                aria-label={showVideo ? 'Hide video' : 'Show YouTube video'}
                title={showVideo ? 'Audio only' : 'Show video'}
                className="p-1.5 rounded-full cursor-pointer opacity-75 hover:opacity-100"
                style={{ color: showVideo ? theme.accentColor : theme.inkColor }}
              >
                {showVideo ? <VideoOff className="w-3.5 h-3.5" /> : <Video className="w-3.5 h-3.5" />}
              </button>
            )}
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-label="Toggle shuffle"
              className="p-1.5 rounded-full cursor-pointer"
              style={{ opacity: shuffle ? 1 : 0.45, color: shuffle ? theme.accentColor : theme.inkColor }}
            >
              <Shuffle className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleRepeat}
              aria-label="Toggle repeat"
              className="p-1.5 rounded-full cursor-pointer"
              style={{ opacity: repeat ? 1 : 0.45, color: repeat ? theme.accentColor : theme.inkColor }}
            >
              <Repeat className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onVolumeChange(volume > 0 ? 0 : 0.55)}
              aria-label={volume > 0 ? 'Mute' : 'Unmute'}
              className="p-1.5 rounded-full cursor-pointer opacity-75 hover:opacity-100"
            >
              {volume > 0 ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setShowPlaylist((s) => !s)}
              aria-label="Toggle playlist and add custom song"
              title="Change or add YouTube / MP3 song"
              className="p-1.5 rounded-full cursor-pointer opacity-80 hover:opacity-100"
            >
              <ListMusic className="w-3.5 h-3.5" />
            </button>
          </div>
          {/* Mobile quick access to Change Song / Playlist */}
          <button
            type="button"
            onClick={() => setShowPlaylist((s) => !s)}
            aria-label="Change song"
            className="sm:hidden p-1.5 rounded-full cursor-pointer shrink-0 opacity-85 hover:opacity-100"
          >
            <ListMusic className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
