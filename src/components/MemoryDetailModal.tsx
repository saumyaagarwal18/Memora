import React, { useEffect, useRef, useState } from 'react';
import { MemoryExhibit, ThemeConfig } from '../types/museum';
import { loadMediaUrl } from '../lib/storage';
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Pause,
  Play,
  Volume2,
  X,
  FileText,
} from 'lucide-react';

interface Props {
  exhibit: MemoryExhibit;
  theme: ThemeConfig;
  onClose: () => void;
  onPrevExhibit?: () => void;
  onNextExhibit?: () => void;
}

export const MemoryDetailModal: React.FC<Props> = ({
  exhibit,
  theme,
  onClose,
  onPrevExhibit,
  onNextExhibit,
}) => {
  const [mediaIdx, setMediaIdx] = useState(0);
  const [resolvedUrls, setResolvedUrls] = useState<string[]>([]);
  const [audioUrl, setAudioUrl] = useState('');
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioProgress, setAudioProgress] = useState(0);
  const [audioDuration, setAudioDuration] = useState(exhibit.audioDuration || 0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setMediaIdx(0);
    setAudioPlaying(false);
    setAudioProgress(0);
    let active = true;
    Promise.all(
      exhibit.media.map((m) => loadMediaUrl(m.src, m.aspectRatio || 4 / 3))
    ).then((urls) => {
      if (active) setResolvedUrls(urls);
    });
    if (exhibit.audioSrc) {
      loadMediaUrl(exhibit.audioSrc).then((url) => {
        if (active) setAudioUrl(url);
      });
    } else {
      setAudioUrl('');
    }
    return () => {
      active = false;
      audioRef.current?.pause();
    };
  }, [exhibit]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') onPrevExhibit?.();
      if (e.key === 'ArrowRight') onNextExhibit?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, onPrevExhibit, onNextExhibit]);

  const toggleVoiceNote = () => {
    if (!audioRef.current) return;
    if (audioPlaying) {
      audioRef.current.pause();
      setAudioPlaying(false);
    } else {
      audioRef.current.play().catch(() => {});
      setAudioPlaying(true);
    }
  };

  const currentMedia = exhibit.media[mediaIdx];
  const currentUrl = resolvedUrls[mediaIdx] || '';

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, '0')}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 md:p-10"
      style={{ backgroundColor: 'rgba(20, 14, 18, 0.72)' }}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[1040px] max-h-[90vh] rounded-2xl overflow-hidden shadow-[0_36px_90px_rgba(0,0,0,0.45)] flex flex-col md:flex-row animate-fade-in-up"
        style={{
          backgroundColor: theme.paperColor,
          border: `1.5px solid ${theme.paperBorderColor}`,
          color: theme.inkColor,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Step back from exhibit"
          className="absolute top-4 right-4 z-20 w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-opacity hover:opacity-80"
          style={{
            backgroundColor: `${theme.cardBgColor}E8`,
            color: theme.inkColor,
            border: `1px solid ${theme.paperBorderColor}`,
          }}
        >
          <X className="w-4 h-4" />
        </button>

        {/* Left Column — Full-proportion Framed Photograph / Video / Multi-media */}
        <div
          className="md:w-[54%] p-6 sm:p-8 flex flex-col items-center justify-center relative shrink-0"
          style={{ backgroundColor: theme.wallSecondaryColor }}
        >
          <div
            className="w-full max-w-[460px] p-3 sm:p-4 rounded-sm shadow-lg"
            style={{
              backgroundColor: exhibit.frameStyle === 'polaroid' ? '#FFFDF8' : theme.cardBgColor,
              border: `6px solid ${exhibit.frameColor || theme.defaultFrameColor}`,
            }}
          >
            {currentMedia?.type === 'video' && currentUrl ? (
              <video
                src={currentUrl}
                controls
                playsInline
                className="w-full max-h-[52vh] object-contain rounded-[1px] bg-black"
              />
            ) : currentUrl ? (
              <img
                src={currentUrl}
                alt={exhibit.title}
                referrerPolicy="no-referrer"
                className="w-full max-h-[52vh] object-contain rounded-[1px] mx-auto block"
              />
            ) : (
              <div
                className="w-full aspect-[4/3] flex items-center justify-center text-sm"
                style={{ color: theme.mutedTextColor }}
              >
                Loading exhibit…
              </div>
            )}
          </div>

          {/* Multi-media carousel arrows & thumbnails */}
          {exhibit.media.length > 1 && (
            <div className="mt-4 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMediaIdx((i) => (i - 1 + exhibit.media.length) % exhibit.media.length)}
                className="p-2 rounded-full cursor-pointer border"
                style={{ borderColor: theme.paperBorderColor, backgroundColor: theme.cardBgColor }}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-2">
                {exhibit.media.map((m, idx) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMediaIdx(idx)}
                    className="w-11 h-11 rounded overflow-hidden cursor-pointer transition-opacity"
                    style={{
                      border: idx === mediaIdx ? `2px solid ${theme.accentColor}` : `1px solid ${theme.paperBorderColor}`,
                      opacity: idx === mediaIdx ? 1 : 0.6,
                    }}
                  >
                    {resolvedUrls[idx] && m.type === 'image' ? (
                      <img src={resolvedUrls[idx]} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px]">Clip</div>
                    )}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setMediaIdx((i) => (i + 1) % exhibit.media.length)}
                className="p-2 rounded-full cursor-pointer border"
                style={{ borderColor: theme.paperBorderColor, backgroundColor: theme.cardBgColor }}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Right Column — Personal Story Panel */}
        <div className="md:w-[46%] p-6 sm:p-8 md:p-10 overflow-y-auto studio-scroll flex flex-col justify-between gap-6">
          <div>
            {/* Clean unboxed metadata row */}
            <div
              className="flex flex-wrap items-center gap-2 text-xs tracking-[0.12em] uppercase"
              style={{ color: theme.mutedTextColor }}
            >
              <span>{exhibit.date}</span>
              {exhibit.location && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    {exhibit.location}
                  </span>
                </>
              )}
            </div>

            <h2
              className="mt-2 font-script text-4xl sm:text-[2.75rem] leading-[1.06] font-semibold"
              style={{ color: theme.accentColor }}
            >
              {exhibit.title}
            </h2>

            <div
              className="mt-4 h-px w-full opacity-60"
              style={{ backgroundColor: theme.paperBorderColor }}
            />

            <p
              className="mt-5 text-[15px] sm:text-base leading-[1.72] whitespace-pre-line font-display"
              style={{ color: theme.inkColor }}
            >
              {exhibit.story}
            </p>

            {/* Handwritten Quotation */}
            {exhibit.quote && (
              <blockquote
                className="mt-6 py-3 px-1 font-script text-2xl sm:text-[1.7rem] leading-snug italic text-center"
                style={{
                  color: theme.inkColor,
                  borderTop: `1px solid ${theme.paperBorderColor}`,
                  borderBottom: `1px solid ${theme.paperBorderColor}`,
                }}
              >
                “{exhibit.quote}”
              </blockquote>
            )}

            {/* Attached Readable Letter Document */}
            {exhibit.letterText && (
              <div
                className="mt-5 p-4 rounded-xl paper-grain"
                style={{
                  backgroundColor: theme.wallSecondaryColor,
                  border: `1px solid ${theme.paperBorderColor}`,
                }}
              >
                <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-widest mb-2" style={{ color: theme.mutedTextColor }}>
                  <FileText className="w-3.5 h-3.5" />
                  <span>Attached Letter</span>
                </div>
                <p className="font-script text-xl leading-relaxed whitespace-pre-line">
                  {exhibit.letterText}
                </p>
              </div>
            )}

            {/* Attached Voice Note / Audio Recording */}
            {audioUrl && (
              <div
                className="mt-5 p-3.5 rounded-xl flex items-center gap-3"
                style={{
                  backgroundColor: theme.wallSecondaryColor,
                  border: `1px solid ${theme.paperBorderColor}`,
                }}
              >
                <audio
                  ref={audioRef}
                  src={audioUrl}
                  onTimeUpdate={(e) => setAudioProgress(e.currentTarget.currentTime)}
                  onLoadedMetadata={(e) => setAudioDuration(e.currentTarget.duration || 0)}
                  onEnded={() => setAudioPlaying(false)}
                />
                <button
                  type="button"
                  onClick={toggleVoiceNote}
                  className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center cursor-pointer"
                  style={{ backgroundColor: theme.accentColor, color: theme.accentTextColor }}
                >
                  {audioPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                </button>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="truncate font-medium inline-flex items-center gap-1">
                      <Volume2 className="w-3 h-3" />
                      {exhibit.audioTitle || 'Voice Note'}
                    </span>
                    <span className="tabular-nums opacity-70">
                      {formatTime(audioProgress)} / {formatTime(audioDuration)}
                    </span>
                  </div>
                  <div
                    className="h-1.5 rounded-full overflow-hidden"
                    style={{ backgroundColor: `${theme.accentColor}28` }}
                  >
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: audioDuration > 0 ? `${Math.min(100, (audioProgress / audioDuration) * 100)}%` : '0%',
                        backgroundColor: theme.accentColor,
                      }}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Previous / Step Back / Next Navigation */}
          <div className="pt-4 flex items-center justify-between gap-2 border-t" style={{ borderColor: `${theme.paperBorderColor}80` }}>
            <button
              type="button"
              onClick={onPrevExhibit}
              disabled={!onPrevExhibit}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-35 transition-opacity hover:opacity-80 whitespace-nowrap"
              style={{ color: theme.inkColor }}
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium cursor-pointer transition-all hover:brightness-105 whitespace-nowrap"
              style={{ backgroundColor: theme.accentColor, color: theme.accentTextColor }}
            >
              Step back to museum
            </button>

            <button
              type="button"
              onClick={onNextExhibit}
              disabled={!onNextExhibit}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-35 transition-opacity hover:opacity-80 whitespace-nowrap"
              style={{ color: theme.inkColor }}
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
