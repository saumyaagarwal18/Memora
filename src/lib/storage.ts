import { CreatorProfile, GuestbookEntry, MuseumData } from '../types/museum';
import { createSampleMuseum } from '../data/sampleMuseum';
import { THEME_PRESETS } from '../data/themes';
import { getArtworkDataUrl } from './artworkGenerator';
import { buildMuseumShareUrl } from './shareLink';

const MUSEUMS_KEY = 'memora_museums_v1';
const GUESTBOOK_KEY = 'memora_guestbook_v1';
const CREATOR_KEY = 'memora_creator_profile_v1';
const CREATOR_ACCOUNTS_KEY = 'memora_creator_accounts_v1';

// IndexedDB stores large uploaded photos, videos, and audio blobs safely beyond localStorage limits.
const IDB_NAME = 'memora_media_store_v1';
const IDB_STORE = 'blobs';

let dbPromise: Promise<IDBDatabase> | null = null;
const blobUrlCache = new Map<string, string>();

function openMediaDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

export async function saveMediaBlob(blob: Blob, prefix = 'media'): Promise<string> {
  const id = `idb:${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const db = await openMediaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(blob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  const url = URL.createObjectURL(blob);
  blobUrlCache.set(id, url);
  return id;
}

export async function loadMediaUrl(src: string, fallbackAspectRatio = 4 / 3): Promise<string> {
  if (!src) return '';
  if (src.startsWith('artwork:')) {
    return getArtworkDataUrl(src.slice('artwork:'.length), fallbackAspectRatio);
  }
  if (!src.startsWith('idb:')) {
    return src;
  }
  const cached = blobUrlCache.get(src);
  if (cached) return cached;
  try {
    const db = await openMediaDb();
    const blob = await new Promise<Blob | undefined>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(src);
      req.onsuccess = () => resolve(req.result as Blob | undefined);
      req.onerror = () => reject(req.error);
    });
    if (!blob) return '';
    const url = URL.createObjectURL(blob);
    blobUrlCache.set(src, url);
    return url;
  } catch {
    return '';
  }
}

export function resolveSyncMediaUrl(src: string, fallbackAspectRatio = 4 / 3): string {
  if (!src) return '';
  if (src.startsWith('artwork:')) {
    return getArtworkDataUrl(src.slice('artwork:'.length), fallbackAspectRatio);
  }
  if (src.startsWith('idb:')) {
    return blobUrlCache.get(src) || '';
  }
  return src;
}

// Compress uploaded image files cleanly for snappy 3D texture rendering and compact storage
export async function processAndStoreImage(file: File, maxDim = 1280): Promise<{ src: string; aspectRatio: number }> {
  const bitmap = await createImageBitmap(file);
  const ratio = bitmap.width / bitmap.height;
  let targetW = bitmap.width;
  let targetH = bitmap.height;
  if (targetW > maxDim || targetH > maxDim) {
    if (ratio >= 1) {
      targetW = maxDim;
      targetH = Math.round(maxDim / ratio);
    } else {
      targetH = maxDim;
      targetW = Math.round(maxDim * ratio);
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not process image.');
  ctx.drawImage(bitmap, 0, 0, targetW, targetH);
  bitmap.close?.();

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode image.'))),
      'image/jpeg',
      0.86
    );
  });
  const src = await saveMediaBlob(blob, 'img');
  return { src, aspectRatio: ratio };
}

export async function processAndStoreMediaFile(file: File, prefix = 'file'): Promise<string> {
  return saveMediaBlob(file, prefix);
}

// Simple deterministic password hash (client-side privacy gate)
export function hashAccessPassword(password: string): string {
  let hash = 2166136261;
  const str = `memora::${password.trim()}`;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

const OLD_PALE_WALLS = new Set([
  '#F5E4E8', '#FAF4F2', '#F3E4E8', '#DC9FB1', '#DDD9D0', '#DFB695', '#8FB094',
  '#9E4764', '#356950', '#2C4B73', '#A64E38',
]);

function upgradeLegacyPalette(m: MuseumData): MuseumData {
  let next = m;
  if (next.theme && OLD_PALE_WALLS.has(next.theme.wallColor.toUpperCase())) {
    const preset = THEME_PRESETS[next.theme.presetId] || THEME_PRESETS['romantic-pastel'];
    next = { ...next, theme: { ...preset } };
  }
  if (next.invitation && /spring collection/i.test(next.invitation.dateLabel || '')) {
    next = { ...next, invitation: { ...next.invitation, dateLabel: '' } };
  }
  return next;
}

export function loadMuseums(): MuseumData[] {
  try {
    const raw = localStorage.getItem(MUSEUMS_KEY);
    if (!raw) {
      const sample = createSampleMuseum();
      saveMuseums([sample]);
      return [sample];
    }
    const parsed = JSON.parse(raw) as MuseumData[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      const sample = createSampleMuseum();
      saveMuseums([sample]);
      return [sample];
    }
    const upgraded = parsed.map(upgradeLegacyPalette);
    return upgraded;
  } catch {
    const sample = createSampleMuseum();
    return [sample];
  }
}

export function saveMuseums(museums: MuseumData[]): void {
  try {
    localStorage.setItem(MUSEUMS_KEY, JSON.stringify(museums));
  } catch (err) {
    console.error('Failed saving museums to localStorage:', err);
  }
}

export function loadGuestbook(museumId: string): GuestbookEntry[] {
  try {
    const raw = localStorage.getItem(GUESTBOOK_KEY);
    const all: GuestbookEntry[] = raw ? JSON.parse(raw) : [];
    const entries = all.filter((e) => e.museumId === museumId);
    if (entries.length === 0 && museumId === 'all-the-things-we-love') {
      const seeded: GuestbookEntry[] = [
        {
          id: 'gb-seed-1',
          museumId,
          authorName: 'Alex',
          message:
            'I actually teared up walking down the long corridor. Seeing the beach day framed like a real exhibit is something I’ll treasure forever.',
          createdAt: '2026-04-12T18:24:00.000Z',
          approved: true,
        },
      ];
      localStorage.setItem(GUESTBOOK_KEY, JSON.stringify([...all, ...seeded]));
      return seeded;
    }
    return entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

export function saveGuestbookEntry(entry: GuestbookEntry): GuestbookEntry[] {
  try {
    const raw = localStorage.getItem(GUESTBOOK_KEY);
    const all: GuestbookEntry[] = raw ? JSON.parse(raw) : [];
    const next = [entry, ...all];
    localStorage.setItem(GUESTBOOK_KEY, JSON.stringify(next));
    return next.filter((e) => e.museumId === entry.museumId);
  } catch {
    return [entry];
  }
}

export function updateGuestbookEntryApproval(entryId: string, approved: boolean): void {
  try {
    const raw = localStorage.getItem(GUESTBOOK_KEY);
    const all: GuestbookEntry[] = raw ? JSON.parse(raw) : [];
    const next = all.map((e) => (e.id === entryId ? { ...e, approved } : e));
    localStorage.setItem(GUESTBOOK_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function deleteGuestbookEntry(entryId: string): void {
  try {
    const raw = localStorage.getItem(GUESTBOOK_KEY);
    const all: GuestbookEntry[] = raw ? JSON.parse(raw) : [];
    localStorage.setItem(GUESTBOOK_KEY, JSON.stringify(all.filter((e) => e.id !== entryId)));
  } catch {
    // ignore
  }
}

export function getShareableUrl(museum: MuseumData): string {
  return buildMuseumShareUrl(museum);
}

// Local Creator Profile Auth (since user declined Cloud SQL hosted database)
interface StoredAccount extends CreatorProfile {
  passwordHash: string;
}

export function getActiveCreator(): CreatorProfile | null {
  try {
    const raw = localStorage.getItem(CREATOR_KEY);
    return raw ? (JSON.parse(raw) as CreatorProfile) : null;
  } catch {
    return null;
  }
}

export function signInCreator(email: string, password: string): { ok: true; profile: CreatorProfile } | { ok: false; error: string } {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !password) {
    return { ok: false, error: 'Please enter both email and password.' };
  }
  const raw = localStorage.getItem(CREATOR_ACCOUNTS_KEY);
  const accounts: StoredAccount[] = raw ? JSON.parse(raw) : [];
  const existing = accounts.find((a) => a.email === normalized);
  if (!existing) {
    return { ok: false, error: 'No local creator account found with this email.' };
  }
  if (existing.passwordHash !== hashAccessPassword(password)) {
    return { ok: false, error: 'Incorrect password.' };
  }
  const profile: CreatorProfile = {
    id: existing.id,
    displayName: existing.displayName,
    email: existing.email,
    createdAt: existing.createdAt,
  };
  localStorage.setItem(CREATOR_KEY, JSON.stringify(profile));
  return { ok: true, profile };
}

export function registerCreator(displayName: string, email: string, password: string): { ok: true; profile: CreatorProfile } | { ok: false; error: string } {
  const normalized = email.trim().toLowerCase();
  if (!displayName.trim() || !normalized || password.length < 4) {
    return { ok: false, error: 'Enter a name, valid email, and password (4+ characters).' };
  }
  const raw = localStorage.getItem(CREATOR_ACCOUNTS_KEY);
  const accounts: StoredAccount[] = raw ? JSON.parse(raw) : [];
  if (accounts.some((a) => a.email === normalized)) {
    return { ok: false, error: 'An account with this email already exists on this browser.' };
  }
  const acc: StoredAccount = {
    id: `creator-${Date.now().toString(36)}`,
    displayName: displayName.trim(),
    email: normalized,
    createdAt: new Date().toISOString(),
    passwordHash: hashAccessPassword(password),
  };
  localStorage.setItem(CREATOR_ACCOUNTS_KEY, JSON.stringify([...accounts, acc]));
  const profile: CreatorProfile = {
    id: acc.id,
    displayName: acc.displayName,
    email: acc.email,
    createdAt: acc.createdAt,
  };
  localStorage.setItem(CREATOR_KEY, JSON.stringify(profile));
  return { ok: true, profile };
}

export function signOutCreator(): void {
  localStorage.removeItem(CREATOR_KEY);
}

export function createDemoCreatorSession(): CreatorProfile {
  const profile: CreatorProfile = {
    id: 'demo-creator',
    displayName: 'Maya',
    email: 'studio@memora.local',
    createdAt: new Date().toISOString(),
  };
  localStorage.setItem(CREATOR_KEY, JSON.stringify(profile));
  return profile;
}
