import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppScreen, CreatorProfile, MuseumData, RoomId, ThemePresetId } from './types/museum';
import {
  createDemoCreatorSession,
  getActiveCreator,
  hashAccessPassword,
  loadMuseums,
  saveMuseums,
} from './lib/storage';
import { createBlankMuseum } from './data/sampleMuseum';
import { THEME_PRESETS } from './data/themes';
import { audioEngine } from './lib/audioEngine';
import { loadSharedMuseum } from './lib/shareLink';
import { InvitationScreen } from './components/InvitationScreen';
import { LetterScreen } from './components/LetterScreen';
import { MuseumViewport, MuseumViewportHandle } from './components/MuseumViewport';
import { VisitorHud } from './components/VisitorHud';
import { MemoryDetailModal } from './components/MemoryDetailModal';
import { MusicPlayer } from './components/MusicPlayer';
import { GuestbookModal } from './components/GuestbookModal';
import { CreatorStudio } from './components/CreatorStudio';

export default function App() {
  const [museums, setMuseums] = useState<MuseumData[]>(() => {
    return loadMuseums();
  });
  const [creator, setCreator] = useState<CreatorProfile | null>(() => getActiveCreator());

  // Determine initial route from URL query string
  const urlParams = useMemo(() => {
    if (typeof window === 'undefined') return new URLSearchParams();
    return new URLSearchParams(window.location.search);
  }, []);

  const sharedSlug = urlParams.get('museum');
  const shareId = urlParams.get('m');
  const startInCreator = urlParams.get('mode') === 'creator';
  const isVisitorLink = Boolean(sharedSlug || shareId);

  const [activeMuseumId, setActiveMuseumId] = useState<string>(() => {
    const initial = loadMuseums();
    if (sharedSlug) {
      const match = initial.find((m) => m.slug === sharedSlug || m.id === sharedSlug);
      if (match) return match.id;
    }
    return initial[0].id;
  });

  const [screen, setScreen] = useState<AppScreen>(startInCreator && !isVisitorLink ? 'creator' : 'invitation');
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [unlockedMuseumIds, setUnlockedMuseumIds] = useState<Record<string, boolean>>({});
  const [activeRoom, setActiveRoom] = useState<RoomId>('entrance');
  const [selectedExhibitId, setSelectedExhibitId] = useState<string | null>(null);
  const [showGuestbook, setShowGuestbook] = useState(false);
  const [showHint, setShowHint] = useState(true);

  // Load shared museum from Supabase when someone opens ?m=abc123
  useEffect(() => {
    if (!shareId) return;

    loadSharedMuseum(shareId)
      .then((sharedData) => {
        if (!sharedData) return;
        const museumData = sharedData as MuseumData;
        setMuseums((prev) => [museumData, ...prev.filter((m) => m.id !== museumData.id)]);
        setActiveMuseumId(museumData.id);
        setScreen('invitation');
      })
      .catch((err) => console.error('Failed to load shared museum:', err));
  }, [shareId]);

  // Music state persists continuously across rooms
  const [trackIndex, setTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.55);
  const [repeat, setRepeat] = useState(true);
  const [shuffle, setShuffle] = useState(false);

  const viewportRef = useRef<MuseumViewportHandle | null>(null);

  const activeMuseum = useMemo(
    () => museums.find((m) => m.id === activeMuseumId) || museums[0],
    [museums, activeMuseumId]
  );

  useEffect(() => {
    setVolume(activeMuseum.musicVolume ?? 0.55);
  }, [activeMuseum.id, activeMuseum.musicVolume]);

  useEffect(() => {
    setTrackIndex(0);
  }, [activeMuseum.id]);

  // Persist every museum edit immediately (skip writing to localStorage on external shared visitor links)
  const handleUpdateMuseum = useCallback((updated: MuseumData) => {
    setMuseums((prev) => {
      const next = prev.map((m) => (m.id === updated.id ? updated : m));
      if (!isVisitorLink || isPreviewMode) {
        saveMuseums(next);
      }
      return next;
    });
  }, [isVisitorLink, isPreviewMode]);

  const handleCreateMuseum = useCallback((created: MuseumData) => {
    setMuseums((prev) => {
      const next = [...prev, created];
      saveMuseums(next);
      return next;
    });
    setActiveMuseumId(created.id);
  }, []);

  const handleDeleteMuseum = useCallback((id: string) => {
    setMuseums((prev) => {
      const next = prev.filter((m) => m.id !== id);
      if (next.length === 0) return prev;
      saveMuseums(next);
      if (activeMuseumId === id) {
        setActiveMuseumId(next[0].id);
      }
      return next;
    });
  }, [activeMuseumId]);

  const handleCreateOwnBlankMuseum = useCallback(() => {
    const activeCreator = creator || createDemoCreatorSession();
    if (!creator) {
      setCreator(activeCreator);
    }
    const id = `my-museum-${Date.now().toString(36).slice(-5)}`;
    const blank = createBlankMuseum({
      id,
      ownerId: activeCreator.id,
      name: '',
      recipientName: '',
      occasion: '',
      presetId: activeMuseum.theme.presetId || 'romantic-pastel',
    });
    setMuseums((prev) => {
      const next = [...prev, blank];
      saveMuseums(next);
      return next;
    });
    setActiveMuseumId(blank.id);
    setSelectedExhibitId(null);
    setActiveRoom('entrance');
    setIsPreviewMode(false);
    setScreen('creator');
  }, [creator, activeMuseum.theme.presetId]);

  const handleChangeTheme = useCallback(
    (presetId: ThemePresetId) => {
      const preset = THEME_PRESETS[presetId];
      if (!preset) return;
      handleUpdateMuseum({
        ...activeMuseum,
        updatedAt: new Date().toISOString(),
        theme: { ...preset },
      });
    },
    [activeMuseum, handleUpdateMuseum]
  );

  const handleNextTrack = useCallback(() => {
    const len = activeMuseum.playlist.length;
    if (len === 0) return;
    setTrackIndex((idx) => {
      if (shuffle && len > 1) {
        let next = idx;
        while (next === idx) next = Math.floor(Math.random() * len);
        return next;
      }
      if (idx + 1 >= len) return repeat ? 0 : idx;
      return idx + 1;
    });
  }, [activeMuseum.playlist.length, repeat, shuffle]);

  const handlePrevTrack = useCallback(() => {
    const len = activeMuseum.playlist.length;
    if (len === 0) return;
    setTrackIndex((idx) => (idx - 1 + len) % len);
  }, [activeMuseum.playlist.length]);

  useEffect(() => {
    audioEngine.setOnEnded(handleNextTrack);
  }, [handleNextTrack]);

  // Optional room-based soundtrack crossfade
  const handleRoomChange = useCallback(
    (roomId: RoomId) => {
      setActiveRoom(roomId);
      if (activeMuseum.musicRoomCrossfade && isPlaying) {
        const matchIdx = activeMuseum.playlist.findIndex((t) => t.assignedRoom === roomId);
        if (matchIdx >= 0 && matchIdx !== trackIndex) {
          setTrackIndex(matchIdx);
        }
      }
    },
    [activeMuseum.musicRoomCrossfade, activeMuseum.playlist, isPlaying, trackIndex]
  );

  // Stop audio when entering Creator Studio
  useEffect(() => {
    if (screen === 'creator') {
      setIsPlaying(false);
      audioEngine.pause();
    }
  }, [screen]);

  const handleEnterMuseum = () => {
    setScreen('museum');
    setActiveRoom('entrance');
    setShowHint(true);
    setTrackIndex(0);
    if (activeMuseum.musicAutoplay) {
      setIsPlaying(true);
    }
  };

  const handleSelectExhibit = (exhibitId: string) => {
    setSelectedExhibitId(exhibitId);
    viewportRef.current?.focusExhibit(exhibitId);
  };

  const handleCloseExhibit = () => {
    setSelectedExhibitId(null);
    viewportRef.current?.stepBackFromExhibit();
  };

  const selectedExhibitIdx = useMemo(
    () => activeMuseum.exhibits.findIndex((e) => e.id === selectedExhibitId),
    [activeMuseum.exhibits, selectedExhibitId]
  );
  const selectedExhibit = selectedExhibitIdx >= 0 ? activeMuseum.exhibits[selectedExhibitIdx] : null;

  const passwordRequired =
    isVisitorLink &&
    !isPreviewMode &&
    activeMuseum.privacy.visibility === 'password' &&
    Boolean(activeMuseum.privacy.passwordHash) &&
    !unlockedMuseumIds[activeMuseum.id];

  const handleUnlockPassword = (pw: string) => {
    const ok = hashAccessPassword(pw) === activeMuseum.privacy.passwordHash;
    if (ok) {
      setUnlockedMuseumIds((prev) => ({ ...prev, [activeMuseum.id]: true }));
    }
    return ok;
  };

  // === CREATOR STUDIO (COMPLETELY SEPARATE EXPERIENCE) ===
  if (screen === 'creator' && !isVisitorLink) {
    return (
      <CreatorStudio
        museums={museums}
        activeMuseum={activeMuseum}
        creator={creator}
        onCreatorChange={setCreator}
        onSelectMuseum={setActiveMuseumId}
        onUpdateMuseum={handleUpdateMuseum}
        onCreateMuseum={handleCreateMuseum}
        onDeleteMuseum={handleDeleteMuseum}
        onPreviewAsVisitor={() => {
          setIsPreviewMode(true);
          setScreen('invitation');
        }}
        onExitStudio={() => {
          setIsPreviewMode(false);
          setScreen('invitation');
        }}
      />
    );
  }

  // === SCREEN 1 — PERSONAL MUSEUM INVITATION ===
  if (screen === 'invitation') {
    return (
      <InvitationScreen
        museum={activeMuseum}
        isVisitorLink={isVisitorLink && !isPreviewMode}
        onOpenInvitation={() => setScreen('letter')}
        onOpenCreator={() => {
          if (!creator) {
            setCreator(createDemoCreatorSession());
          }
          setIsPreviewMode(false);
          setScreen('creator');
        }}
        onCreateOwnMuseum={handleCreateOwnBlankMuseum}
        onChangeTheme={handleChangeTheme}
        passwordRequired={passwordRequired}
        onUnlockPassword={handleUnlockPassword}
      />
    );
  }

  // === SCREEN 2 — TWO-PAGE PERSONAL LETTER ===
  if (screen === 'letter') {
    return (
      <LetterScreen
        museum={activeMuseum}
        onEnterMuseum={handleEnterMuseum}
        onBackToInvitation={() => setScreen('invitation')}
        onChangeTheme={handleChangeTheme}
      />
    );
  }

  // === SCREEN 3–8 — INTERACTIVE 3D VIRTUAL MUSEUM ===
  return (
    <div className="relative w-full h-full overflow-hidden">
      <MuseumViewport
        ref={viewportRef}
        museum={activeMuseum}
        onSelectExhibit={handleSelectExhibit}
        onOpenGuestbook={() => setShowGuestbook(true)}
        onRoomChange={handleRoomChange}
        onUserInteract={() => setShowHint(false)}
      />

      <VisitorHud
        museum={activeMuseum}
        activeRoom={activeRoom}
        showHint={showHint && !selectedExhibit && !showGuestbook}
        isPreviewMode={isPreviewMode}
        onDismissHint={() => setShowHint(false)}
        onNavigateRoom={(roomId) => {
          setSelectedExhibitId(null);
          viewportRef.current?.goToRoom(roomId);
        }}
        onOpenGuestbook={() => setShowGuestbook(true)}
        onExitToInvitation={() => {
          setSelectedExhibitId(null);
          setShowGuestbook(false);
          setScreen('invitation');
        }}
        onBackToCreator={() => {
          setSelectedExhibitId(null);
          setShowGuestbook(false);
          setIsPreviewMode(false);
          setScreen('creator');
        }}
        onChangeTheme={handleChangeTheme}
        onVirtualMove={(fwd, str) => viewportRef.current?.setVirtualMove(fwd, str)}
      />

      <MusicPlayer
        playlist={activeMuseum.playlist}
        currentIndex={trackIndex}
        isPlaying={isPlaying}
        volume={volume}
        repeat={repeat}
        shuffle={shuffle}
        theme={activeMuseum.theme}
        onTogglePlay={() => setIsPlaying((p) => !p)}
        onPrev={handlePrevTrack}
        onNext={handleNextTrack}
        onSelectTrack={(idx) => {
          setTrackIndex(idx);
          setIsPlaying(true);
        }}
        onVolumeChange={setVolume}
        onToggleRepeat={() => setRepeat((r) => !r)}
        onToggleShuffle={() => setShuffle((s) => !s)}
        onAddCustomTrack={(newTrack, playNow) => {
          handleUpdateMuseum({
            ...activeMuseum,
            updatedAt: new Date().toISOString(),
            playlist: [newTrack, ...activeMuseum.playlist],
            musicAutoplay: true,
            musicRoomCrossfade: false,
          });
          setTrackIndex(0);
          if (playNow) setIsPlaying(true);
        }}
      />

      {selectedExhibit && (
        <MemoryDetailModal
          exhibit={selectedExhibit}
          theme={activeMuseum.theme}
          onClose={handleCloseExhibit}
          onPrevExhibit={
            selectedExhibitIdx > 0
              ? () => handleSelectExhibit(activeMuseum.exhibits[selectedExhibitIdx - 1].id)
              : undefined
          }
          onNextExhibit={
            selectedExhibitIdx < activeMuseum.exhibits.length - 1
              ? () => handleSelectExhibit(activeMuseum.exhibits[selectedExhibitIdx + 1].id)
              : undefined
          }
        />
      )}

      {showGuestbook && (
        <GuestbookModal museum={activeMuseum} onClose={() => setShowGuestbook(false)} />
      )}
    </div>
  );
}