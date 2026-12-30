import React, { useEffect, useRef, useState } from 'react';
import { ThemeConfig, ThemePresetId } from '../types/museum';
import { THEME_LIST } from '../data/themes';
import { Check, Palette } from 'lucide-react';

interface Props {
  activeTheme: ThemeConfig;
  onSelectTheme: (presetId: ThemePresetId) => void;
  variant?: 'themed' | 'studio';
  align?: 'left' | 'right';
}

export const ThemeSwitcher: React.FC<Props> = ({
  activeTheme,
  onSelectTheme,
  variant = 'themed',
  align = 'right',
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, [open]);

  const isStudio = variant === 'studio';

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Change museum theme"
        title="Change Theme"
        className={`inline-flex items-center gap-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all shadow-sm whitespace-nowrap ${
          isStudio
            ? 'px-2.5 py-1.5 bg-stone-50 border border-stone-200 text-stone-800 hover:bg-stone-100'
            : 'px-2.5 sm:px-3 py-1.5 sm:py-2 hover:brightness-95'
        }`}
        style={
          isStudio
            ? undefined
            : {
                backgroundColor: `${activeTheme.cardBgColor}F0`,
                color: activeTheme.inkColor,
                border: `1px solid ${activeTheme.paperBorderColor}`,
              }
        }
      >
        <Palette className="w-3.5 h-3.5 shrink-0 opacity-80" />
        <span className="hidden sm:inline">Theme</span>
        <span className="flex items-center gap-0.5 ml-0.5" aria-hidden="true">
          <span
            className="w-2.5 h-2.5 rounded-full border border-black/15"
            style={{ backgroundColor: activeTheme.wallColor }}
          />
          <span
            className="w-2.5 h-2.5 rounded-full border border-black/15 -ml-1"
            style={{ backgroundColor: activeTheme.floorAccentColor }}
          />
        </span>
      </button>

      {open && (
        <div
          className={`absolute ${align === 'left' ? 'left-0' : 'right-0'} mt-2 w-60 rounded-xl p-1.5 shadow-xl z-50 animate-fade-in-up`}
          style={{
            backgroundColor: isStudio ? '#FFFFFF' : `${activeTheme.cardBgColor}FA`,
            border: isStudio ? '1px solid #E5E7EB' : `1px solid ${activeTheme.paperBorderColor}`,
            color: isStudio ? '#1C1917' : activeTheme.inkColor,
          }}
        >
          <div
            className="px-2.5 py-1.5 text-[10px] font-medium uppercase tracking-[0.16em]"
            style={{ color: isStudio ? '#78716C' : activeTheme.mutedTextColor }}
          >
            Museum Theme
          </div>
          <div className="space-y-0.5">
            {THEME_LIST.map((preset) => {
              const active = activeTheme.presetId === preset.presetId;
              return (
                <button
                  key={preset.presetId}
                  type="button"
                  onClick={() => {
                    onSelectTheme(preset.presetId);
                    setOpen(false);
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-lg flex items-center gap-2.5 cursor-pointer transition-colors hover:bg-black/5"
                  style={{
                    backgroundColor: active
                      ? isStudio
                        ? 'rgba(28,25,23,0.06)'
                        : `${activeTheme.accentColor}1E`
                      : 'transparent',
                  }}
                >
                  <div className="flex items-center shrink-0">
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/15"
                      style={{ backgroundColor: preset.wallColor }}
                    />
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/15 -ml-1.5"
                      style={{ backgroundColor: preset.floorAccentColor }}
                    />
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/15 -ml-1.5"
                      style={{ backgroundColor: preset.trimColor }}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium leading-tight truncate">{preset.name}</div>
                  </div>
                  {active && <Check className="w-3.5 h-3.5 shrink-0 opacity-80" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
