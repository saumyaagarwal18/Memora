import React, { useState } from 'react';
import { MuseumData, RoomId, ThemePresetId } from '../types/museum';
import { ThemeSwitcher } from './ThemeSwitcher';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Compass,
  HelpCircle,
  Home,
  Maximize2,
  Minimize2,
  X,
} from 'lucide-react';

interface Props {
  museum: MuseumData;
  activeRoom: RoomId;
  showHint: boolean;
  isPreviewMode: boolean;
  onDismissHint: () => void;
  onNavigateRoom: (roomId: RoomId) => void;
  onOpenGuestbook: () => void;
  onExitToInvitation: () => void;
  onBackToCreator?: () => void;
  onChangeTheme?: (presetId: ThemePresetId) => void;
  onVirtualMove: (forward: number, strafe: number) => void;
}

export const VisitorHud: React.FC<Props> = ({
  museum,
  activeRoom,
  showHint,
  isPreviewMode,
  onDismissHint,
  onNavigateRoom,
  onOpenGuestbook,
  onExitToInvitation,
  onBackToCreator,
  onChangeTheme,
  onVirtualMove,
}) => {
  const { theme } = museum;
  const [showMap, setShowMap] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const currentRoomMeta = museum.rooms.find((r) => r.id === activeRoom) || museum.rooms[0];

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  };

  return (
    <>
      {/* Unified Responsive Top HUD Bar (never clips off the right edge on phones!) */}
      <div className="fixed top-2.5 inset-x-2.5 sm:top-4 sm:inset-x-4 z-20 flex items-start justify-between gap-2 pointer-events-none">
        {/* Top-Left Minimal Museum Name & Current Room */}
        <div
          className="pointer-events-auto px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl shadow-sm flex flex-col min-w-0 max-w-[42vw] sm:max-w-[300px]"
          style={{
            backgroundColor: `${theme.cardBgColor}E8`,
            border: `1px solid ${theme.paperBorderColor}`,
            color: theme.inkColor,
          }}
        >
          <span className="font-script text-[15px] sm:text-lg leading-none font-semibold truncate">
            {museum.name}
          </span>
          <span className="mt-0.5 text-[10px] sm:text-[11px] truncate" style={{ color: theme.mutedTextColor }}>
            {currentRoomMeta?.name}
          </span>
        </div>

        {/* Top-Right Compact Utility Affordances */}
        <div className="pointer-events-auto shrink-0 flex items-center gap-1 sm:gap-1.5">
          {isPreviewMode && onBackToCreator && (
            <button
              type="button"
              onClick={onBackToCreator}
              className="px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-medium cursor-pointer shadow-sm whitespace-nowrap"
              style={{ backgroundColor: theme.accentColor, color: theme.accentTextColor }}
            >
              Studio
            </button>
          )}

          {onChangeTheme && (
            <ThemeSwitcher activeTheme={theme} onSelectTheme={onChangeTheme} />
          )}

        <button
          type="button"
          onClick={() => setShowMap((s) => !s)}
          aria-label="Room map"
          title="Rooms"
          className="px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
          style={{
            backgroundColor: `${theme.cardBgColor}E8`,
            border: `1px solid ${theme.paperBorderColor}`,
            color: theme.inkColor,
          }}
        >
          <Compass className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Rooms</span>
        </button>

        {museum.privacy.guestbookEnabled && (
          <button
            type="button"
            onClick={onOpenGuestbook}
            aria-label="Open guestbook"
            title="Leave a Memory"
            className="p-1.5 sm:p-2 rounded-lg cursor-pointer shadow-sm"
            style={{
              backgroundColor: `${theme.cardBgColor}E8`,
              border: `1px solid ${theme.paperBorderColor}`,
              color: theme.inkColor,
            }}
          >
            <BookOpen className="w-3.5 h-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowHelp((s) => !s)}
          aria-label="Controls help"
          title="How to navigate"
          className="p-1.5 sm:p-2 rounded-lg cursor-pointer shadow-sm"
          style={{
            backgroundColor: `${theme.cardBgColor}E8`,
            border: `1px solid ${theme.paperBorderColor}`,
            color: theme.inkColor,
          }}
        >
          <HelpCircle className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label="Toggle fullscreen"
          title="Fullscreen"
          className="hidden sm:flex p-1.5 sm:p-2 rounded-lg cursor-pointer shadow-sm"
          style={{
            backgroundColor: `${theme.cardBgColor}E8`,
            border: `1px solid ${theme.paperBorderColor}`,
            color: theme.inkColor,
          }}
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>

        <button
          type="button"
          onClick={onExitToInvitation}
          aria-label="Return to invitation"
          title="Return to invitation"
          className="p-1.5 sm:p-2 rounded-lg cursor-pointer shadow-sm"
          style={{
            backgroundColor: `${theme.cardBgColor}E8`,
            border: `1px solid ${theme.paperBorderColor}`,
            color: theme.inkColor,
          }}
        >
          <Home className="w-3.5 h-3.5" />
        </button>
        </div>
      </div>

      {/* Room Navigation Map Popover */}
      {showMap && (
        <div
          className="fixed top-16 right-4 z-30 w-64 rounded-xl p-2 shadow-xl space-y-1 animate-fade-in-up"
          style={{
            backgroundColor: `${theme.cardBgColor}F6`,
            border: `1px solid ${theme.paperBorderColor}`,
            color: theme.inkColor,
          }}
        >
          <div className="px-2.5 py-1.5 flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-[0.16em]" style={{ color: theme.mutedTextColor }}>
              Gallery Map
            </span>
            <button type="button" onClick={() => setShowMap(false)} className="cursor-pointer opacity-60">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {museum.rooms.map((rm, idx) => (
            <button
              key={rm.id}
              type="button"
              onClick={() => {
                onNavigateRoom(rm.id);
                setShowMap(false);
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs cursor-pointer flex items-center justify-between gap-2 transition-colors"
              style={{
                backgroundColor: activeRoom === rm.id ? `${theme.accentColor}20` : 'transparent',
              }}
            >
              <div>
                <div className="font-medium">
                  0{idx + 1}. {rm.name}
                </div>
                <div className="text-[11px] opacity-65">{rm.subtitle}</div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* First-Entry Gentle Movement Hint */}
      {showHint && (
        <div
          className="fixed top-20 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-xl shadow-md flex items-center gap-3 text-xs animate-fade-in-up max-w-[90vw]"
          style={{
            backgroundColor: `${theme.cardBgColor}EE`,
            border: `1px solid ${theme.paperBorderColor}`,
            color: theme.inkColor,
          }}
        >
          <span>Drag to look · W A S D or floor discs to walk · Click any frame</span>
          <button
            type="button"
            onClick={onDismissHint}
            aria-label="Dismiss hint"
            className="cursor-pointer opacity-60 hover:opacity-100"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Help Instructions Modal */}
      {showHelp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(20,14,18,0.55)' }}
          onClick={() => setShowHelp(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl p-6 shadow-2xl space-y-4"
            style={{
              backgroundColor: theme.paperColor,
              border: `1px solid ${theme.paperBorderColor}`,
              color: theme.inkColor,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-medium">Exploring the Museum</h3>
              <button type="button" onClick={() => setShowHelp(false)} className="cursor-pointer opacity-70">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-sm">
              <p><strong>Look around:</strong> Click and drag anywhere (or touch-drag on mobile).</p>
              <p><strong>Walk:</strong> Use W / A / S / D, Arrow keys, scroll wheel, or tap the circular floor discs.</p>
              <p><strong>Inspect a memory:</strong> Click or tap any framed photograph to step closer and read its story.</p>
              <p><strong>Jump rooms:</strong> Use the Rooms menu in the top-right corner anytime.</p>
            </div>
          </div>
        </div>
      )}

      {/* Compact Mobile Touch Directional Controls (shown on smaller screens) */}
      <div className="fixed bottom-20 right-3 z-20 flex md:hidden flex-col items-center gap-1 select-none">
        <button
          type="button"
          onPointerDown={() => onVirtualMove(1, 0)}
          onPointerUp={() => onVirtualMove(0, 0)}
          onPointerLeave={() => onVirtualMove(0, 0)}
          aria-label="Move forward"
          className="w-9 h-9 rounded-full flex items-center justify-center shadow"
          style={{
            backgroundColor: `${theme.cardBgColor}D9`,
            border: `1px solid ${theme.paperBorderColor}`,
            color: theme.inkColor,
          }}
        >
          <ArrowUp className="w-4 h-4" />
        </button>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onPointerDown={() => onVirtualMove(0, -1)}
            onPointerUp={() => onVirtualMove(0, 0)}
            onPointerLeave={() => onVirtualMove(0, 0)}
            aria-label="Move left"
            className="w-9 h-9 rounded-full flex items-center justify-center shadow"
            style={{
              backgroundColor: `${theme.cardBgColor}D9`,
              border: `1px solid ${theme.paperBorderColor}`,
              color: theme.inkColor,
            }}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onPointerDown={() => onVirtualMove(-1, 0)}
            onPointerUp={() => onVirtualMove(0, 0)}
            onPointerLeave={() => onVirtualMove(0, 0)}
            aria-label="Move backward"
            className="w-9 h-9 rounded-full flex items-center justify-center shadow"
            style={{
              backgroundColor: `${theme.cardBgColor}D9`,
              border: `1px solid ${theme.paperBorderColor}`,
              color: theme.inkColor,
            }}
          >
            <ArrowDown className="w-4 h-4" />
          </button>
          <button
            type="button"
            onPointerDown={() => onVirtualMove(0, 1)}
            onPointerUp={() => onVirtualMove(0, 0)}
            onPointerLeave={() => onVirtualMove(0, 0)}
            aria-label="Move right"
            className="w-9 h-9 rounded-full flex items-center justify-center shadow"
            style={{
              backgroundColor: `${theme.cardBgColor}D9`,
              border: `1px solid ${theme.paperBorderColor}`,
              color: theme.inkColor,
            }}
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </>
  );
};
