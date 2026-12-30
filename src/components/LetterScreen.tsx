import React, { useEffect, useState } from 'react';
import { MuseumData, ThemePresetId } from '../types/museum';
import { loadMediaUrl } from '../lib/storage';
import { ThemeSwitcher } from './ThemeSwitcher';
import { ArrowLeft, ArrowRight } from 'lucide-react';

interface Props {
  museum: MuseumData;
  onEnterMuseum: () => void;
  onBackToInvitation: () => void;
  onChangeTheme?: (presetId: ThemePresetId) => void;
}

export const LetterScreen: React.FC<Props> = ({
  museum,
  onEnterMuseum,
  onBackToInvitation,
  onChangeTheme,
}) => {
  const { theme, invitation } = museum;
  const [closing, setClosing] = useState(false);
  const [coverUrl, setCoverUrl] = useState('');

  useEffect(() => {
    const src =
      invitation.coverPhotoSrc ||
      museum.exhibits.find((e) => e.isFeatured)?.media[0]?.src ||
      'artwork:bouquet-table';
    loadMediaUrl(src, 4 / 5).then((url) => setCoverUrl(url));
  }, [invitation.coverPhotoSrc, museum.exhibits]);

  const handleEnter = () => {
    if (closing) return;
    setClosing(true);
    window.setTimeout(() => {
      onEnterMuseum();
    }, 550);
  };

  const bgStyle: React.CSSProperties = {
    background: `linear-gradient(160deg, ${theme.invitationBgTop} 0%, ${theme.invitationBgBottom} 100%)`,
  };

  return (
    <div
      className="relative w-full h-[100dvh] flex flex-col items-center justify-center overflow-hidden px-3 pt-14 pb-4 sm:px-6 sm:pt-16 sm:pb-6 select-none"
      style={bgStyle}
    >
      {/* Top Bar: Back + Visible Theme Switcher */}
      <div className="fixed top-3 inset-x-3 sm:top-4 sm:inset-x-5 z-30 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToInvitation}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-lg text-xs font-medium cursor-pointer transition-opacity hover:opacity-85 shadow-sm"
          style={{
            backgroundColor: `${theme.cardBgColor}F0`,
            color: theme.inkColor,
            border: `1px solid ${theme.paperBorderColor}`,
          }}
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back</span>
        </button>

        {onChangeTheme && (
          <ThemeSwitcher activeTheme={theme} onSelectTheme={onChangeTheme} />
        )}
      </div>

      {/* Open Two-Page Stationery Spread — fits neatly within laptop, tablet, and phone screens */}
      <div
        className="w-full max-w-[740px] flex flex-col min-h-0 max-h-full transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] animate-fade-in-up"
        style={{
          transform: closing ? 'scale(1.08) translateY(-8px)' : 'scale(1)',
          opacity: closing ? 0 : 1,
        }}
      >
        <div
          className="relative grid grid-cols-1 md:grid-cols-2 rounded-2xl overflow-hidden shadow-[0_28px_64px_-18px_rgba(24,14,12,0.34)] paper-grain min-h-0 max-h-[calc(100dvh-9.2rem)] md:max-h-[450px]"
          style={{
            backgroundColor: theme.paperColor,
            border: `1.5px solid ${theme.paperBorderColor}`,
          }}
        >
          {/* Visible realistic center fold shadow on tablet/desktop */}
          <div
            className="hidden md:block absolute inset-y-0 left-1/2 -translate-x-1/2 w-8 pointer-events-none z-10"
            style={{
              background:
                'linear-gradient(90deg, rgba(45,25,20,0) 0%, rgba(45,25,20,0.08) 48%, rgba(45,25,20,0.13) 50%, rgba(45,25,20,0.05) 54%, rgba(45,25,20,0) 100%)',
            }}
          />

          {/* Left Page — Dedication, Stamp, Keepsake Photo (compact horizontal row on phone!) */}
          <div
            className="relative p-4 sm:p-5 md:p-7 flex flex-row md:flex-col items-center md:items-stretch justify-between gap-3 md:gap-4 md:border-b-0 shrink-0"
            style={{ borderBottom: `1px solid ${theme.paperBorderColor}66` }}
          >
            {/* Dedication Header */}
            <div className="min-w-0 flex-1 md:flex-none flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p
                  className="text-[10px] font-medium tracking-[0.18em] uppercase truncate"
                  style={{ color: theme.mutedTextColor }}
                >
                  {invitation.dateLabel || 'Private Edition'}
                </p>
                <h2
                  className="mt-0.5 text-lg sm:text-xl md:text-2xl font-display font-medium leading-tight"
                  style={{ color: theme.inkColor }}
                >
                  {invitation.leftPageHeading || 'A private viewing'}
                </h2>
                {invitation.leftPageNote && (
                  <p
                    className="mt-1.5 text-[11px] leading-snug font-display italic md:hidden line-clamp-2"
                    style={{ color: theme.mutedTextColor }}
                  >
                    {invitation.leftPageNote}
                  </p>
                )}
              </div>

              {/* Postage Stamp Motif (hidden on ultra-tiny phones to preserve space) */}
              <div
                className="hidden sm:flex w-11 h-13 shrink-0 rounded-sm p-1 flex-col items-center justify-center text-center shadow-sm"
                style={{
                  border: `1.5px dashed ${theme.accentColor}`,
                  backgroundColor: `${theme.accentColor}14`,
                  color: theme.accentColor,
                }}
              >
                <span className="font-script text-sm leading-none font-bold">
                  {invitation.senderInitials || 'M.'}
                </span>
                <span className="mt-0.5 text-[7px] tracking-[0.14em] uppercase opacity-80">
                  ADMIT 1
                </span>
              </div>
            </div>

            {/* Tilted keepsake photograph taped gently onto the stationery */}
            <div className="shrink-0 md:my-2 flex justify-center">
              <div className="relative bg-white p-1.5 pb-4 md:p-2 md:pb-5 shadow-md rounded-[2px] -rotate-2 w-[82px] sm:w-[98px] md:w-full md:max-w-[168px]">
                <div
                  className="hidden md:block absolute -top-2 left-1/2 -translate-x-1/2 w-11 h-4 opacity-75 rotate-2"
                  style={{ backgroundColor: `${theme.accentColor}66` }}
                />
                {coverUrl ? (
                  <img
                    src={coverUrl}
                    alt={invitation.title}
                    referrerPolicy="no-referrer"
                    className="w-full aspect-[4/3] object-cover rounded-[1px]"
                  />
                ) : (
                  <div
                    className="w-full aspect-[4/3]"
                    style={{ backgroundColor: theme.wallSecondaryColor }}
                  />
                )}
                {invitation.recipientName && (
                  <p
                    className="mt-1 md:mt-1.5 text-center text-[11px] md:text-xs font-script truncate"
                    style={{ color: '#5A4248' }}
                  >
                    {invitation.recipientName}
                  </p>
                )}
              </div>
            </div>

            {invitation.leftPageNote && (
              <p
                className="hidden md:block text-xs leading-relaxed font-display italic text-center max-w-[240px] mx-auto"
                style={{ color: theme.mutedTextColor }}
              >
                {invitation.leftPageNote}
              </p>
            )}
          </div>

          {/* Right Page — Creator's Handwritten Personal Letter (graceful internal scroll if long) */}
          <div className="p-4 sm:p-5 md:p-7 flex flex-col justify-between min-h-0 overflow-y-auto studio-scroll">
            <div>
              <p
                className="font-script text-xl sm:text-2xl font-semibold leading-tight"
                style={{ color: theme.accentColor }}
              >
                {invitation.letterSalutation || 'Dear you,'}
              </p>

              <div
                className="mt-2.5 sm:mt-3 font-script text-[1.12rem] sm:text-[1.24rem] md:text-[1.28rem] leading-[1.36] whitespace-pre-line"
                style={{ color: theme.inkColor }}
              >
                {invitation.letterBody}
              </div>
            </div>

            {invitation.letterClosing && (
              <div className="mt-4 pt-2 flex items-end justify-between gap-3">
                <div
                  className="font-script text-lg sm:text-xl leading-tight whitespace-pre-line"
                  style={{ color: theme.inkColor }}
                >
                  {invitation.letterClosing}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Enter Museum Action Below the Open Letter — always visible inside the viewport */}
        <div className="mt-3.5 sm:mt-5 flex flex-col items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleEnter}
            className="inline-flex items-center gap-2 px-6 sm:px-7 py-2.5 sm:py-3 rounded-lg text-[11px] sm:text-xs font-medium tracking-[0.14em] uppercase transition-all duration-200 cursor-pointer shadow-md hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0 whitespace-nowrap"
            style={{ backgroundColor: theme.accentColor, color: theme.accentTextColor }}
          >
            <span>{invitation.enterButtonLabel || 'ENTER THE MUSEUM'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <span className="text-[10px] sm:text-[11px]" style={{ color: 'rgba(255,248,236,0.78)' }}>
            Soundtrack begins softly upon entering
          </span>
        </div>
      </div>
    </div>
  );
};
