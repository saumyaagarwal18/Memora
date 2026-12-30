import { MuseumData } from '../types/museum';
import { THEME_PRESETS } from '../data/themes';

interface CompactSharePayload {
  v: 1;
  id: string;
  slug: string;
  name: string;
  occasion: string;
  theme: MuseumData['theme'];
  invitation: MuseumData['invitation'];
  rooms: MuseumData['rooms'];
  exhibits: MuseumData['exhibits'];
  playlist: MuseumData['playlist'];
  musicAutoplay: boolean;
  musicVolume: number;
  musicRoomCrossfade: boolean;
  privacy: MuseumData['privacy'];
}

function utf8ToBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToUtf8(b64url: string): string {
  let b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4 !== 0) b64 += '=';
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/** Counts how many media/audio blobs are stored only in this browser's IndexedDB. */
export function countLocalOnlyMedia(museum: MuseumData): number {
  let count = 0;
  if (museum.invitation.coverPhotoSrc?.startsWith('idb:')) count++;
  for (const ex of museum.exhibits) {
    if (ex.audioSrc?.startsWith('idb:')) count++;
    for (const m of ex.media) {
      if (m.src.startsWith('idb:')) count++;
    }
  }
  for (const t of museum.playlist) {
    if (t.audioSrc?.startsWith('idb:')) count++;
  }
  return count;
}

/** Encodes a museum into a portable URL so loved ones on other devices can open it right away. */
export function buildMuseumShareUrl(museum: MuseumData): string {
  if (typeof window === 'undefined') return `?museum=${museum.slug}`;

  const portableExhibits = museum.exhibits.map((ex) => ({
    ...ex,
    audioSrc: ex.audioSrc?.startsWith('idb:') ? undefined : ex.audioSrc,
    media: ex.media.filter((m) => !m.src.startsWith('idb:')),
  }));

  const portablePlaylist = museum.playlist
    .filter((t) => !t.audioSrc?.startsWith('idb:'))
    .map((t) => ({ ...t }));

  const payload: CompactSharePayload = {
    v: 1,
    id: museum.id,
    slug: museum.slug,
    name: museum.name,
    occasion: museum.occasion,
    theme: museum.theme,
    invitation: {
      ...museum.invitation,
      coverPhotoSrc: museum.invitation.coverPhotoSrc?.startsWith('idb:')
        ? undefined
        : museum.invitation.coverPhotoSrc,
    },
    rooms: museum.rooms,
    exhibits: portableExhibits,
    playlist: portablePlaylist,
    musicAutoplay: museum.musicAutoplay,
    musicVolume: museum.musicVolume,
    musicRoomCrossfade: museum.musicRoomCrossfade,
    privacy: museum.privacy,
  };

  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('museum', museum.slug);

  try {
    const encoded = utf8ToBase64Url(JSON.stringify(payload));
    // Keep URL safe even for very large museums
    if (encoded.length < 28000) {
      url.hash = `share=${encoded}`;
    }
  } catch {
    // Fallback cleanly to slug-only URL
  }
  return url.toString();
}

/** Decodes a shared museum snapshot from the URL hash (`#share=...`) if present. */
export function decodeSharedMuseumFromUrl(): MuseumData | null {
  if (typeof window === 'undefined') return null;
  try {
    const hash = window.location.hash || '';
    const match = hash.match(/(?:^#|&)share=([^&]+)/);
    const paramToken = new URLSearchParams(window.location.search).get('m');
    const token = match ? match[1] : paramToken;
    if (!token) return null;

    const json = base64UrlToUtf8(decodeURIComponent(token));
    const parsed = JSON.parse(json) as Partial<CompactSharePayload>;
    if (!parsed || !parsed.id || !parsed.invitation) return null;

    const preset =
      (parsed.theme?.presetId && THEME_PRESETS[parsed.theme.presetId]) ||
      THEME_PRESETS['romantic-pastel'];

    return {
      id: parsed.id,
      ownerId: 'shared-visitor',
      slug: parsed.slug || parsed.id,
      name: parsed.name || 'Personal Memory Museum',
      occasion: parsed.occasion || '',
      layout: 'full-museum',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      theme: parsed.theme ? { ...preset, ...parsed.theme } : { ...preset },
      invitation: parsed.invitation,
      rooms: Array.isArray(parsed.rooms) && parsed.rooms.length > 0 ? parsed.rooms : [],
      exhibits: Array.isArray(parsed.exhibits) ? parsed.exhibits : [],
      playlist: Array.isArray(parsed.playlist) ? parsed.playlist : [],
      musicAutoplay: parsed.musicAutoplay ?? true,
      musicVolume: typeof parsed.musicVolume === 'number' ? parsed.musicVolume : 0.6,
      musicRoomCrossfade: Boolean(parsed.musicRoomCrossfade),
      privacy: parsed.privacy || {
        isPublished: true,
        visibility: 'public-link',
        guestbookEnabled: true,
        guestbookRequireApproval: false,
      },
    };
  } catch {
    return null;
  }
}
