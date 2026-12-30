import React from 'react';
import { ThemeConfig } from '../types/museum';

interface Props {
  theme: ThemeConfig;
  friezeText: string;
  onDoorClick?: () => void;
  compact?: boolean;
}

export const MuseumFacadeIllustration: React.FC<Props> = ({ theme, friezeText, onDoorClick, compact = false }) => {
  const isStarry = theme.decorMotif === 'celestial';
  const isFloral = theme.decorMotif === 'floral' || theme.decorMotif === 'botanical';
  const wall = theme.facadeWallColor;
  const trim = theme.facadeTrimColor;
  const roof = theme.facadeRoofColor;
  const door = theme.facadeDoorColor;
  const glow = theme.facadeWindowGlow;
  const accent = theme.accentColor;

  return (
    <svg
      viewBox="0 0 680 340"
      className={`w-full h-auto select-none ${compact ? '' : 'drop-shadow-[0_14px_24px_rgba(40,22,28,0.12)]'}`}
      role="img"
      aria-label="Illustrated museum facade"
    >
      <defs>
        <linearGradient id="facade-sky-win" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={glow} stopOpacity="0.98" />
          <stop offset="100%" stopColor={theme.wallSecondaryColor} stopOpacity="0.9" />
        </linearGradient>
        <linearGradient id="facade-door-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={door} stopOpacity="0.92" />
          <stop offset="100%" stopColor={glow} stopOpacity="0.65" />
        </linearGradient>
      </defs>

      {/* Subtle grounded shadow */}
      <ellipse cx="340" cy="318" rx="300" ry="14" fill="rgba(45, 25, 32, 0.14)" />

      {/* Base plinth */}
      <rect x="44" y="294" width="592" height="22" rx="3" fill={trim} stroke={roof} strokeWidth="1.5" />
      <rect x="242" y="302" width="196" height="10" rx="2" fill={wall} opacity="0.55" />
      <rect x="228" y="310" width="224" height="9" rx="2" fill={trim} stroke={roof} strokeWidth="1" />

      {/* Main building body */}
      <rect x="64" y="102" width="552" height="194" fill={wall} stroke={roof} strokeWidth="1.5" />

      {/* Subtle architectural stone/brick marks */}
      <g fill={trim} opacity="0.45">
        <rect x="86" y="160" width="24" height="7" rx="1" />
        <rect x="122" y="232" width="28" height="7" rx="1" />
        <rect x="546" y="150" width="26" height="7" rx="1" />
        <rect x="520" y="220" width="32" height="7" rx="1" />
        <rect x="234" y="148" width="22" height="6" rx="1" />
        <rect x="424" y="168" width="24" height="6" rx="1" />
        <rect x="218" y="256" width="26" height="6" rx="1" />
        <rect x="436" y="250" width="26" height="6" rx="1" />
      </g>

      {/* Frieze band with museum title */}
      <rect x="54" y="76" width="572" height="36" fill={roof} />
      <rect x="60" y="80" width="560" height="28" fill={wall} opacity="0.88" />
      <line x1="54" y1="76" x2="626" y2="76" stroke={trim} strokeWidth="4" />
      <line x1="54" y1="112" x2="626" y2="112" stroke={trim} strokeWidth="4" />
      <text
        x="340"
        y="99"
        textAnchor="middle"
        fill={theme.inkColor}
        style={{ fontFamily: "'Caveat', cursive", fontSize: '21px', fontWeight: 600 }}
      >
        {friezeText.slice(0, 48)}
      </text>

      {/* Classical triangular pediment roof */}
      <polygon points="184,76 340,18 496,76" fill={roof} stroke={trim} strokeWidth="4" />
      <polygon points="212,72 340,29 468,72" fill={wall} opacity="0.52" />
      {/* Tiny pediment emblem */}
      {isStarry ? (
        <path
          d="M340 44 L344 54 L354 54 L346 60 L349 69 L340 63 L331 69 L334 60 L326 54 L336 54 Z"
          fill={glow}
        />
      ) : (
        <circle cx="340" cy="56" r="10" fill={trim} opacity="0.9" />
      )}

      {/* Side parapet cornices */}
      <rect x="44" y="64" width="144" height="12" rx="2" fill={trim} stroke={roof} strokeWidth="1" />
      <rect x="492" y="64" width="144" height="12" rx="2" fill={trim} stroke={roof} strokeWidth="1" />

      {/* Four classical fluted pilasters */}
      {[78, 224, 434, 580].map((px) => (
        <g key={px}>
          <rect x={px} y="112" width="22" height="182" fill={trim} stroke={roof} strokeWidth="1.2" />
          <line x1={px + 6} y1="122" x2={px + 6} y2="284" stroke={roof} strokeWidth="1" opacity="0.5" />
          <line x1={px + 11} y1="122" x2={px + 11} y2="284" stroke={roof} strokeWidth="1" opacity="0.5" />
          <line x1={px + 16} y1="122" x2={px + 16} y2="284" stroke={roof} strokeWidth="1" opacity="0.5" />
          {/* Capital */}
          <rect x={px - 4} y="112" width="30" height="10" rx="2" fill={trim} stroke={roof} strokeWidth="1.2" />
          {/* Base */}
          <rect x={px - 4} y="284" width="30" height="10" rx="2" fill={trim} stroke={roof} strokeWidth="1.2" />
        </g>
      ))}

      {/* Left paned tall window */}
      <g>
        <rect x="118" y="150" width="84" height="118" rx="4" fill={trim} stroke={roof} strokeWidth="2" />
        <rect x="125" y="157" width="70" height="104" rx="2" fill="url(#facade-sky-win)" />
        <line x1="160" y1="157" x2="160" y2="261" stroke={roof} strokeWidth="2.5" />
        <line x1="125" y1="191" x2="195" y2="191" stroke={roof} strokeWidth="2" />
        <line x1="125" y1="226" x2="195" y2="226" stroke={roof} strokeWidth="2" />
        <rect x="113" y="266" width="94" height="9" rx="2" fill={trim} stroke={roof} strokeWidth="1.2" />
      </g>

      {/* Right paned tall window */}
      <g>
        <rect x="478" y="150" width="84" height="118" rx="4" fill={trim} stroke={roof} strokeWidth="2" />
        <rect x="485" y="157" width="70" height="104" rx="2" fill="url(#facade-sky-win)" />
        <line x1="520" y1="157" x2="520" y2="261" stroke={roof} strokeWidth="2.5" />
        <line x1="485" y1="191" x2="555" y2="191" stroke={roof} strokeWidth="2" />
        <line x1="485" y1="226" x2="555" y2="226" stroke={roof} strokeWidth="2" />
        <rect x="473" y="266" width="94" height="9" rx="2" fill={trim} stroke={roof} strokeWidth="1.2" />
      </g>

      {/* Central arched entrance double doors */}
      <g
        onClick={onDoorClick}
        style={{ cursor: onDoorClick ? 'pointer' : 'default' }}
        className="transition-opacity duration-200 hover:opacity-90"
      >
        <path
          d="M276 294 L276 188 A64 64 0 0 1 404 188 L404 294 Z"
          fill={trim}
          stroke={roof}
          strokeWidth="2.5"
        />
        <path
          d="M286 294 L286 190 A54 54 0 0 1 394 190 L394 294 Z"
          fill="url(#facade-door-grad)"
        />
        {/* Door center mullion & transom */}
        <line x1="340" y1="136" x2="340" y2="294" stroke={trim} strokeWidth="4" />
        <line x1="286" y1="192" x2="394" y2="192" stroke={trim} strokeWidth="3.5" />
        <line x1="286" y1="236" x2="394" y2="236" stroke={trim} strokeWidth="2.5" opacity="0.8" />
        {/* Brass door handles */}
        <circle cx="330" cy="248" r="4" fill={accent} />
        <circle cx="350" cy="248" r="4" fill={accent} />
      </g>

      {/* Delicate decorative potted shrubs flanking the doors */}
      {isFloral && (
        <g>
          {[250, 430].map((cx) => (
            <g key={cx}>
              <path d={`M${cx - 12} 296 L${cx + 12} 296 L${cx + 8} 278 L${cx - 8} 278 Z`} fill={trim} stroke={roof} strokeWidth="1.2" />
              <circle cx={cx} cy="264" r="14" fill="#8FB28C" />
              <circle cx={cx - 8} cy="268" r="8" fill="#A4C29F" />
              <circle cx={cx + 7} cy="262" r="9" fill="#9ABA94" />
              <circle cx={cx - 4} cy="259" r="3" fill={accent} />
              <circle cx={cx + 6} cy="266" r="2.8" fill="#F8D8E2" />
            </g>
          ))}
        </g>
      )}
    </svg>
  );
};
