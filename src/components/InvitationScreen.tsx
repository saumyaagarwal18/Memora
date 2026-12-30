import React, { useMemo, useState } from 'react';
import { MuseumData, ThemePresetId } from '../types/museum';
import { isDarkTheme } from '../data/themes';
import { MuseumFacadeIllustration } from './MuseumFacadeIllustration';
import { ThemeSwitcher } from './ThemeSwitcher';
import { Lock, Sparkles } from 'lucide-react';

interface Props {
  museum: MuseumData;
  isVisitorLink: boolean;
  onOpenInvitation: () => void;
  onOpenCreator: () => void;
  onCreateOwnMuseum?: () => void;
  onChangeTheme?: (presetId: ThemePresetId) => void;
  passwordRequired?: boolean;
  onUnlockPassword?: (pw: string) => boolean;
}

export const InvitationScreen: React.FC<Props> = ({
  museum,
  isVisitorLink,
  onOpenInvitation,
  onOpenCreator,
  onCreateOwnMuseum,
  onChangeTheme,
  passwordRequired = false,
  onUnlockPassword,
}) => {
  const { theme, invitation } = museum;
  const dark = isDarkTheme(theme);
  const [flipping, setFlipping] = useState(false);
  const [pwInput, setPwInput] = useState('');
  const [pwError, setPwError] = useState('');

  // Ambient twinkling firefly sparkles drifting softly across the backdrop
  const particles = useMemo(() => {
    return Array.from({ length: 28 }, (_, i) => ({
      left: `${((i * 37) % 94) + 3}%`,
      top: `${((i * 53) % 88) + 6}%`,
      size: i % 4 === 0 ? 5.5 : i % 3 === 0 ? 4 : 2.5,
      delay: `${(i * 0.37) % 6}s`,
      duration: `${4.8 + (i % 5) * 1.4}s`,
      kind: i % 5 === 0 ? 'star' : 'dot',
    }));
  }, []);

  const handleOpen = () => {
    if (passwordRequired || flipping) return;
    setFlipping(true);
    window.setTimeout(() => {
      onOpenInvitation();
    }, 520);
  };

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUnlockPassword) return;
    const ok = onUnlockPassword(pwInput);
    if (!ok) {
      setPwError('That passphrase does not match this museum.');
    } else {
      setPwError('');
    }
  };

  const bgStyle: React.CSSProperties =
    theme.invitationBackdrop === 'minimal'
      ? { background: theme.invitationBgTop }
      : {
          background: `radial-gradient(ellipse at 20% 18%, ${theme.facadeWindowGlow}3D 0%, transparent 46%), radial-gradient(ellipse at 82% 80%, ${theme.accentColor}2E 0%, transparent 48%), radial-gradient(ellipse at 50% 50%, ${theme.facadeWindowGlow}18 0%, transparent 62%), linear-gradient(155deg, ${theme.invitationBgTop} 0%, ${theme.invitationBgBottom} 100%)`,
        };

  const doodleInk = 'rgba(255, 246, 224, 0.62)';
  const warmGlow = theme.facadeWindowGlow || '#FFE0A3';

  return (
    <div
      className="relative w-full h-[100dvh] flex flex-col items-center justify-center overflow-hidden select-none px-3.5 pt-14 pb-16 sm:px-6 sm:pt-14 sm:pb-16"
      style={bgStyle}
    >
      {/* Soft delicate fairy-light garlands draped across the top corners */}
      <svg
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 w-full h-24 sm:h-28 opacity-85"
        viewBox="0 0 1200 120"
        preserveAspectRatio="none"
        fill="none"
      >
        <path
          d="M-20 12 Q 210 92 430 14"
          stroke="rgba(255,244,218,0.4)"
          strokeWidth="1.4"
        />
        <path
          d="M770 10 Q 990 96 1220 12"
          stroke="rgba(255,244,218,0.4)"
          strokeWidth="1.4"
        />
        {[
          [56, 36], [122, 50], [192, 53], [262, 50], [330, 38],
          [860, 38], [928, 51], [998, 54], [1068, 49], [1136, 36],
        ].map(([bx, by], i) => (
          <g key={i}>
            <circle
              cx={bx}
              cy={by + 4}
              r="11"
              fill={warmGlow}
              opacity={0.18}
              style={{
                animation: `twinkleStar ${2.8 + (i % 4) * 0.7}s ease-in-out ${i * 0.3}s infinite`,
              }}
            />
            <circle cx={bx} cy={by + 4} r="3.6" fill="#FFF7DF" />
          </g>
        ))}
      </svg>

      {/* Soft dreamy storybook cloud puffs along the bottom horizon */}
      <div aria-hidden="true" className="pointer-events-none fixed bottom-0 inset-x-0 overflow-hidden opacity-25">
        <svg viewBox="0 0 1440 160" className="w-full h-20 sm:h-28 block" preserveAspectRatio="none">
          <path
            d="M0 160 L0 112 Q80 62 170 96 Q240 42 350 78 Q460 32 580 86 Q680 54 780 94 Q900 36 1020 80 Q1140 48 1250 92 Q1340 58 1440 96 L1440 160 Z"
            fill="#FFF7EA"
          />
        </svg>
      </div>

      {/* Subtle warm dot-paper texture */}
      <div
        className="absolute inset-0 pointer-events-none opacity-15"
        style={{
          backgroundImage: 'radial-gradient(rgba(255,248,232,0.85) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />

      {/* Ambient twinkling firefly dots & tiny four-point stars */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {particles.map((p, i) =>
          p.kind === 'star' ? (
            <svg
              key={i}
              viewBox="0 0 24 24"
              className="absolute"
              style={{
                left: p.left,
                top: p.top,
                width: p.size * 3.1,
                height: p.size * 3.1,
                animation: `twinkleStar ${p.duration} ease-in-out ${p.delay} infinite`,
              }}
            >
              <path
                d="M12 1 L14.6 9.4 L23 12 L14.6 14.6 L12 23 L9.4 14.6 L1 12 L9.4 9.4 Z"
                fill={warmGlow}
                fillOpacity="0.82"
              />
            </svg>
          ) : (
            <span
              key={i}
              className="absolute rounded-full"
              style={{
                left: p.left,
                top: p.top,
                width: p.size,
                height: p.size,
                background: i % 2 === 0 ? warmGlow : '#FFF9ED',
                opacity: 0.5,
                animation: `driftParticle ${p.duration} ease-in-out ${p.delay} infinite`,
              }}
            />
          )
        )}
      </div>

      {/* Whimsical hand-drawn storybook doodles framing the invitation */}
      <div className="hidden md:block pointer-events-none absolute inset-0 overflow-hidden">
        {/* Top-left looped flight path & paper plane */}
        <svg
          className="absolute top-[16%] left-[4%] lg:left-[8%] w-40 lg:w-48 opacity-80 animate-float-slow"
          viewBox="0 0 190 120"
          fill="none"
        >
          <path
            d="M8 96 C44 102, 72 72, 60 50 C50 32, 28 40, 36 58 C44 76, 102 82, 148 30"
            stroke={doodleInk}
            strokeWidth="1.6"
            strokeDasharray="4 5"
            strokeLinecap="round"
          />
          <path d="M148 30 L178 14 L162 46 L156 34 Z" fill={warmGlow} fillOpacity="0.9" />
          <path d="M148 30 L178 14 L156 34 Z" fill="#FFF8EC" fillOpacity="0.55" />
        </svg>

        {/* Mid-left tiny delicate crescent moon & fluttering butterfly */}
        <svg
          className="absolute top-[47%] left-[3%] lg:left-[7%] w-24 opacity-75 animate-float-slow"
          style={{ animationDelay: '0.8s' }}
          viewBox="0 0 100 90"
          fill="none"
        >
          <path
            d="M38 14 C22 18, 14 34, 20 50 C26 66, 44 74, 58 64 C44 64, 34 54, 34 39 C34 28, 36 20, 38 14 Z"
            fill={warmGlow}
            fillOpacity="0.65"
          />
          <g transform="translate(58, 22) rotate(14)">
            <path d="M14 14 C4 2, -2 12, 8 20 C2 26, 10 34, 15 24" stroke={doodleInk} strokeWidth="1.4" fill={warmGlow} fillOpacity="0.32" />
            <path d="M16 14 C26 2, 32 12, 22 20 C28 26, 20 34, 15 24" stroke={doodleInk} strokeWidth="1.4" fill="#FFF8EA" fillOpacity="0.3" />
          </g>
        </svg>

        {/* Bottom-left botanical laurel & golden berries */}
        <svg
          className="absolute bottom-[12%] left-[5%] lg:left-[9%] w-28 lg:w-32 opacity-75"
          viewBox="0 0 120 130"
          fill="none"
        >
          <path d="M60 118 C54 84, 48 56, 54 18" stroke={doodleInk} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M54 90 C30 84, 22 70, 28 62 C38 66, 50 78, 54 90 Z" fill={doodleInk} fillOpacity="0.48" />
          <path d="M54 74 C78 66, 86 52, 80 46 C68 50, 58 62, 54 74 Z" fill={doodleInk} fillOpacity="0.4" />
          <path d="M52 54 C32 46, 28 32, 34 26 C44 32, 50 42, 52 54 Z" fill={doodleInk} fillOpacity="0.48" />
          <path d="M53 40 C72 34, 78 24, 72 18 C62 22, 56 32, 53 40 Z" fill={doodleInk} fillOpacity="0.4" />
          <circle cx="54" cy="14" r="4.2" fill={warmGlow} />
          <circle cx="44" cy="20" r="2.6" fill="#FFF8EC" />
          <circle cx="64" cy="20" r="2.6" fill={warmGlow} fillOpacity="0.85" />
        </svg>

        {/* Top-right floating musical notes & twinkling stars */}
        <svg
          className="absolute top-[18%] right-[5%] lg:right-[9%] w-32 lg:w-36 opacity-80 animate-float-slow"
          style={{ animationDelay: '1.2s' }}
          viewBox="0 0 130 115"
          fill="none"
        >
          <path
            d="M30 22 L33 34 L45 37 L33 40 L30 52 L27 40 L15 37 L27 34 Z"
            fill={warmGlow}
            fillOpacity="0.9"
          />
          <path
            d="M96 14 L98 22 L106 24 L98 26 L96 34 L94 26 L86 24 L94 22 Z"
            fill={doodleInk}
          />
          <path
            d="M72 86 L72 52 L102 45 L102 78"
            stroke={doodleInk}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <ellipse cx="66" cy="87" rx="6.5" ry="4.8" fill={warmGlow} fillOpacity="0.88" />
          <ellipse cx="96" cy="79" rx="6.5" ry="4.8" fill={warmGlow} fillOpacity="0.88" />
        </svg>

        {/* Mid-right antique little gallery key */}
        <svg
          className="absolute top-[49%] right-[4%] lg:right-[8%] w-24 opacity-70 animate-float-slow"
          style={{ animationDelay: '1.8s' }}
          viewBox="0 0 110 80"
          fill="none"
        >
          <g transform="rotate(-22 55 40)">
            <circle cx="30" cy="40" r="14" stroke={warmGlow} strokeWidth="2.2" fill={warmGlow} fillOpacity="0.16" />
            <circle cx="30" cy="40" r="6" stroke={doodleInk} strokeWidth="1.5" />
            <line x1="44" y1="40" x2="88" y2="40" stroke={warmGlow} strokeWidth="2.4" strokeLinecap="round" />
            <path d="M74 40 L74 52 M82 40 L82 49 M88 40 L88 53" stroke={warmGlow} strokeWidth="2.2" strokeLinecap="round" />
          </g>
        </svg>

        {/* Bottom-right tiny hand-drawn heart + looping ribbon */}
        <svg
          className="absolute bottom-[13%] right-[5%] lg:right-[10%] w-32 opacity-75"
          viewBox="0 0 130 105"
          fill="none"
        >
          <path
            d="M66 64 C46 48, 36 33, 46 22 C52 15, 61 18, 66 27 C71 18, 80 15, 86 22 C96 33, 86 48, 66 64 Z"
            stroke={warmGlow}
            strokeWidth="1.9"
            fill={warmGlow}
            fillOpacity="0.28"
          />
          <path
            d="M16 78 C38 96, 88 94, 114 68"
            stroke={doodleInk}
            strokeWidth="1.5"
            strokeDasharray="3 5"
            strokeLinecap="round"
          />
          <circle cx="102" cy="24" r="3" fill={doodleInk} />
          <circle cx="24" cy="36" r="2.4" fill={warmGlow} />
        </svg>
      </div>

      {/* Top-Left Whimsical Ticket Badge */}
      <div
        className="fixed top-3 left-3 sm:top-4 sm:left-5 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] sm:text-[11px] font-medium tracking-[0.14em] uppercase"
        style={{
          backgroundColor: 'rgba(255,250,240,0.16)',
          border: '1px solid rgba(255,246,226,0.32)',
          color: '#FFF8EA',
        }}
      >
        <Sparkles className="w-3 h-3" style={{ color: warmGlow }} />
        <span>Admit One · With Love</span>
      </div>

      {/* Visible Theme Switcher in top-right */}
      {onChangeTheme && (
        <div className="fixed top-3 right-3 sm:top-4 sm:right-5 z-30">
          <ThemeSwitcher activeTheme={theme} onSelectTheme={onChangeTheme} />
        </div>
      )}

      {/* Floating Whimsical Keepsake Postcard Stack */}
      <div className="perspective-1600 w-full max-w-[580px] z-10">
        <div
          className="preserve-3d transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] animate-float-slow"
          style={{
            transform: flipping
              ? 'rotateY(-86deg) scale(1.04) translateY(-10px)'
              : 'rotateY(0deg) scale(1)',
            opacity: flipping ? 0.35 : 1,
          }}
        >
          <div className="relative group">
            {/* Tilted peeking postcard layer behind left side */}
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-2xl transition-transform duration-300 -rotate-[3.2deg] group-hover:-rotate-[4.2deg] translate-y-1.5 -translate-x-1 shadow-xl opacity-85"
              style={{
                backgroundColor: theme.paperColor,
                border: `1px solid ${theme.cardBorderColor}B3`,
              }}
            />

            {/* Tiny peeking vintage stamp corner behind top-left */}
            <div
              aria-hidden="true"
              className="hidden sm:flex absolute -top-5 -left-4 w-16 h-16 rounded-sm -rotate-12 items-center justify-center shadow-md pointer-events-none opacity-90"
              style={{
                backgroundColor: theme.cardBgColor,
                border: `1.5px dashed ${theme.accentColor}99`,
              }}
            >
              <span className="font-script text-sm font-semibold text-center leading-tight" style={{ color: theme.accentColor }}>
                Special
                <br />
                Pass
              </span>
            </div>

            {/* Main Keepsake Invitation Card */}
            <div
              className="relative rounded-2xl p-3.5 sm:p-5 shadow-[0_30px_64px_-14px_rgba(24,14,12,0.42)] paper-grain transition-transform duration-300 rotate-[0.7deg] group-hover:rotate-0"
              style={{
                backgroundColor: theme.cardBgColor,
                border: `1.5px solid ${theme.cardBorderColor}`,
              }}
            >
              {/* Cute translucent washi-tape strips pinning top corners */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-2.5 left-10 sm:left-16 w-14 sm:w-16 h-4 sm:h-5 rounded-[2px] -rotate-6 opacity-80 shadow-sm"
                style={{
                  backgroundColor: `${theme.accentColor}52`,
                  border: `1px dashed ${theme.accentColor}66`,
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-2.5 right-10 sm:right-14 w-12 sm:w-14 h-4 sm:h-5 rounded-[2px] rotate-6 opacity-70 shadow-sm"
                style={{
                  backgroundColor: `${theme.trimColor}60`,
                  border: `1px dashed ${theme.trimColor}77`,
                }}
              />

              {/* Round postage cancellation mark */}
              <div
                aria-hidden="true"
                className="hidden sm:flex pointer-events-none absolute top-4 left-4 w-12 h-12 rounded-full items-center justify-center -rotate-12 opacity-45"
                style={{
                  border: `1.5px solid ${theme.inkColor}`,
                  color: theme.inkColor,
                }}
              >
                <span className="text-[7px] font-semibold tracking-[0.12em] uppercase text-center leading-tight">
                  AIR
                  <br />
                  MAIL
                  <br />
                  ♥
                </span>
              </div>

              {/* Embossed interactive Wax Seal Stamp */}
              <button
                type="button"
                onClick={handleOpen}
                aria-label="Break seal to open invitation"
                title="Open invitation"
                className="absolute -bottom-3 -right-2 sm:-top-3.5 sm:-right-3.5 sm:bottom-auto z-20 w-12 h-12 sm:w-13 sm:h-13 rounded-full flex items-center justify-center shadow-lg cursor-pointer transition-transform duration-200 hover:scale-110 hover:rotate-6 active:scale-95"
                style={{
                  backgroundColor: theme.accentColor,
                  color: theme.accentTextColor,
                  border: '2.5px solid rgba(255,248,236,0.75)',
                }}
              >
                <span className="font-script text-sm sm:text-base font-bold leading-none">
                  {invitation.senderInitials ? invitation.senderInitials.slice(0, 3) : '♥'}
                </span>
              </button>

              {/* Dashed vintage museum ticket inner border */}
              <div
                className="rounded-xl p-3 sm:p-4 md:p-5 flex flex-col items-center text-center"
                style={{
                  border: `1.5px dashed ${theme.cardBorderColor}B8`,
                }}
              >
                {/* Illustrated Museum Building Facade */}
                <div className="w-full max-w-[350px] sm:max-w-[395px] mx-auto transition-transform duration-300 group-hover:scale-[1.02]">
                  <MuseumFacadeIllustration
                    theme={theme}
                    friezeText={invitation.friezeText || museum.name}
                    onDoorClick={passwordRequired ? undefined : handleOpen}
                  />
                </div>

                <p
                  className="mt-2.5 text-[10px] sm:text-[11px] font-medium tracking-[0.22em] uppercase"
                  style={{ color: theme.mutedTextColor }}
                >
                  {invitation.eyebrow || "YOU'RE INVITED TO"}
                </p>

                <h1
                  className="mt-0.5 font-script text-[1.75rem] sm:text-[2.1rem] md:text-[2.25rem] leading-[1.08] font-semibold"
                  style={{ color: theme.inkColor, textWrap: 'balance' }}
                >
                  {invitation.title}
                </h1>

                {invitation.subtitle && (
                  <p
                    className="mt-1 text-xs sm:text-[0.86rem] max-w-md font-display italic leading-snug"
                    style={{ color: theme.mutedTextColor }}
                  >
                    {invitation.subtitle}
                  </p>
                )}

                {invitation.recipientName && (
                  <div
                    className="mt-1.5 text-[11px] font-display italic"
                    style={{ color: theme.mutedTextColor }}
                  >
                    Especially for {invitation.recipientName}
                    {invitation.dateLabel && !/spring collection/i.test(invitation.dateLabel)
                      ? ` · ${invitation.dateLabel}`
                      : ''}
                  </div>
                )}

                {/* Password Gate OR Whimsical CTA Button */}
                {passwordRequired ? (
                  <form onSubmit={handleUnlock} className="mt-3.5 w-full max-w-xs flex flex-col gap-2">
                    <div className="flex items-center justify-center gap-1.5 text-xs" style={{ color: theme.mutedTextColor }}>
                      <Lock className="w-3.5 h-3.5" />
                      <span>This private museum requires a passphrase</span>
                    </div>
                    <input
                      type="password"
                      value={pwInput}
                      onChange={(e) => setPwInput(e.target.value)}
                      placeholder="Enter passphrase…"
                      className="w-full px-3.5 py-2 rounded-lg text-sm border text-center focus:outline-none focus:ring-2"
                      style={{
                        backgroundColor: dark ? 'rgba(255,255,255,0.08)' : '#FFFFFF',
                        borderColor: theme.cardBorderColor,
                        color: theme.inkColor,
                      }}
                    />
                    {pwError && <p className="text-xs text-rose-600">{pwError}</p>}
                    <button
                      type="submit"
                      className="w-full py-2 px-5 rounded-full text-xs font-medium tracking-[0.14em] uppercase transition-all cursor-pointer hover:brightness-105"
                      style={{ backgroundColor: theme.accentColor, color: theme.accentTextColor }}
                    >
                      Unlock Invitation
                    </button>
                  </form>
                ) : (
                  <div className="mt-3.5 flex flex-col items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleOpen}
                      className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-[11px] sm:text-xs font-medium tracking-[0.14em] uppercase transition-all duration-200 cursor-pointer shadow-sm hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 whitespace-nowrap"
                      style={{ backgroundColor: theme.accentColor, color: theme.accentTextColor }}
                    >
                      <Sparkles className="w-3.5 h-3.5 opacity-90" />
                      <span>{invitation.ctaLabel || 'OPEN YOUR INVITATION'}</span>
                    </button>
                    <span
                      className="font-script text-[0.95rem] leading-none opacity-85"
                      style={{ color: theme.mutedTextColor }}
                    >
                      psst — knock on the little doors or break the seal ✨
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Creator entry action (hidden on shared visitor links) */}
      {!isVisitorLink && (
        <div className="fixed bottom-3 inset-x-3 sm:inset-x-auto sm:bottom-4 sm:right-5 z-20 flex items-center justify-center sm:justify-end">
          <button
            type="button"
            onClick={onCreateOwnMuseum || onOpenCreator}
            className="px-4 py-2 rounded-full text-[11px] sm:text-xs font-semibold transition-all cursor-pointer shadow-md hover:brightness-105 whitespace-nowrap"
            style={{
              backgroundColor: theme.accentColor,
              color: theme.accentTextColor,
            }}
          >
            Create Your Own Museum
          </button>
        </div>
      )}
    </div>
  );
};
