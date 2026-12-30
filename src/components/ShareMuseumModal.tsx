import React, { useMemo, useState } from 'react';
import { MuseumData } from '../types/museum';
import { buildMuseumShareUrl, countLocalOnlyMedia } from '../lib/shareLink';
import { Check, Copy, Lock, Mail, MessageCircle, Share2, X } from 'lucide-react';

interface Props {
  museum: MuseumData;
  onClose: () => void;
  onOpenPrivacyTab?: () => void;
}

export const ShareMuseumModal: React.FC<Props> = ({ museum, onClose, onOpenPrivacyTab }) => {
  const [copied, setCopied] = useState(false);

  const shareUrl = useMemo(() => buildMuseumShareUrl(museum), [museum]);
  const localBlobCount = useMemo(() => countLocalOnlyMedia(museum), [museum]);

  const shareMessage = `I made a little virtual memory museum for you: "${museum.name || 'My Memory Museum'}". Open your invitation here: ${shareUrl}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
    } catch {
      const input = document.getElementById('memora-share-input') as HTMLInputElement | null;
      if (input) {
        input.select();
        document.execCommand?.('copy');
      }
      setCopied(true);
    }
    window.setTimeout(() => setCopied(false), 2400);
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: museum.name || 'A Memory Museum for You',
          text: `Open your private invitation to "${museum.name || 'My Memory Museum'}".`,
          url: shareUrl,
        });
      } catch {
        // User dismissed share sheet
      }
    } else {
      handleCopy();
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;
  const mailUrl = `mailto:?subject=${encodeURIComponent(
    `An invitation to ${museum.name || 'our memory museum'}`
  )}&body=${encodeURIComponent(shareMessage)}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl p-6 shadow-2xl space-y-4 animate-fade-in-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-medium text-stone-900 leading-tight">
              Share Your Museum
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              Send this private invitation link to your loved one — it opens directly on their invitation card.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-900 hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Copyable Link Field */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <input
              id="memora-share-input"
              type="text"
              readOnly
              value={shareUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="flex-1 min-w-0 px-3 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-lg text-stone-700 truncate"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="px-4 py-2.5 rounded-lg bg-stone-900 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-stone-800 whitespace-nowrap shrink-0 transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied!' : 'Copy Link'}</span>
            </button>
          </div>
        </div>

        {/* Quick Send Buttons */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="py-2.5 px-3 rounded-xl border border-stone-200 text-stone-700 text-xs font-medium flex flex-col items-center gap-1 hover:bg-stone-50 transition-colors"
          >
            <MessageCircle className="w-4 h-4 text-emerald-700" />
            <span>WhatsApp</span>
          </a>
          <a
            href={mailUrl}
            className="py-2.5 px-3 rounded-xl border border-stone-200 text-stone-700 text-xs font-medium flex flex-col items-center gap-1 hover:bg-stone-50 transition-colors"
          >
            <Mail className="w-4 h-4 text-amber-700" />
            <span>Email</span>
          </a>
          <button
            type="button"
            onClick={handleNativeShare}
            className="py-2.5 px-3 rounded-xl border border-stone-200 text-stone-700 text-xs font-medium flex flex-col items-center gap-1 hover:bg-stone-50 cursor-pointer transition-colors"
          >
            <Share2 className="w-4 h-4 text-stone-700" />
            <span>More…</span>
          </button>
        </div>

        {/* Privacy / Passphrase badge */}
        <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-2 text-xs text-stone-500">
          <div className="inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" />
            <span>
              {museum.privacy.visibility === 'password'
                ? 'Passphrase protected'
                : 'Anyone with the link can visit'}
            </span>
          </div>
          {onOpenPrivacyTab && (
            <button
              type="button"
              onClick={() => {
                onOpenPrivacyTab();
                onClose();
              }}
              className="underline text-stone-700 hover:text-stone-900 cursor-pointer whitespace-nowrap"
            >
              Privacy settings
            </button>
          )}
        </div>

        {/* Friendly notice about local uploads vs portable details */}
        <p className="text-[11px] leading-relaxed text-stone-500 bg-stone-50 border border-stone-200/80 rounded-lg px-3 py-2">
          Your museum title, letter, theme, room plaques, YouTube song, and exhibit notes are packed right inside this link.
          {localBlobCount > 0 && (
            <>
              {' '}
              Note: {localBlobCount} uploaded device {localBlobCount === 1 ? 'file is' : 'files are'} saved only in this browser.
            </>
          )}
        </p>
      </div>
    </div>
  );
};
