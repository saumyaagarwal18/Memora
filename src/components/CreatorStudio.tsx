import React, { useEffect, useRef, useState } from 'react';
import {
  CreatorProfile,
  FeaturedLayoutId,
  FloorMaterialId,
  FrameStyleId,
  GuestbookEntry,
  InvitationBackdropId,
  LightingMoodId,
  MemoryExhibit,
  MuseumData,
  MuseumLayoutId,
  MusicTrack,
  PlaqueStyleId,
  RoomId,
  ThemePresetId,
  WallMaterialId,
  WallSide,
  CeilingStyleId,
  ArchStyleId,
} from '../types/museum';
import { THEME_LIST, THEME_PRESETS } from '../data/themes';
import { createBlankMuseum, STARTER_TEMPLATES } from '../data/sampleMuseum';
import { ARTWORK_CATALOG } from '../lib/artworkGenerator';
import { extractYoutubeId, getYoutubeThumbUrl } from '../lib/youtubeHelper';
import { createShareableLink, uploadMediaFile } from '../lib/shareLink';
import {
  deleteGuestbookEntry,
  hashAccessPassword,
  loadGuestbook,
  loadMediaUrl,
  processAndStoreMediaFile,
  registerCreator,
  signInCreator,
  signOutCreator,
  updateGuestbookEntryApproval,
  createDemoCreatorSession,
} from '../lib/storage';
import { MuseumViewport, MuseumViewportHandle } from './MuseumViewport';
import { ThemeSwitcher } from './ThemeSwitcher';
import { ShareMuseumModal } from './ShareMuseumModal';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Eye,
  ImagePlus,
  Loader2,
  LogOut,
  Mic,
  Music,
  Plus,
  Share2,
  Star,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';

const ExhibitMediaThumb: React.FC<{
  item: MemoryExhibit['media'][number];
  canRemove: boolean;
  onRemove: () => void;
}> = ({ item, canRemove, onRemove }) => {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let active = true;
    loadMediaUrl(item.src, item.aspectRatio || 4 / 3).then((resolved) => {
      if (active) setUrl(resolved);
    });
    return () => {
      active = false;
    };
  }, [item.src, item.aspectRatio]);

  return (
    <div className="relative group aspect-square rounded-lg overflow-hidden border border-stone-200 bg-stone-100">
      {item.type === 'video' ? (
        <div className="w-full h-full flex flex-col items-center justify-center text-[10px] text-stone-500 gap-1">
          <Video className="w-4 h-4" />
          <span>Video</span>
        </div>
      ) : url ? (
        <img src={url} alt="" className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full bg-stone-100" />
      )}
      {canRemove && (
        <button
          type="button"
          onClick={onRemove}
          title="Remove media"
          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer opacity-90 hover:bg-rose-600 transition-colors"
        >
          <X className="w-3 h-3" />
        </button>
      )}
    </div>
  );
};

type StudioTab = 'invitation' | 'architecture' | 'memories' | 'arrange' | 'music' | 'share';

interface Props {
  museums: MuseumData[];
  activeMuseum: MuseumData;
  creator: CreatorProfile | null;
  onCreatorChange: (profile: CreatorProfile | null) => void;
  onSelectMuseum: (id: string) => void;
  onUpdateMuseum: (updated: MuseumData) => void;
  onCreateMuseum: (newMuseum: MuseumData) => void;
  onDeleteMuseum: (id: string) => void;
  onPreviewAsVisitor: () => void;
  onExitStudio: () => void;
}

export const CreatorStudio: React.FC<Props> = ({
  museums,
  activeMuseum,
  creator,
  onCreatorChange,
  onSelectMuseum,
  onUpdateMuseum,
  onCreateMuseum,
  onDeleteMuseum,
  onPreviewAsVisitor,
  onExitStudio,
}) => {
  const [tab, setTab] = useState<StudioTab>('architecture');
  const [previewRoom, setPreviewRoom] = useState<RoomId>('entrance');
  const [editingExhibitId, setEditingExhibitId] = useState<string>(activeMuseum.exhibits[0]?.id || '');
  const [copiedLink, setCopiedLink] = useState(false);
  const [isGeneratingShare, setIsGeneratingShare] = useState(false);
  const [shortShareUrl, setShortShareUrl] = useState('');
  const [passwordDraft, setPasswordDraft] = useState('');
  const [guestbookItems, setGuestbookItems] = useState<GuestbookEntry[]>([]);
  const [showNewMuseumModal, setShowNewMuseumModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newRecipient, setNewRecipient] = useState('');
  const [newTemplateId, setNewTemplateId] = useState(STARTER_TEMPLATES[0].id);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [ytUrl, setYtUrl] = useState('');
  const [ytTitle, setYtTitle] = useState('');
  const [ytStatus, setYtStatus] = useState('');
  const [uploadStatus, setUploadStatus] = useState('');

  const viewportRef = useRef<MuseumViewportHandle | null>(null);

  useEffect(() => {
    if (tab === 'share') {
      setGuestbookItems(loadGuestbook(activeMuseum.id));
    }
  }, [tab, activeMuseum.id]);

  useEffect(() => {
    if (!activeMuseum.exhibits.some((e) => e.id === editingExhibitId)) {
      setEditingExhibitId(activeMuseum.exhibits[0]?.id || '');
    }
  }, [activeMuseum.exhibits, editingExhibitId]);

  useEffect(() => {
    if (activeMuseum.exhibits.length === 0 && !activeMuseum.invitation.letterBody) {
      setEditingExhibitId('');
      setPreviewRoom('entrance');
    }
  }, [activeMuseum.id, activeMuseum.exhibits.length, activeMuseum.invitation.letterBody]);

  const updateTheme = (patch: Partial<MuseumData['theme']>) => {
    onUpdateMuseum({
      ...activeMuseum,
      updatedAt: new Date().toISOString(),
      theme: { ...activeMuseum.theme, ...patch },
    });
  };

  const updateInvitation = (patch: Partial<MuseumData['invitation']>) => {
    onUpdateMuseum({
      ...activeMuseum,
      updatedAt: new Date().toISOString(),
      invitation: { ...activeMuseum.invitation, ...patch },
    });
  };

  const updateExhibit = (exhibitId: string, patch: Partial<MemoryExhibit>) => {
    onUpdateMuseum({
      ...activeMuseum,
      updatedAt: new Date().toISOString(),
      exhibits: activeMuseum.exhibits.map((ex) => (ex.id === exhibitId ? { ...ex, ...patch } : ex)),
    });
  };

  const handleApplyPreset = (presetId: ThemePresetId) => {
    const preset = THEME_PRESETS[presetId];
    onUpdateMuseum({
      ...activeMuseum,
      updatedAt: new Date().toISOString(),
      theme: { ...preset },
    });
  };

  const handleCreateNewMuseum = (e: React.FormEvent) => {
    e.preventDefault();
    const tpl = STARTER_TEMPLATES.find((t) => t.id === newTemplateId) || STARTER_TEMPLATES[0];
    const slugBase =
      (newName || 'memory-museum')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'museum';
    const id = `${slugBase}-${Date.now().toString(36).slice(-4)}`;
    const created = createBlankMuseum({
      id,
      ownerId: creator?.id || 'demo-creator',
      name: newName,
      recipientName: newRecipient,
      occasion: tpl.occasion,
      presetId: tpl.preset,
    });
    onCreateMuseum(created);
    setShowNewMuseumModal(false);
    setNewName('');
    setNewRecipient('');
    setEditingExhibitId('');
    setTab('memories');
  };

  const handleClearAllSampleContent = () => {
    const cleanName = activeMuseum.name || 'My Memory Museum';
    const blank = createBlankMuseum({
      id: activeMuseum.id,
      ownerId: activeMuseum.ownerId,
      name: cleanName,
      recipientName: '',
      occasion: activeMuseum.occasion,
      presetId: activeMuseum.theme.presetId,
    });
    onUpdateMuseum({
      ...blank,
      slug: activeMuseum.slug,
      theme: activeMuseum.theme,
      layout: activeMuseum.layout,
      privacy: activeMuseum.privacy,
    });
    setEditingExhibitId('');
    setUploadStatus('Cleared all pre-written text, sample photos, and preset songs. Upload your own below!');
    window.setTimeout(() => setUploadStatus(''), 4000);
  };

  const handleBulkUploadExhibits = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadStatus('Uploading your photos & videos to cloud…');
    try {
      const roomOrder: RoomId[] = ['entrance', 'corridor', 'featured', 'scrapbook', 'final'];
      const created: MemoryExhibit[] = [];
      let count = activeMuseum.exhibits.length;

      for (const file of Array.from(files)) {
        const isVideo = file.type.startsWith('video/');
        const isImage = file.type.startsWith('image/');
        if (!isVideo && !isImage) continue;

        const targetRoom =
          count < 6
            ? 'entrance'
            : count < 12
            ? 'corridor'
            : count === 12
            ? 'featured'
            : count < 22
            ? 'scrapbook'
            : roomOrder[count % roomOrder.length];

        const wall: WallSide =
          targetRoom === 'featured' || targetRoom === 'scrapbook' || targetRoom === 'final'
            ? 'center'
            : count % 2 === 0
            ? 'left'
            : 'right';

        const baseTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || `Memory ${count + 1}`;
        const publicUrl = await uploadMediaFile(file);
        const mediaItem = {
          id: `${isVideo ? 'v' : 'p'}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          type: isVideo ? ('video' as const) : ('image' as const),
          src: publicUrl,
          aspectRatio: isVideo ? 16 / 9 : 4 / 3,
        };

        created.push({
          id: `ex-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          title: baseTitle,
          date: '',
          location: '',
          caption: '',
          story: '',
          quote: '',
          media: [mediaItem],
          room: targetRoom,
          wall,
          slotIndex: count,
          frameStyle: activeMuseum.theme.defaultFrameStyle,
          scale: 1.0,
        });
        count++;
      }

      if (created.length > 0) {
        onUpdateMuseum({
          ...activeMuseum,
          updatedAt: new Date().toISOString(),
          exhibits: [...activeMuseum.exhibits, ...created],
        });
        setEditingExhibitId(created[0].id);
        setPreviewRoom(created[0].room);
        setUploadStatus(`Added ${created.length} ${created.length === 1 ? 'exhibit' : 'exhibits'} to your museum!`);
      } else {
        setUploadStatus('Please choose image (JPG/PNG/WebP) or video (MP4/WebM/MOV) files.');
      }
      window.setTimeout(() => setUploadStatus(''), 3500);
    } catch (err) {
      console.error(err);
      setUploadStatus('Upload failed — check your Supabase keys & bucket policy.');
    }
  };

  const handleAddMemory = () => {
    const newId = `ex-${Date.now().toString(36)}`;
    const next: MemoryExhibit = {
      id: newId,
      title: 'Untitled Memory',
      date: '',
      location: '',
      caption: '',
      story: '',
      quote: '',
      media: [],
      room: previewRoom,
      wall: previewRoom === 'featured' || previewRoom === 'scrapbook' || previewRoom === 'final' ? 'center' : 'left',
      slotIndex: activeMuseum.exhibits.filter((e) => e.room === previewRoom).length,
      frameStyle: activeMuseum.theme.defaultFrameStyle,
      scale: 1.0,
    };
    onUpdateMuseum({
      ...activeMuseum,
      updatedAt: new Date().toISOString(),
      exhibits: [...activeMuseum.exhibits, next],
    });
    setEditingExhibitId(newId);
    setTab('memories');
  };

  const handleDeleteExhibit = (id: string) => {
    onUpdateMuseum({
      ...activeMuseum,
      updatedAt: new Date().toISOString(),
      exhibits: activeMuseum.exhibits.filter((e) => e.id !== id),
    });
  };

  const handleUploadPhotosToExhibit = async (exhibit: MemoryExhibit, files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadStatus('Uploading media to cloud…');
    try {
      const additions = [];
      for (const file of Array.from(files)) {
        if (file.type.startsWith('video/') || file.type.startsWith('image/')) {
          const isVideo = file.type.startsWith('video/');
          const publicUrl = await uploadMediaFile(file);
          additions.push({
            id: `${isVideo ? 'v' : 'p'}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            type: isVideo ? ('video' as const) : ('image' as const),
            src: publicUrl,
            aspectRatio: isVideo ? 16 / 9 : 4 / 3,
          });
        }
      }
      if (additions.length > 0) {
        const replaceDefault = exhibit.media.length === 1 && exhibit.media[0].src.startsWith('artwork:');
        updateExhibit(exhibit.id, {
          media: replaceDefault ? additions : [...exhibit.media, ...additions],
        });
      }
      setUploadStatus(`Uploaded ${additions.length} file(s)!`);
      window.setTimeout(() => setUploadStatus(''), 2500);
    } catch (err) {
      console.error(err);
      setUploadStatus('Upload failed — check your Supabase keys & bucket policy.');
    }
  };

  const handleUploadVoiceNote = async (exhibit: MemoryExhibit, file: File | undefined) => {
    if (!file) return;
    setUploadStatus('Saving audio message…');
    const src = await processAndStoreMediaFile(file, 'audio');
    updateExhibit(exhibit.id, { audioSrc: src, audioTitle: file.name.replace(/\.[^.]+$/, '') });
    setUploadStatus('Voice note attached.');
    window.setTimeout(() => setUploadStatus(''), 2500);
  };

  const handleUploadMusicTrack = async (file: File | undefined) => {
    if (!file) return;
    const src = await processAndStoreMediaFile(file, 'music');
    const track: MusicTrack = {
      id: `trk-${Date.now().toString(36)}`,
      title: file.name.replace(/\.[^.]+$/, ''),
      artist: creator?.displayName || 'Uploaded Track',
      durationSec: 200,
      sourceType: 'upload',
      audioSrc: src,
      assignedRoom: 'all',
      coverAccent: activeMuseum.theme.accentColor,
    };
    onUpdateMuseum({ ...activeMuseum, playlist: [...activeMuseum.playlist, track] });
  };

  const handleAddYoutubeTrack = (e: React.FormEvent, makePrimary = false) => {
    e.preventDefault();
    const id = extractYoutubeId(ytUrl);
    if (!id) {
      setYtStatus('Please paste a valid YouTube video URL (youtube.com, youtu.be, music.youtube.com, or 11-char ID).');
      return;
    }
    const track: MusicTrack = {
      id: `yt-${Date.now().toString(36)}`,
      title: ytTitle.trim() || 'Our Background Song',
      artist: 'YouTube',
      durationSec: 240,
      sourceType: 'youtube',
      youtubeId: id,
      assignedRoom: 'all',
      coverAccent: activeMuseum.theme.accentColor,
    };
    const nextPlaylist = makePrimary
      ? [track, ...activeMuseum.playlist]
      : [...activeMuseum.playlist, track];
    onUpdateMuseum({
      ...activeMuseum,
      updatedAt: new Date().toISOString(),
      playlist: nextPlaylist,
      ...(makePrimary ? { musicAutoplay: true, musicRoomCrossfade: false } : {}),
    });
    setYtUrl('');
    setYtTitle('');
    setYtStatus(makePrimary ? 'Set as the main background song! Enter Preview to hear it.' : 'Added to playlist.');
    window.setTimeout(() => setYtStatus(''), 3500);
  };

  const handleMoveTrack = (idx: number, direction: -1 | 1) => {
    const target = idx + direction;
    if (target < 0 || target >= activeMuseum.playlist.length) return;
    const copy = [...activeMuseum.playlist];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    onUpdateMuseum({ ...activeMuseum, updatedAt: new Date().toISOString(), playlist: copy });
  };

  const handleSetPrimaryTrack = (idx: number) => {
    if (idx === 0) return;
    const copy = [...activeMuseum.playlist];
    const [picked] = copy.splice(idx, 1);
    copy.unshift(picked);
    onUpdateMuseum({
      ...activeMuseum,
      updatedAt: new Date().toISOString(),
      playlist: copy,
      musicAutoplay: true,
      musicRoomCrossfade: false,
    });
  };

  const handleUpdateTrackRoom = (idx: number, assignedRoom: RoomId | 'all') => {
    const copy = activeMuseum.playlist.map((t, i) => (i === idx ? { ...t, assignedRoom } : t));
    onUpdateMuseum({ ...activeMuseum, updatedAt: new Date().toISOString(), playlist: copy });
  };

  const handleCopyShare = async () => {
    try {
      setIsGeneratingShare(true);
      const link = shortShareUrl || (await createShareableLink(activeMuseum));
      setShortShareUrl(link);
      await navigator.clipboard?.writeText(link);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch (err) {
      console.error('Failed to create share link:', err);
    } finally {
      setIsGeneratingShare(false);
    }
  };

  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const res =
      authMode === 'login'
        ? signInCreator(authEmail, authPassword)
        : registerCreator(authName, authEmail, authPassword);
    if (res.ok) onCreatorChange(res.profile);
    else setAuthError(res.error);
  };

  const editingExhibit = activeMuseum.exhibits.find((e) => e.id === editingExhibitId) || activeMuseum.exhibits[0];

  // Local Creator Sign-in Gate (with instant Demo Curator entry)
  if (!creator) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#F6F3EE] p-6 overflow-y-auto">
        <div className="w-full max-w-md bg-white border border-stone-200 rounded-2xl p-8 shadow-sm space-y-6">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-stone-400">Memora Creator Studio</p>
            <h1 className="mt-1 font-display text-3xl text-stone-900">
              {authMode === 'login' ? 'Sign in to curate' : 'Create curator profile'}
            </h1>
            <p className="mt-1 text-xs text-stone-500">
              Profiles and uploaded media are saved directly in this browser.
            </p>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-3">
            {authMode === 'register' && (
              <input
                type="text"
                required
                placeholder="Your name"
                value={authName}
                onChange={(e) => setAuthName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-stone-500"
              />
            )}
            <input
              type="email"
              required
              placeholder="Email address"
              value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-stone-500"
            />
            <input
              type="password"
              required
              placeholder="Password"
              value={authPassword}
              onChange={(e) => setAuthPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-stone-200 rounded-lg focus:outline-none focus:border-stone-500"
            />
            {authError && <p className="text-xs text-rose-600">{authError}</p>}
            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-lg bg-stone-900 text-white text-xs font-medium uppercase tracking-wider cursor-pointer hover:bg-stone-800"
            >
              {authMode === 'login' ? 'Sign In' : 'Create Profile'}
            </button>
          </form>

          <div className="pt-4 border-t border-stone-100 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => onCreatorChange(createDemoCreatorSession())}
              className="w-full py-2.5 px-4 rounded-lg border border-stone-300 text-stone-800 text-xs font-medium cursor-pointer hover:bg-stone-50"
            >
              Continue with Demo Studio
            </button>
            <div className="flex items-center justify-between text-xs text-stone-500">
              <button
                type="button"
                onClick={() => {
                  setAuthMode(authMode === 'login' ? 'register' : 'login');
                  setAuthError('');
                }}
                className="underline cursor-pointer"
              >
                {authMode === 'login' ? 'Need an account?' : 'Already have an account?'}
              </button>
              <button type="button" onClick={onExitStudio} className="underline cursor-pointer">
                Back to invitation
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const tabs: { id: StudioTab; label: string }[] = [
    { id: 'invitation', label: 'Invitation' },
    { id: 'architecture', label: 'Architecture' },
    { id: 'memories', label: 'Memories' },
    { id: 'arrange', label: 'Arrange' },
    { id: 'music', label: 'Music' },
    { id: 'share', label: 'Share & Guestbook' },
  ];

  return (
    <div className="w-full h-full flex flex-col bg-[#FBF9F5] text-stone-900 overflow-hidden">
      {/* Top Studio Header */}
      <header className="shrink-0 h-14 px-3 sm:px-5 border-b border-stone-200 bg-white flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onExitStudio}
            className="font-display text-lg sm:text-xl font-semibold tracking-tight text-stone-900 cursor-pointer whitespace-nowrap shrink-0"
          >
            Memora
          </button>
          <span className="text-stone-300 hidden sm:inline" aria-hidden="true">/</span>
          <select
            value={activeMuseum.id}
            onChange={(e) => onSelectMuseum(e.target.value)}
            className="text-xs font-medium bg-stone-50 border border-stone-200 rounded-md px-2 py-1.5 max-w-[120px] sm:max-w-[180px] truncate cursor-pointer"
          >
            {museums.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowNewMuseumModal(true)}
            className="px-2.5 py-1.5 text-xs border border-stone-200 rounded-md hover:bg-stone-50 cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">New</span>
          </button>
          <ThemeSwitcher
            activeTheme={activeMuseum.theme}
            onSelectTheme={handleApplyPreset}
            variant="studio"
            align="left"
          />
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowShareModal(true)}
            className="px-2.5 sm:px-3.5 py-1.5 rounded-lg border border-stone-300 bg-white text-stone-800 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-stone-50 whitespace-nowrap"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share</span>
          </button>
          <button
            type="button"
            onClick={onPreviewAsVisitor}
            className="px-2.5 sm:px-4 py-1.5 rounded-lg bg-stone-900 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-stone-800 whitespace-nowrap"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Preview<span className="hidden sm:inline"> as Visitor</span></span>
          </button>
          <button
            type="button"
            onClick={() => {
              signOutCreator();
              onCreatorChange(null);
            }}
            title="Sign out"
            className="p-2 rounded-lg border border-stone-200 text-stone-500 hover:text-stone-900 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Main Split Workspace: Left Controls / Right Live 3D Museum Preview */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* Left Builder Column */}
        <aside className="w-full lg:w-[460px] xl:w-[500px] shrink-0 border-r border-stone-200 bg-white flex flex-col min-h-0 max-h-[55vh] lg:max-h-full">
          {/* Segmented Tab Strip */}
          <nav className="shrink-0 flex items-center gap-1 px-3 py-2 border-b border-stone-200 overflow-x-auto studio-scroll">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  tab === t.id ? 'bg-stone-900 text-white' : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </nav>

          {/* Active Tab Form Body */}
          <div className="flex-1 overflow-y-auto studio-scroll p-5 space-y-5 text-sm">
            {/* === TAB 1: INVITATION & LETTER === */}
            {tab === 'invitation' && (
              <>
                <div className="space-y-3">
                  <h3 className="font-display text-xl font-medium">Museum Identity & Card</h3>
                  <label className="block space-y-1">
                    <span className="text-xs text-stone-500">Museum Name</span>
                    <input
                      type="text"
                      value={activeMuseum.name}
                      onChange={(e) =>
                        onUpdateMuseum({
                          ...activeMuseum,
                          name: e.target.value,
                          invitation: { ...activeMuseum.invitation, title: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 border border-stone-200 rounded-lg text-sm"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-stone-500">Facade Frieze Script</span>
                    <input
                      type="text"
                      value={activeMuseum.invitation.friezeText}
                      onChange={(e) => updateInvitation({ friezeText: e.target.value })}
                      className="w-full px-3 py-2 border border-stone-200 rounded-lg text-sm"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs text-stone-500">Recipient Name</span>
                      <input
                        type="text"
                        value={activeMuseum.invitation.recipientName}
                        onChange={(e) => updateInvitation({ recipientName: e.target.value })}
                        className="w-full px-3 py-2 border border-stone-200 rounded-lg text-sm"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-stone-500">Sender Initials</span>
                      <input
                        type="text"
                        value={activeMuseum.invitation.senderInitials}
                        onChange={(e) => updateInvitation({ senderInitials: e.target.value })}
                        className="w-full px-3 py-2 border border-stone-200 rounded-lg text-sm"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs text-stone-500">Invitation Date</span>
                      <input
                        type="text"
                        value={activeMuseum.invitation.dateLabel}
                        onChange={(e) => updateInvitation({ dateLabel: e.target.value })}
                        className="w-full px-3 py-2 border border-stone-200 rounded-lg text-sm"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-stone-500">Backdrop Style</span>
                      <select
                        value={activeMuseum.theme.invitationBackdrop}
                        onChange={(e) => updateTheme({ invitationBackdrop: e.target.value as InvitationBackdropId })}
                        className="w-full px-3 py-2 border border-stone-200 rounded-lg text-sm bg-white"
                      >
                        <option value="gradient">Soft Gradient</option>
                        <option value="paper">Textured Paper</option>
                        <option value="floral">Floral Pattern</option>
                        <option value="starry">Starry Night</option>
                        <option value="minimal">Minimal Solid</option>
                      </select>
                    </label>
                  </div>
                  <label className="block space-y-1">
                    <span className="text-xs text-stone-500">Card Subtitle</span>
                    <input
                      type="text"
                      value={activeMuseum.invitation.subtitle}
                      onChange={(e) => updateInvitation({ subtitle: e.target.value })}
                      className="w-full px-3 py-2 border border-stone-200 rounded-lg text-sm"
                    />
                  </label>
                </div>

                <div className="pt-4 border-t border-stone-100 space-y-3">
                  <h3 className="font-display text-xl font-medium">Two-Page Letter</h3>
                  <label className="block space-y-1">
                    <span className="text-xs text-stone-500">Salutation</span>
                    <input
                      type="text"
                      value={activeMuseum.invitation.letterSalutation}
                      onChange={(e) => updateInvitation({ letterSalutation: e.target.value })}
                      className="w-full px-3 py-2 border border-stone-200 rounded-lg text-sm"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-stone-500">Personal Letter Message</span>
                    <textarea
                      rows={5}
                      value={activeMuseum.invitation.letterBody}
                      onChange={(e) => updateInvitation({ letterBody: e.target.value })}
                      className="w-full px-3 py-2 border border-stone-200 rounded-lg text-sm"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-stone-500">Sign-off</span>
                    <textarea
                      rows={2}
                      value={activeMuseum.invitation.letterClosing}
                      onChange={(e) => updateInvitation({ letterClosing: e.target.value })}
                      className="w-full px-3 py-2 border border-stone-200 rounded-lg text-sm"
                    />
                  </label>
                </div>

                <div className="pt-4 border-t border-stone-100 space-y-3">
                  <h3 className="font-display text-xl font-medium">Final Room Ending</h3>
                  <label className="block space-y-1">
                    <span className="text-xs text-stone-500">Heading</span>
                    <input
                      type="text"
                      value={activeMuseum.invitation.finalRoomTitle}
                      onChange={(e) => updateInvitation({ finalRoomTitle: e.target.value })}
                      className="w-full px-3 py-2 border border-stone-200 rounded-lg text-sm"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-stone-500">Closing Message</span>
                    <textarea
                      rows={3}
                      value={activeMuseum.invitation.finalRoomMessage}
                      onChange={(e) => updateInvitation({ finalRoomMessage: e.target.value })}
                      className="w-full px-3 py-2 border border-stone-200 rounded-lg text-sm"
                    />
                  </label>
                </div>

                {/* Quick Sender YouTube Background Song shortcut */}
                <form
                  onSubmit={(e) => handleAddYoutubeTrack(e, true)}
                  className="pt-4 border-t border-stone-100 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-xl font-medium">Background Song</h3>
                    <button
                      type="button"
                      onClick={() => setTab('music')}
                      className="text-xs underline text-stone-500 hover:text-stone-900 cursor-pointer"
                    >
                      Manage playlist
                    </button>
                  </div>
                  <p className="text-xs text-stone-500">
                    Paste any YouTube song link to play automatically in the background across every room.
                  </p>
                  {activeMuseum.playlist[0] && (
                    <div className="text-xs px-3 py-2 rounded-lg bg-stone-50 border border-stone-200 flex items-center gap-2">
                      <Music className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                      <span className="truncate font-medium">Current opening song: {activeMuseum.playlist[0].title}</span>
                    </div>
                  )}
                  <input
                    type="text"
                    placeholder="Song title (optional)"
                    value={ytTitle}
                    onChange={(e) => setYtTitle(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-200 rounded-lg text-xs"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="https://www.youtube.com/watch?v=..."
                      value={ytUrl}
                      onChange={(e) => setYtUrl(e.target.value)}
                      className="flex-1 px-3 py-2 border border-stone-200 rounded-lg text-xs"
                    />
                    <button
                      type="submit"
                      className="px-3 py-2 rounded-lg bg-stone-900 text-white text-xs font-medium cursor-pointer whitespace-nowrap"
                    >
                      Set Song
                    </button>
                  </div>
                  {ytStatus && <p className="text-[11px] text-stone-600">{ytStatus}</p>}
                </form>
              </>
            )}

            {/* === TAB 2: ARCHITECTURE & THEME PRESETS === */}
            {tab === 'architecture' && (
              <>
                <div className="space-y-3">
                  <div className="flex items-baseline justify-between">
                    <h3 className="font-display text-xl font-medium">Museum Color Themes</h3>
                    <span className="text-[11px] text-stone-400">{THEME_LIST.length} curated palettes</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {THEME_LIST.map((preset) => {
                      const active = activeMuseum.theme.presetId === preset.presetId;
                      return (
                        <button
                          key={preset.presetId}
                          type="button"
                          onClick={() => handleApplyPreset(preset.presetId)}
                          className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                            active
                              ? 'border-stone-900 bg-stone-50 shadow-sm ring-1 ring-stone-900/10'
                              : 'border-stone-200 hover:border-stone-300 bg-white'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 mb-2">
                            <span className="w-4 h-4 rounded-full border border-black/15" style={{ backgroundColor: preset.wallColor }} title="Walls" />
                            <span className="w-4 h-4 rounded-full border border-black/15" style={{ backgroundColor: preset.floorAccentColor }} title="Runner" />
                            <span className="w-4 h-4 rounded-full border border-black/15" style={{ backgroundColor: preset.floorColor }} title="Floor" />
                            <span className="w-4 h-4 rounded-full border border-black/15" style={{ backgroundColor: preset.trimColor }} title="Trim" />
                          </div>
                          <div className="text-xs font-semibold text-stone-900 leading-snug">{preset.name}</div>
                          <div className="mt-0.5 text-[11px] text-stone-500 line-clamp-2 leading-snug">{preset.description}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-4 border-t border-stone-100 space-y-3">
                  <h3 className="font-display text-xl font-medium">Custom Surfaces & Colors</h3>
                  <div className="grid grid-cols-3 gap-2.5">
                    {[
                      { label: 'Walls', key: 'wallColor' as const },
                      { label: 'Floor', key: 'floorColor' as const },
                      { label: 'Trim', key: 'trimColor' as const },
                      { label: 'Ceiling', key: 'ceilingColor' as const },
                      { label: 'Accent', key: 'accentColor' as const },
                      { label: 'Frames', key: 'defaultFrameColor' as const },
                    ].map(({ label, key }) => (
                      <label key={key} className="flex flex-col gap-1 text-xs text-stone-600">
                        <span>{label}</span>
                        <input
                          type="color"
                          value={activeMuseum.theme[key]}
                          onChange={(e) => updateTheme({ [key]: e.target.value })}
                          className="w-full h-9 rounded border border-stone-200 cursor-pointer bg-white p-0.5"
                        />
                      </label>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <label className="block space-y-1">
                      <span className="text-xs text-stone-500">Wall Material</span>
                      <select
                        value={activeMuseum.theme.wallMaterial}
                        onChange={(e) => updateTheme({ wallMaterial: e.target.value as WallMaterialId })}
                        className="w-full px-2.5 py-2 border border-stone-200 rounded-lg text-xs bg-white"
                      >
                        <option value="wainscoting">Raised Wainscoting</option>
                        <option value="plaster">Painted Plaster</option>
                        <option value="wood">Wood Panelling</option>
                        <option value="wallpaper">Striped Wallpaper</option>
                        <option value="concrete">Architectural Concrete</option>
                        <option value="paper">Textured Scrapbook Paper</option>
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-stone-500">Floor Material</span>
                      <select
                        value={activeMuseum.theme.floorMaterial}
                        onChange={(e) => updateTheme({ floorMaterial: e.target.value as FloorMaterialId })}
                        className="w-full px-2.5 py-2 border border-stone-200 rounded-lg text-xs bg-white"
                      >
                        <option value="wood">Warm Wood Planks</option>
                        <option value="marble">Polished Marble</option>
                        <option value="tile">Patterned Tile</option>
                        <option value="stone">Gallery Stone</option>
                        <option value="carpet">Woven Carpet</option>
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-stone-500">Ceiling Design</span>
                      <select
                        value={activeMuseum.theme.ceilingStyle}
                        onChange={(e) => updateTheme({ ceilingStyle: e.target.value as CeilingStyleId })}
                        className="w-full px-2.5 py-2 border border-stone-200 rounded-lg text-xs bg-white"
                      >
                        <option value="skylight">Glass Skylight</option>
                        <option value="coffered">Coffered Panels</option>
                        <option value="beams">Wooden Beams</option>
                        <option value="recessed">Recessed Clean</option>
                        <option value="starry">Starry Night</option>
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-stone-500">Arch & Doorway</span>
                      <select
                        value={activeMuseum.theme.archStyle}
                        onChange={(e) => updateTheme({ archStyle: e.target.value as ArchStyleId })}
                        className="w-full px-2.5 py-2 border border-stone-200 rounded-lg text-xs bg-white"
                      >
                        <option value="classic-arch">Classic Arch</option>
                        <option value="ornate-arch">Ornate Arch</option>
                        <option value="rectangular">Modern Portal</option>
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-stone-500">Lighting Mood</span>
                      <select
                        value={activeMuseum.theme.lightingMood}
                        onChange={(e) => updateTheme({ lightingMood: e.target.value as LightingMoodId })}
                        className="w-full px-2.5 py-2 border border-stone-200 rounded-lg text-xs bg-white"
                      >
                        <option value="soft-daylight">Soft Daylight</option>
                        <option value="warm">Warm Gallery</option>
                        <option value="golden">Golden Hour</option>
                        <option value="starlight">Starlight</option>
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-stone-500">Museum Plaques</span>
                      <select
                        value={activeMuseum.theme.plaqueStyle}
                        onChange={(e) => updateTheme({ plaqueStyle: e.target.value as PlaqueStyleId })}
                        className="w-full px-2.5 py-2 border border-stone-200 rounded-lg text-xs bg-white"
                      >
                        <option value="ivory-card">Ivory Card</option>
                        <option value="brass">Antique Brass</option>
                        <option value="minimal-white">Minimal White</option>
                        <option value="pastel-note">Pastel Note</option>
                        <option value="chalk">Midnight Gold</option>
                      </select>
                    </label>
                  </div>

                  <label className="block space-y-1 pt-2">
                    <div className="flex justify-between text-xs text-stone-500">
                      <span>Lighting Intensity</span>
                      <span className="tabular-nums">{activeMuseum.theme.lightIntensity.toFixed(2)}×</span>
                    </div>
                    <input
                      type="range"
                      min="0.6"
                      max="1.5"
                      step="0.05"
                      value={activeMuseum.theme.lightIntensity}
                      onChange={(e) => updateTheme({ lightIntensity: parseFloat(e.target.value) })}
                      className="w-full"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs text-stone-500">Museum Layout</span>
                    <select
                      value={activeMuseum.layout}
                      onChange={(e) => onUpdateMuseum({ ...activeMuseum, layout: e.target.value as MuseumLayoutId })}
                      className="w-full px-2.5 py-2 border border-stone-200 rounded-lg text-xs bg-white"
                    >
                      <option value="full-museum">Full 5-Room Museum</option>
                      <option value="entrance-corridor">Compact Corridor Focus</option>
                      <option value="open-gallery">Open Pavilion Focus</option>
                      <option value="scrapbook-focus">Scrapbook Showcase</option>
                    </select>
                  </label>

                  <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                    {[
                      { label: 'Chandeliers', key: 'showChandeliers' as const },
                      { label: 'Plants', key: 'showPlants' as const },
                      { label: 'Benches', key: 'showBenches' as const },
                    ].map(({ label, key }) => (
                      <label key={key} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={activeMuseum.theme[key]}
                          onChange={(e) => updateTheme({ [key]: e.target.checked })}
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* === TAB 3: MEMORIES & MEDIA UPLOADS === */}
            {tab === 'memories' && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-xl font-medium">
                    Exhibits ({activeMuseum.exhibits.length})
                  </h3>
                  <div className="flex items-center gap-1.5">
                    {activeMuseum.exhibits.length > 0 && (
                      <button
                        type="button"
                        onClick={handleClearAllSampleContent}
                        title="Remove all pre-written text, photos, and preset songs"
                        className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-700 bg-rose-50 text-xs font-medium cursor-pointer hover:bg-rose-100 whitespace-nowrap"
                      >
                        Start Blank
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleAddMemory}
                      className="px-3 py-1.5 rounded-lg bg-stone-900 text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Empty</span>
                    </button>
                  </div>
                </div>

                {/* One-click Bulk Upload for Photos & Videos */}
                <label className="w-full px-4 py-3 rounded-xl border-2 border-dashed border-stone-300 bg-stone-50 text-xs flex flex-col items-center justify-center gap-1.5 cursor-pointer hover:bg-stone-100 text-center">
                  <div className="inline-flex items-center gap-2 font-medium text-stone-800">
                    <ImagePlus className="w-4 h-4" />
                    <Video className="w-4 h-4" />
                    <span>Upload Photos & Videos to Create Exhibits</span>
                  </div>
                  <span className="text-[11px] text-stone-500">
                    Select one or multiple JPG, PNG, WebP, MP4, MOV, or WebM files — saved to cloud so friends can see them too.
                  </span>
                  <input
                    type="file"
                    accept="image/*,video/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      handleBulkUploadExhibits(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>

                {uploadStatus && (
                  <p className="text-xs px-3 py-2 rounded-lg bg-stone-100 text-stone-700">{uploadStatus}</p>
                )}

                {activeMuseum.exhibits.length === 0 ? (
                  <div className="p-5 rounded-xl border border-stone-200 bg-white text-center space-y-2">
                    <p className="font-display text-lg text-stone-800">Your museum walls are clean and blank.</p>
                    <p className="text-xs text-stone-500">
                      Upload your favorite photos or videos above to hang them inside your museum, then add titles and notes to any exhibit you like.
                    </p>
                  </div>
                ) : (
                  <div className="max-h-40 overflow-y-auto studio-scroll border border-stone-200 rounded-xl divide-y divide-stone-100">
                    {activeMuseum.exhibits.map((ex) => (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => {
                          setEditingExhibitId(ex.id);
                          setPreviewRoom(ex.room);
                          viewportRef.current?.focusExhibit(ex.id);
                        }}
                        className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 text-xs cursor-pointer ${
                          ex.id === editingExhibit?.id ? 'bg-stone-100 font-medium' : 'hover:bg-stone-50'
                        }`}
                      >
                        <span className="truncate">{ex.title}</span>
                        <span className="text-[11px] text-stone-400 capitalize shrink-0">{ex.room}</span>
                      </button>
                    ))}
                  </div>
                )}

                {editingExhibit && (
                  <div className="space-y-3 pt-2 border-t border-stone-100">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium uppercase tracking-wider text-stone-400">
                        Editing Exhibit
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteExhibit(editingExhibit.id)}
                        className="text-xs text-rose-600 inline-flex items-center gap-1 cursor-pointer hover:underline"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>

                    {/* Current Media Gallery with Individual Remove Controls */}
                    {editingExhibit.media.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-xs text-stone-500">
                          Exhibit Photos & Videos ({editingExhibit.media.length})
                        </span>
                        <div className="grid grid-cols-4 gap-2">
                          {editingExhibit.media.map((m) => (
                            <ExhibitMediaThumb
                              key={m.id}
                              item={m}
                              canRemove={editingExhibit.media.length > 1}
                              onRemove={() =>
                                updateExhibit(editingExhibit.id, {
                                  media: editingExhibit.media.filter((x) => x.id !== m.id),
                                })
                              }
                            />
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Real Photo & Video Upload Buttons */}
                    <div className="grid grid-cols-2 gap-2">
                      <label className="px-3 py-2.5 rounded-lg border border-dashed border-stone-300 bg-stone-50 text-xs flex items-center justify-center gap-1.5 cursor-pointer hover:bg-stone-100">
                        <ImagePlus className="w-3.5 h-3.5" />
                        <span>Upload Photos</span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={(e) => handleUploadPhotosToExhibit(editingExhibit, e.target.files)}
                        />
                      </label>
                      <label className="px-3 py-2.5 rounded-lg border border-dashed border-stone-300 bg-stone-50 text-xs flex items-center justify-center gap-1.5 cursor-pointer hover:bg-stone-100">
                        <Video className="w-3.5 h-3.5" />
                        <span>Upload Video</span>
                        <input
                          type="file"
                          accept="video/*"
                          className="hidden"
                          onChange={(e) => handleUploadPhotosToExhibit(editingExhibit, e.target.files)}
                        />
                      </label>
                    </div>

                    {/* Built-in Sample Artwork Swap Picker */}
                    <label className="block space-y-1">
                      <span className="text-xs text-stone-500">Or swap with a sample scene</span>
                      <select
                        value=""
                        onChange={(e) => {
                          const key = e.target.value;
                          if (!key) return;
                          const art = ARTWORK_CATALOG.find((a) => a.key === key);
                          if (!art) return;
                          updateExhibit(editingExhibit.id, {
                            media: [
                              {
                                id: `art-${Date.now().toString(36)}`,
                                type: 'image',
                                src: `artwork:${art.key}`,
                                aspectRatio: art.aspectRatio,
                              },
                            ],
                          });
                        }}
                        className="w-full px-2.5 py-2 border border-stone-200 rounded-lg text-xs bg-white"
                      >
                        <option value="">Select sample artwork…</option>
                        {ARTWORK_CATALOG.map((art) => (
                          <option key={art.key} value={art.key}>
                            {art.key.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="px-3 py-2 rounded-lg border border-dashed border-stone-300 bg-stone-50 text-xs flex items-center justify-center gap-1.5 cursor-pointer hover:bg-stone-100">
                      <Mic className="w-3.5 h-3.5" />
                      <span>{editingExhibit.audioSrc ? 'Replace Voice Note' : 'Attach Voice Note / Audio'}</span>
                      <input
                        type="file"
                        accept="audio/*"
                        className="hidden"
                        onChange={(e) => handleUploadVoiceNote(editingExhibit, e.target.files?.[0])}
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs text-stone-500">Title</span>
                      <input
                        type="text"
                        value={editingExhibit.title}
                        onChange={(e) => updateExhibit(editingExhibit.id, { title: e.target.value })}
                        className="w-full px-3 py-2 border border-stone-200 rounded-lg text-sm"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="block space-y-1">
                        <span className="text-xs text-stone-500">Date</span>
                        <input
                          type="text"
                          value={editingExhibit.date}
                          onChange={(e) => updateExhibit(editingExhibit.id, { date: e.target.value })}
                          className="w-full px-3 py-2 border border-stone-200 rounded-lg text-xs"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs text-stone-500">Location</span>
                        <input
                          type="text"
                          value={editingExhibit.location || ''}
                          onChange={(e) => updateExhibit(editingExhibit.id, { location: e.target.value })}
                          className="w-full px-3 py-2 border border-stone-200 rounded-lg text-xs"
                        />
                      </label>
                    </div>
                    <label className="block space-y-1">
                      <span className="text-xs text-stone-500">Wall Plaque Caption</span>
                      <input
                        type="text"
                        value={editingExhibit.caption}
                        onChange={(e) => updateExhibit(editingExhibit.id, { caption: e.target.value })}
                        className="w-full px-3 py-2 border border-stone-200 rounded-lg text-xs"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-stone-500">Full Personal Story</span>
                      <textarea
                        rows={4}
                        value={editingExhibit.story}
                        onChange={(e) => updateExhibit(editingExhibit.id, { story: e.target.value })}
                        className="w-full px-3 py-2 border border-stone-200 rounded-lg text-xs"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-stone-500">Attached Letter / Personal Note</span>
                      <textarea
                        rows={3}
                        placeholder="Optional handwritten note displayed beneath the story…"
                        value={editingExhibit.letterText || ''}
                        onChange={(e) => updateExhibit(editingExhibit.id, { letterText: e.target.value })}
                        className="w-full px-3 py-2 border border-stone-200 rounded-lg text-xs"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-stone-500">Handwritten Quotation</span>
                      <input
                        type="text"
                        value={editingExhibit.quote || ''}
                        onChange={(e) => updateExhibit(editingExhibit.id, { quote: e.target.value })}
                        className="w-full px-3 py-2 border border-stone-200 rounded-lg text-xs"
                      />
                    </label>
                  </div>
                )}
              </>
            )}

            {/* === TAB 4: ARRANGE EXHIBITS & FRAMES === */}
            {tab === 'arrange' && !editingExhibit && (
              <div className="p-5 rounded-xl border border-stone-200 bg-stone-50 text-center space-y-2">
                <p className="font-display text-lg text-stone-800">No exhibits yet</p>
                <p className="text-xs text-stone-500">
                  Upload photos or videos in the Memories tab to arrange and frame them on your walls.
                </p>
                <button
                  type="button"
                  onClick={() => setTab('memories')}
                  className="mt-1 px-3 py-1.5 rounded-lg bg-stone-900 text-white text-xs cursor-pointer"
                >
                  Go to Memories
                </button>
              </div>
            )}

            {tab === 'arrange' && editingExhibit && (
              <div className="space-y-4">
                <h3 className="font-display text-xl font-medium">Arrange & Frame Exhibits</h3>
                <select
                  value={editingExhibit.id}
                  onChange={(e) => {
                    const ex = activeMuseum.exhibits.find((i) => i.id === e.target.value);
                    setEditingExhibitId(e.target.value);
                    if (ex) {
                      setPreviewRoom(ex.room);
                      viewportRef.current?.focusExhibit(ex.id);
                    }
                  }}
                  className="w-full px-3 py-2 border border-stone-200 rounded-lg text-sm bg-white"
                >
                  {activeMuseum.exhibits.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.title} ({ex.room})
                    </option>
                  ))}
                </select>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs text-stone-500">Room</span>
                    <select
                      value={editingExhibit.room}
                      onChange={(e) => {
                        const room = e.target.value as RoomId;
                        updateExhibit(editingExhibit.id, { room });
                        setPreviewRoom(room);
                      }}
                      className="w-full px-2.5 py-2 border border-stone-200 rounded-lg text-xs bg-white"
                    >
                      <option value="entrance">Entrance Hall</option>
                      <option value="corridor">The Long Gallery</option>
                      <option value="featured">Atrium Pavilion</option>
                      <option value="scrapbook">Scrapbook Wall</option>
                      <option value="final">The Quiet Room</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-stone-500">Wall Side</span>
                    <select
                      value={editingExhibit.wall}
                      onChange={(e) => updateExhibit(editingExhibit.id, { wall: e.target.value as WallSide })}
                      className="w-full px-2.5 py-2 border border-stone-200 rounded-lg text-xs bg-white"
                    >
                      <option value="left">Left Wall</option>
                      <option value="right">Right Wall</option>
                      <option value="center">Center Feature</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-stone-500">Frame Style</span>
                    <select
                      value={editingExhibit.frameStyle}
                      onChange={(e) => updateExhibit(editingExhibit.id, { frameStyle: e.target.value as FrameStyleId })}
                      className="w-full px-2.5 py-2 border border-stone-200 rounded-lg text-xs bg-white"
                    >
                      <option value="minimalist">Minimalist</option>
                      <option value="vintage">Vintage Gold / Carved</option>
                      <option value="polaroid">Polaroid</option>
                      <option value="floating">Floating Modern</option>
                      <option value="oval">Oval Portrait</option>
                      <option value="scalloped">Scalloped Feature</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-stone-500">Custom Frame Color</span>
                    <input
                      type="color"
                      value={editingExhibit.frameColor || activeMuseum.theme.defaultFrameColor}
                      onChange={(e) => updateExhibit(editingExhibit.id, { frameColor: e.target.value })}
                      className="w-full h-9 rounded border border-stone-200 bg-white p-0.5 cursor-pointer"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <div className="flex justify-between text-xs text-stone-500">
                    <span>Frame Scale</span>
                    <span className="tabular-nums">{editingExhibit.scale.toFixed(2)}×</span>
                  </div>
                  <input
                    type="range"
                    min="0.7"
                    max="1.55"
                    step="0.05"
                    value={editingExhibit.scale}
                    onChange={(e) => updateExhibit(editingExhibit.id, { scale: parseFloat(e.target.value) })}
                    className="w-full"
                  />
                </label>

                {editingExhibit.room === 'scrapbook' && (
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-stone-100">
                    <label className="block space-y-1">
                      <span className="text-xs text-stone-500">Tilt ({editingExhibit.rotationDeg || 0}°)</span>
                      <input
                        type="range"
                        min="-8"
                        max="8"
                        step="0.5"
                        value={editingExhibit.rotationDeg || 0}
                        onChange={(e) => updateExhibit(editingExhibit.id, { rotationDeg: parseFloat(e.target.value) })}
                        className="w-full"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-stone-500">Tape / Pin Accent</span>
                      <select
                        value={editingExhibit.tapeStyle || 'none'}
                        onChange={(e) =>
                          updateExhibit(editingExhibit.id, {
                            tapeStyle: e.target.value as MemoryExhibit['tapeStyle'],
                          })
                        }
                        className="w-full px-2.5 py-2 border border-stone-200 rounded-lg text-xs bg-white"
                      >
                        <option value="none">None</option>
                        <option value="washi-pink">Pink Washi Tape</option>
                        <option value="washi-blue">Blue Washi Tape</option>
                        <option value="washi-cream">Cream Washi Tape</option>
                        <option value="pin-gold">Gold Pushpin</option>
                      </select>
                    </label>
                  </div>
                )}

                {editingExhibit.room === 'featured' && (
                  <label className="block space-y-1 pt-2 border-t border-stone-100">
                    <span className="text-xs text-stone-500">Featured Exhibit Layout</span>
                    <select
                      value={editingExhibit.featuredLayout || 'photo-left'}
                      onChange={(e) =>
                        updateExhibit(editingExhibit.id, { featuredLayout: e.target.value as FeaturedLayoutId })
                      }
                      className="w-full px-2.5 py-2 border border-stone-200 rounded-lg text-xs bg-white"
                    >
                      <option value="photo-left">Photo on Left, Writing on Right</option>
                      <option value="photo-right">Writing on Left, Photo on Right</option>
                      <option value="centered">Centered Frame & Message Below</option>
                    </select>
                  </label>
                )}
              </div>
            )}

            {/* === TAB 5: MUSIC & SOUNDTRACK === */}
            {tab === 'music' && (() => {
              const parsedYtId = extractYoutubeId(ytUrl);
              return (
                <div className="space-y-4">
                  {/* Prominent Sender's YouTube Background Song Card */}
                  <form
                    onSubmit={(e) => handleAddYoutubeTrack(e, true)}
                    className="p-4 rounded-xl border border-stone-200 bg-stone-50 space-y-3"
                  >
                    <div>
                      <h3 className="font-display text-xl font-medium">Sender&apos;s Background Song</h3>
                      <p className="text-xs text-stone-500 mt-0.5">
                        Paste any YouTube or YouTube Music URL. It plays automatically in the background as visitors walk through every room.
                      </p>
                    </div>

                    <input
                      type="text"
                      placeholder="Song title (e.g. Our Song — Artist)"
                      value={ytTitle}
                      onChange={(e) => setYtTitle(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Paste YouTube URL (https://youtu.be/... or watch?v=...)"
                      value={ytUrl}
                      onChange={(e) => {
                        setYtUrl(e.target.value);
                        if (ytStatus) setYtStatus('');
                      }}
                      className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-xs"
                    />

                    {parsedYtId && (
                      <div className="flex items-center gap-3 p-2 rounded-lg bg-white border border-stone-200">
                        <img
                          src={getYoutubeThumbUrl(parsedYtId)}
                          alt="YouTube preview"
                          className="w-16 h-10 rounded object-cover shrink-0"
                        />
                        <div className="min-w-0 text-xs">
                          <div className="font-medium truncate">{ytTitle.trim() || 'Ready to play in background'}</div>
                          <div className="text-[11px] text-stone-500">Video ID: {parsedYtId}</div>
                        </div>
                      </div>
                    )}

                    {ytStatus && <p className="text-xs text-stone-700">{ytStatus}</p>}

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="submit"
                        className="flex-1 px-3 py-2 rounded-lg bg-stone-900 text-white text-xs font-medium cursor-pointer hover:bg-stone-800 whitespace-nowrap"
                      >
                        Set as Main Song
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const id = extractYoutubeId(ytUrl);
                          if (!id) {
                            setYtStatus('Please paste a valid YouTube video URL.');
                            return;
                          }
                          const onlyTrack: MusicTrack = {
                            id: `yt-${Date.now().toString(36)}`,
                            title: ytTitle.trim() || 'Our Background Song',
                            artist: 'YouTube',
                            durationSec: 240,
                            sourceType: 'youtube',
                            youtubeId: id,
                            assignedRoom: 'all',
                            coverAccent: activeMuseum.theme.accentColor,
                          };
                          onUpdateMuseum({
                            ...activeMuseum,
                            updatedAt: new Date().toISOString(),
                            playlist: [onlyTrack],
                            musicAutoplay: true,
                            musicRoomCrossfade: false,
                          });
                          setYtUrl('');
                          setYtTitle('');
                          setYtStatus('Replaced all preset songs with your YouTube track!');
                          window.setTimeout(() => setYtStatus(''), 3500);
                        }}
                        className="px-3 py-2 rounded-lg border border-stone-900 bg-white text-stone-900 text-xs font-medium cursor-pointer hover:bg-stone-100 whitespace-nowrap"
                      >
                        Use Only This
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleAddYoutubeTrack(e, false)}
                        className="px-3 py-2 rounded-lg border border-stone-300 bg-white text-stone-800 text-xs font-medium cursor-pointer hover:bg-stone-100 whitespace-nowrap"
                      >
                        Queue
                      </button>
                    </div>
                  </form>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-medium uppercase tracking-wider text-stone-500">
                        Playlist Order ({activeMuseum.playlist.length})
                      </h4>
                      {activeMuseum.playlist.length > 0 && (
                        <button
                          type="button"
                          onClick={() => onUpdateMuseum({ ...activeMuseum, playlist: [] })}
                          className="text-[11px] text-rose-600 hover:underline cursor-pointer"
                        >
                          Clear all tracks
                        </button>
                      )}
                    </div>
                    {activeMuseum.playlist.length === 0 && (
                      <p className="text-xs text-stone-500 p-3 rounded-xl border border-dashed border-stone-300 bg-white text-center">
                        No songs added yet. Paste any YouTube URL above or upload your own audio file below.
                      </p>
                    )}
                    {activeMuseum.playlist.map((track, idx) => (
                      <div
                        key={track.id}
                        className="p-2.5 rounded-xl border border-stone-200 bg-white space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {track.sourceType === 'youtube' && track.youtubeId ? (
                              <img
                                src={getYoutubeThumbUrl(track.youtubeId)}
                                alt=""
                                className="w-10 h-7 rounded object-cover shrink-0"
                              />
                            ) : (
                              <span
                                className="w-8 h-7 rounded flex items-center justify-center shrink-0"
                                style={{ backgroundColor: track.coverAccent || activeMuseum.theme.accentColor }}
                              >
                                <Music className="w-3.5 h-3.5 text-white" />
                              </span>
                            )}
                            <div className="min-w-0">
                              <div className="text-xs font-medium truncate">
                                {idx === 0 && '★ '}
                                {track.title}
                              </div>
                              <div className="text-[11px] text-stone-400 capitalize">
                                {track.sourceType === 'youtube' ? 'YouTube Background Audio' : track.sourceType}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {idx > 0 && (
                              <button
                                type="button"
                                title="Set as main background song"
                                onClick={() => handleSetPrimaryTrack(idx)}
                                className="p-1 text-stone-400 hover:text-amber-600 cursor-pointer"
                              >
                                <Star className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              title="Move up"
                              disabled={idx === 0}
                              onClick={() => handleMoveTrack(idx, -1)}
                              className="p-1 text-stone-400 hover:text-stone-800 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Move down"
                              disabled={idx === activeMuseum.playlist.length - 1}
                              onClick={() => handleMoveTrack(idx, 1)}
                              className="p-1 text-stone-400 hover:text-stone-800 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Remove track"
                              onClick={() =>
                                onUpdateMuseum({
                                  ...activeMuseum,
                                  playlist: activeMuseum.playlist.filter((_, i) => i !== idx),
                                })
                              }
                              className="p-1 text-stone-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500 pt-1 border-t border-stone-100">
                          <span>Plays in:</span>
                          <select
                            value={track.assignedRoom || 'all'}
                            onChange={(e) => handleUpdateTrackRoom(idx, e.target.value as RoomId | 'all')}
                            className="px-2 py-1 border border-stone-200 rounded bg-stone-50 text-[11px]"
                          >
                            <option value="all">All Rooms</option>
                            <option value="entrance">Entrance Hall</option>
                            <option value="corridor">The Long Gallery</option>
                            <option value="featured">Atrium Pavilion</option>
                            <option value="scrapbook">Scrapbook Wall</option>
                            <option value="final">The Quiet Room</option>
                          </select>
                        </div>
                      </div>
                    ))}
                  </div>

                  <label className="w-full px-4 py-2.5 rounded-lg border border-dashed border-stone-300 bg-stone-50 text-xs flex items-center justify-center gap-2 cursor-pointer hover:bg-stone-100">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Or Upload Audio File (MP3 / WAV / M4A)</span>
                    <input
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={(e) => handleUploadMusicTrack(e.target.files?.[0])}
                    />
                  </label>

                  <div className="pt-3 border-t border-stone-100 space-y-2.5 text-xs">
                    <label className="block space-y-1">
                      <div className="flex justify-between text-stone-500">
                        <span>Starting Volume</span>
                        <span className="tabular-nums">{Math.round(activeMuseum.musicVolume * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={activeMuseum.musicVolume}
                        onChange={(e) => onUpdateMuseum({ ...activeMuseum, musicVolume: parseFloat(e.target.value) })}
                        className="w-full"
                      />
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={activeMuseum.musicAutoplay}
                        onChange={(e) => onUpdateMuseum({ ...activeMuseum, musicAutoplay: e.target.checked })}
                      />
                      <span>Start music automatically when visitor enters</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={activeMuseum.musicRoomCrossfade}
                        onChange={(e) => onUpdateMuseum({ ...activeMuseum, musicRoomCrossfade: e.target.checked })}
                      />
                      <span>Switch songs automatically based on room assignment</span>
                    </label>
                  </div>
                </div>
              );
            })()}

            {/* === TAB 6: SHARE, PRIVACY & GUESTBOOK MODERATION === */}
            {tab === 'share' && (
              <div className="space-y-5">
                <div className="space-y-3">
                  <h3 className="font-display text-xl font-medium">Publish & Share Link</h3>
                  <label className="flex items-center justify-between p-3 rounded-xl border border-stone-200 cursor-pointer">
                    <div>
                      <div className="text-xs font-medium">Published Status</div>
                      <div className="text-[11px] text-stone-500">
                        {activeMuseum.privacy.isPublished ? 'Accessible to invited visitors' : 'Hidden private draft'}
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={activeMuseum.privacy.isPublished}
                      onChange={(e) =>
                        onUpdateMuseum({
                          ...activeMuseum,
                          privacy: { ...activeMuseum.privacy, isPublished: e.target.checked },
                        })
                      }
                    />
                  </label>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={shortShareUrl || 'Click Generate & Copy to create a short link'}
                      className="flex-1 px-3 py-2 text-xs bg-stone-50 border border-stone-200 rounded-lg text-stone-600"
                    />
                    <button
                      type="button"
                      onClick={handleCopyShare}
                      disabled={isGeneratingShare}
                      className="px-3.5 py-2 rounded-lg bg-stone-900 text-white text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
                    >
                      {isGeneratingShare ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : copiedLink ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{isGeneratingShare ? 'Creating…' : copiedLink ? 'Copied' : shortShareUrl ? 'Copy' : 'Generate & Copy'}</span>
                    </button>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs text-stone-500">Visibility</span>
                    <select
                      value={activeMuseum.privacy.visibility}
                      onChange={(e) =>
                        onUpdateMuseum({
                          ...activeMuseum,
                          privacy: {
                            ...activeMuseum.privacy,
                            visibility: e.target.value as MuseumData['privacy']['visibility'],
                          },
                        })
                      }
                      className="w-full px-3 py-2 border border-stone-200 rounded-lg text-xs bg-white"
                    >
                      <option value="public-link">Anyone with the link can view</option>
                      <option value="password">Password-protected access</option>
                      <option value="private">Private draft (creator only)</option>
                    </select>
                  </label>

                  {activeMuseum.privacy.visibility === 'password' && (
                    <div className="flex gap-2">
                      <input
                        type="password"
                        value={passwordDraft}
                        onChange={(e) => setPasswordDraft(e.target.value)}
                        placeholder="Set museum passphrase…"
                        className="flex-1 px-3 py-2 border border-stone-200 rounded-lg text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!passwordDraft.trim()) return;
                          onUpdateMuseum({
                            ...activeMuseum,
                            privacy: { ...activeMuseum.privacy, passwordHash: hashAccessPassword(passwordDraft) },
                          });
                          setPasswordDraft('');
                        }}
                        className="px-3 py-2 rounded-lg bg-stone-800 text-white text-xs cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  )}
                </div>

                {/* Guestbook Moderation */}
                <div className="pt-4 border-t border-stone-100 space-y-3">
                  <h3 className="font-display text-xl font-medium">Guestbook Settings</h3>
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={activeMuseum.privacy.guestbookEnabled}
                      onChange={(e) =>
                        onUpdateMuseum({
                          ...activeMuseum,
                          privacy: { ...activeMuseum.privacy, guestbookEnabled: e.target.checked },
                        })
                      }
                    />
                    <span>Enable Guestbook in Final Room</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={activeMuseum.privacy.guestbookRequireApproval}
                      onChange={(e) =>
                        onUpdateMuseum({
                          ...activeMuseum,
                          privacy: { ...activeMuseum.privacy, guestbookRequireApproval: e.target.checked },
                        })
                      }
                    />
                    <span>Require curator approval before notes appear</span>
                  </label>

                  <div className="space-y-2 pt-2">
                    {guestbookItems.length === 0 ? (
                      <p className="text-xs text-stone-400">No guestbook notes yet.</p>
                    ) : (
                      guestbookItems.map((item) => (
                        <div key={item.id} className="p-3 rounded-xl border border-stone-200 text-xs space-y-1.5">
                          <p className="font-medium">{item.authorName}</p>
                          <p className="text-stone-600">{item.message}</p>
                          <div className="flex items-center gap-3 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                updateGuestbookEntryApproval(item.id, !item.approved);
                                setGuestbookItems(loadGuestbook(activeMuseum.id));
                              }}
                              className="underline cursor-pointer text-stone-700"
                            >
                              {item.approved ? 'Hide' : 'Approve'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                deleteGuestbookEntry(item.id);
                                setGuestbookItems(loadGuestbook(activeMuseum.id));
                              }}
                              className="underline cursor-pointer text-rose-600"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {museums.length > 1 && (
                  <div className="pt-4 border-t border-stone-100">
                    <button
                      type="button"
                      onClick={() => onDeleteMuseum(activeMuseum.id)}
                      className="text-xs text-rose-600 hover:underline cursor-pointer"
                    >
                      Delete this museum
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>

        {/* Right Live Real-Time 3D Preview Panel */}
        <main className="flex-1 relative min-h-[260px] bg-stone-200">
          <MuseumViewport
            ref={viewportRef}
            museum={activeMuseum}
            embeddedPreview
            previewRoom={previewRoom}
            onSelectExhibit={(id) => {
              setEditingExhibitId(id);
              setTab('memories');
            }}
          />

          {/* Compact Room Jump Strip for Live Preview */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-white/90 border border-stone-200 rounded-xl p-1 shadow-md max-w-[94%] overflow-x-auto">
            {activeMuseum.rooms.map((rm) => (
              <button
                key={rm.id}
                type="button"
                onClick={() => {
                  setPreviewRoom(rm.id);
                  viewportRef.current?.goToRoom(rm.id);
                }}
                className={`px-3 py-1.5 text-[11px] font-medium rounded-lg whitespace-nowrap cursor-pointer transition-colors ${
                  previewRoom === rm.id ? 'bg-stone-900 text-white' : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                {rm.name}
              </button>
            ))}
          </div>
        </main>
      </div>

      {/* Create New Museum Modal */}
      {showNewMuseumModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowNewMuseumModal(false)}
        >
          <form
            onSubmit={handleCreateNewMuseum}
            className="w-full max-w-md bg-white rounded-2xl p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-medium">Create a New Museum</h2>
              <button type="button" onClick={() => setShowNewMuseumModal(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <label className="block space-y-1">
              <span className="text-xs text-stone-500">Museum Name</span>
              <input
                type="text"
                required
                placeholder="e.g. Summer in Lisbon"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full px-3 py-2 border border-stone-200 rounded-lg text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-stone-500">Dedicated To</span>
              <input
                type="text"
                required
                placeholder="Recipient's name"
                value={newRecipient}
                onChange={(e) => setNewRecipient(e.target.value)}
                className="w-full px-3 py-2 border border-stone-200 rounded-lg text-sm"
              />
            </label>
            <div className="space-y-1.5">
              <span className="text-xs text-stone-500">Choose a Color Theme</span>
              <div className="grid grid-cols-2 gap-2">
                {STARTER_TEMPLATES.map((tpl) => {
                  const p = THEME_PRESETS[tpl.preset];
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setNewTemplateId(tpl.id)}
                      className={`p-2.5 rounded-lg border text-left text-xs cursor-pointer transition-colors ${
                        newTemplateId === tpl.id
                          ? 'border-stone-900 bg-stone-50 font-medium ring-1 ring-stone-900/10'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <div className="flex items-center gap-1 mb-1.5">
                        <span className="w-3.5 h-3.5 rounded-full border border-black/15" style={{ backgroundColor: p.wallColor }} />
                        <span className="w-3.5 h-3.5 rounded-full border border-black/15" style={{ backgroundColor: p.floorAccentColor }} />
                        <span className="w-3.5 h-3.5 rounded-full border border-black/15" style={{ backgroundColor: p.floorColor }} />
                        <span className="w-3.5 h-3.5 rounded-full border border-black/15" style={{ backgroundColor: p.trimColor }} />
                      </div>
                      <div className="leading-snug">{tpl.label}</div>
                    </button>
                  );
                })}
              </div>
            </div>
            <p className="text-xs text-stone-500 bg-stone-50 border border-stone-200 rounded-lg px-3 py-2">
              Starts completely blank — no pre-written text, sample photos, or default songs. Upload your own photos, videos, notes, and YouTube song right inside.
            </p>
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-stone-900 text-white text-xs font-medium uppercase tracking-wider cursor-pointer"
            >
              Create Blank Museum
            </button>
          </form>
        </div>
      )}

      {/* Share Museum Modal */}
      {showShareModal && (
        <ShareMuseumModal
          museum={activeMuseum}
          onClose={() => setShowShareModal(false)}
          onOpenPrivacyTab={() => setTab('share')}
        />
      )}
    </div>
  );
};