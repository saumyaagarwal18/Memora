export type ThemePresetId =
  | 'romantic-pastel'
  | 'vintage'
  | 'modern'
  | 'garden'
  | 'celestial'
  | 'scrapbook';

export type RoomId =
  | 'entrance'
  | 'corridor'
  | 'featured'
  | 'scrapbook'
  | 'final';

export type WallSide = 'left' | 'right' | 'center';

export type FrameStyleId =
  | 'minimalist'
  | 'vintage'
  | 'polaroid'
  | 'floating'
  | 'oval'
  | 'scalloped'
  | 'custom';

export type WallMaterialId = 'plaster' | 'wainscoting' | 'wallpaper' | 'wood' | 'concrete' | 'paper';
export type FloorMaterialId = 'wood' | 'marble' | 'tile' | 'stone' | 'carpet';
export type CeilingStyleId = 'coffered' | 'recessed' | 'skylight' | 'beams' | 'starry';
export type LightingMoodId = 'warm' | 'soft-daylight' | 'golden' | 'evening' | 'starlight';
export type ArchStyleId = 'classic-arch' | 'rectangular' | 'ornate-arch';
export type PlaqueStyleId = 'ivory-card' | 'brass' | 'minimal-white' | 'chalk' | 'pastel-note';
export type InvitationBackdropId = 'gradient' | 'paper' | 'floral' | 'starry' | 'minimal' | 'photo';
export type FeaturedLayoutId = 'photo-left' | 'photo-right' | 'photo-above' | 'centered';
export type MuseumLayoutId = 'full-museum' | 'entrance-corridor' | 'open-gallery' | 'scrapbook-focus';

export interface ThemeConfig {
  presetId: ThemePresetId;
  name: string;
  description: string;
  // Architectural colors
  wallColor: string;
  wallSecondaryColor: string; // Panel/wainscoting contrast
  trimColor: string; // Baseboard & crown moulding
  floorColor: string;
  floorAccentColor: string; // Runner / border / grout
  ceilingColor: string;
  accentColor: string; // Primary UI & interactive highlight
  accentTextColor: string;
  textColor: string; // Primary UI & wall label ink
  mutedTextColor: string;
  fogColor: string;
  skyColor: string;
  // Materials
  wallMaterial: WallMaterialId;
  floorMaterial: FloorMaterialId;
  ceilingStyle: CeilingStyleId;
  archStyle: ArchStyleId;
  lightingMood: LightingMoodId;
  lightIntensity: number; // 0.6 to 1.6
  ceilingHeight: number; // 4.2 to 5.6
  // Frames & Plaques
  defaultFrameStyle: FrameStyleId;
  defaultFrameColor: string;
  defaultFrameThickness: number; // 0.04 to 0.14
  defaultMatColor: string;
  plaqueStyle: PlaqueStyleId;
  // Invitation & Letter
  invitationBackdrop: InvitationBackdropId;
  invitationBgTop: string;
  invitationBgBottom: string;
  cardBgColor: string;
  cardBorderColor: string;
  facadeWallColor: string;
  facadeTrimColor: string;
  facadeRoofColor: string;
  facadeDoorColor: string;
  facadeWindowGlow: string;
  paperColor: string;
  paperBorderColor: string;
  inkColor: string;
  // Botanical & Decor
  decorMotif: 'floral' | 'antique' | 'minimal' | 'botanical' | 'celestial' | 'washi';
  ambientParticleColor: string;
  showChandeliers: boolean;
  showPlants: boolean;
  showBenches: boolean;
}

export interface MemoryMediaItem {
  id: string;
  type: 'image' | 'video';
  src: string; // Data URL, IndexedDB key resolved to blob URL, or generated artwork key
  caption?: string;
  aspectRatio?: number; // width / height
}

export interface MemoryExhibit {
  id: string;
  title: string;
  date: string;
  location?: string;
  caption: string; // Short museum plaque text
  story: string; // Full personal message
  quote?: string; // Handwritten pull quote
  media: MemoryMediaItem[];
  audioSrc?: string; // Optional voice note / recorded message
  audioTitle?: string;
  audioDuration?: number;
  letterText?: string; // Optional document/letter exhibit text
  room: RoomId;
  wall: WallSide;
  slotIndex: number; // Position along wall
  frameStyle: FrameStyleId;
  frameColor?: string;
  scale: number; // 0.7 to 1.6
  rotationDeg?: number; // Subtle scrapbook tilt (-8 to +8)
  isFeatured?: boolean;
  featuredLayout?: FeaturedLayoutId;
  tapeStyle?: 'washi-pink' | 'washi-blue' | 'washi-cream' | 'pin-gold' | 'none';
  sticker?: 'none' | 'heart' | 'star' | 'flower' | 'stamp';
  artworkKey?: string; // Internal procedural artwork identifier for default sample exhibits
}

export interface RoomCopy {
  id: RoomId;
  name: string;
  subtitle: string;
  plaqueTitle: string;
  plaqueBody: string;
}

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  durationSec: number;
  sourceType: 'ambient' | 'upload' | 'youtube';
  ambientPresetId?: 'soft-mornings' | 'sunlight-lace' | 'window-letters' | 'starlight-atrium';
  audioSrc?: string; // Uploaded audio URL / blob URL
  youtubeId?: string; // Official YouTube video ID for embed
  assignedRoom?: RoomId | 'all';
  coverAccent: string;
}

export interface GuestbookEntry {
  id: string;
  museumId: string;
  authorName: string;
  message: string;
  photoSrc?: string;
  voiceNoteSrc?: string;
  voiceNoteDuration?: number;
  createdAt: string;
  approved: boolean;
}

export interface PrivacySettings {
  isPublished: boolean;
  visibility: 'public-link' | 'password' | 'private';
  passwordHash?: string;
  expiresAt?: string;
  guestbookEnabled: boolean;
  guestbookRequireApproval: boolean;
}

export interface InvitationSettings {
  title: string;
  subtitle: string;
  eyebrow: string;
  senderName: string;
  senderInitials: string;
  recipientName: string;
  dateLabel: string;
  ctaLabel: string;
  friezeText: string;
  coverPhotoSrc?: string;
  leftPageHeading: string;
  leftPageNote: string;
  letterSalutation: string;
  letterBody: string;
  letterClosing: string;
  enterButtonLabel: string;
  finalRoomTitle: string;
  finalRoomMessage: string;
}

export interface MuseumData {
  id: string;
  slug: string;
  ownerId: string;
  name: string;
  occasion: string;
  layout: MuseumLayoutId;
  createdAt: string;
  updatedAt: string;
  theme: ThemeConfig;
  invitation: InvitationSettings;
  rooms: RoomCopy[];
  exhibits: MemoryExhibit[];
  playlist: MusicTrack[];
  musicAutoplay: boolean;
  musicVolume: number; // 0 to 1
  musicRoomCrossfade: boolean;
  privacy: PrivacySettings;
}

export interface CreatorProfile {
  id: string;
  displayName: string;
  email: string;
  createdAt: string;
}

export type AppScreen = 'invitation' | 'letter' | 'museum' | 'creator';
