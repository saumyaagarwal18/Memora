import React, { useEffect, useState } from 'react';
import { GuestbookEntry, MuseumData } from '../types/museum';
import { loadGuestbook, loadMediaUrl, processAndStoreImage, saveGuestbookEntry } from '../lib/storage';
import { ImagePlus, Send, X } from 'lucide-react';

interface Props {
  museum: MuseumData;
  onClose: () => void;
}

export const GuestbookModal: React.FC<Props> = ({ museum, onClose }) => {
  const { theme } = museum;
  const [entries, setEntries] = useState<GuestbookEntry[]>([]);
  const [resolvedPhotos, setResolvedPhotos] = useState<Record<string, string>>({});
  const [authorName, setAuthorName] = useState('');
  const [message, setMessage] = useState('');
  const [photoSrc, setPhotoSrc] = useState('');
  const [photoPreview, setPhotoPreview] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState('');

  useEffect(() => {
    const loaded = loadGuestbook(museum.id);
    setEntries(loaded.filter((e) => e.approved));
  }, [museum.id]);

  useEffect(() => {
    entries.forEach((e) => {
      if (e.photoSrc && !resolvedPhotos[e.id]) {
        loadMediaUrl(e.photoSrc).then((u) => {
          if (u) setResolvedPhotos((prev) => ({ ...prev, [e.id]: u }));
        });
      }
    });
  }, [entries, resolvedPhotos]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const processed = await processAndStoreImage(file, 900);
    setPhotoSrc(processed.src);
    const preview = await loadMediaUrl(processed.src);
    setPhotoPreview(preview);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!authorName.trim() || !message.trim()) return;
    setSubmitting(true);
    const approved = !museum.privacy.guestbookRequireApproval;
    const newEntry: GuestbookEntry = {
      id: `gb-${Date.now().toString(36)}`,
      museumId: museum.id,
      authorName: authorName.trim(),
      message: message.trim(),
      photoSrc: photoSrc || undefined,
      createdAt: new Date().toISOString(),
      approved,
    };
    const updated = saveGuestbookEntry(newEntry);
    setEntries(updated.filter((item) => item.approved));
    setAuthorName('');
    setMessage('');
    setPhotoSrc('');
    setPhotoPreview('');
    setSubmitting(false);
    setSubmittedNotice(
      approved
        ? 'Your memory has been pinned to the guestbook.'
        : 'Thank you — your note has been sent for the curator to approve.'
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      style={{ backgroundColor: 'rgba(20, 14, 18, 0.72)' }}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[780px] max-h-[88vh] rounded-2xl overflow-hidden flex flex-col shadow-2xl animate-fade-in-up"
        style={{
          backgroundColor: theme.paperColor,
          border: `1.5px solid ${theme.paperBorderColor}`,
          color: theme.inkColor,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-6 py-5 flex items-center justify-between border-b"
          style={{ borderColor: `${theme.paperBorderColor}80` }}
        >
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em]" style={{ color: theme.mutedTextColor }}>
              Guestbook
            </p>
            <h2 className="font-script text-3xl sm:text-4xl font-semibold" style={{ color: theme.accentColor }}>
              Leave a Memory
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guestbook"
            className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer border"
            style={{ borderColor: theme.paperBorderColor }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto studio-scroll space-y-6">
          {/* Submission Form */}
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Your name"
                className="px-4 py-2.5 rounded-lg text-sm border focus:outline-none"
                style={{
                  backgroundColor: theme.cardBgColor,
                  borderColor: theme.paperBorderColor,
                  color: theme.inkColor,
                }}
              />
              <label
                className="px-4 py-2.5 rounded-lg text-sm border flex items-center justify-center gap-2 cursor-pointer transition-opacity hover:opacity-80"
                style={{
                  backgroundColor: theme.wallSecondaryColor,
                  borderColor: theme.paperBorderColor,
                  color: theme.mutedTextColor,
                }}
              >
                <ImagePlus className="w-4 h-4" />
                <span className="truncate">{photoPreview ? 'Change photo' : 'Attach a photo (optional)'}</span>
                <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
              </label>
            </div>

            {photoPreview && (
              <div className="flex items-center gap-3">
                <img src={photoPreview} alt="Upload preview" className="w-16 h-16 rounded object-cover border" />
                <button
                  type="button"
                  onClick={() => {
                    setPhotoSrc('');
                    setPhotoPreview('');
                  }}
                  className="text-xs underline cursor-pointer opacity-75"
                >
                  Remove photo
                </button>
              </div>
            )}

            <textarea
              required
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write a thank-you note, favorite memory, or wish for the next room…"
              className="w-full px-4 py-3 rounded-lg text-sm border focus:outline-none resize-none"
              style={{
                backgroundColor: theme.cardBgColor,
                borderColor: theme.paperBorderColor,
                color: theme.inkColor,
              }}
            />

            <div className="flex items-center justify-between gap-3">
              {submittedNotice ? (
                <p className="text-xs" style={{ color: theme.accentColor }}>
                  {submittedNotice}
                </p>
              ) : (
                <span className="text-xs" style={{ color: theme.mutedTextColor }}>
                  {museum.privacy.guestbookRequireApproval
                    ? 'Notes appear after curator approval.'
                    : 'Your note will appear below immediately.'}
                </span>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-medium tracking-wider uppercase cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: theme.accentColor, color: theme.accentTextColor }}
              >
                <Send className="w-3.5 h-3.5" />
                <span>Sign Guestbook</span>
              </button>
            </div>
          </form>

          {/* Existing Approved Guestbook Notes */}
          <div className="pt-4 border-t space-y-3" style={{ borderColor: `${theme.paperBorderColor}80` }}>
            <h3 className="text-xs font-medium uppercase tracking-[0.18em]" style={{ color: theme.mutedTextColor }}>
              Collected Notes ({entries.length})
            </h3>
            {entries.length === 0 ? (
              <p className="text-sm italic opacity-70">No notes yet. Be the first to sign the museum book.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {entries.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-4 rounded-xl space-y-2"
                    style={{
                      backgroundColor: theme.cardBgColor,
                      border: `1px solid ${theme.paperBorderColor}`,
                    }}
                  >
                    {resolvedPhotos[entry.id] && (
                      <img
                        src={resolvedPhotos[entry.id]}
                        alt=""
                        className="w-full h-36 object-cover rounded-md"
                      />
                    )}
                    <p className="font-script text-xl leading-snug">{entry.message}</p>
                    <p className="text-[11px]" style={{ color: theme.mutedTextColor }}>
                      {entry.authorName} · {new Date(entry.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
