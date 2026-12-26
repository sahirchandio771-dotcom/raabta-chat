import { useRef, useState } from 'react';
import { Film, Image as ImageIcon, Send, Type, X } from 'lucide-react';
import { compressStatusImage, readStatusVideo } from '../statusHelpers';
import type { StatusBgTheme, StatusMediaType } from '../types';

interface AddStatusModalProps {
  onPostStatus: (data: {
    mediaType: StatusMediaType;
    mediaData: string;
    caption: string;
    bgTheme: StatusBgTheme;
  }) => Promise<void>;
  onClose: () => void;
}

const BG_THEMES: { id: StatusBgTheme; label: string; cls: string }[] = [
  { id: 'purple', label: 'Purple', cls: 'bg-gradient-to-br from-royal-700 via-royal-500 to-fuchsia-600' },
  { id: 'emerald', label: 'Green', cls: 'bg-gradient-to-br from-emeraldGlow-600 via-emerald-500 to-royal-700' },
  { id: 'obsidian', label: 'Black', cls: 'bg-gradient-to-br from-obsidian-950 via-obsidian-800 to-royal-700' },
  { id: 'sunset', label: 'Glow', cls: 'bg-gradient-to-br from-violet-600 via-pink-500 to-emerald-500' },
];

export function AddStatusModal({ onPostStatus, onClose }: AddStatusModalProps) {
  const [mediaType, setMediaType] = useState<StatusMediaType>('text');
  const [mediaData, setMediaData] = useState('');
  const [caption, setCaption] = useState('');
  const [bgTheme, setBgTheme] = useState<StatusBgTheme>('purple');
  const [processing, setProcessing] = useState(false);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState('');

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  const activeBg = BG_THEMES.find((b) => b.id === bgTheme)?.cls || BG_THEMES[0].cls;

  const handlePickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setProcessing(true);
    try {
      const dataUrl = await compressStatusImage(file);
      setMediaType('image');
      setMediaData(dataUrl);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load image.');
    } finally {
      setProcessing(false);
      e.target.value = '';
    }
  };

  const handlePickVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setProcessing(true);
    try {
      const dataUrl = await readStatusVideo(file);
      setMediaType('video');
      setMediaData(dataUrl);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load video.');
    } finally {
      setProcessing(false);
      e.target.value = '';
    }
  };

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanCaption = caption.trim();

    if (mediaType === 'text' && !cleanCaption) {
      setError('Please write something for your status.');
      return;
    }
    if ((mediaType === 'image' || mediaType === 'video') && !mediaData) {
      setError('Please select a photo or short video first.');
      return;
    }

    setPosting(true);
    try {
      await onPostStatus({
        mediaType,
        mediaData: mediaType === 'text' ? '' : mediaData,
        caption: cleanCaption,
        bgTheme,
      });
      onClose();
    } catch (err: unknown) {
      let friendly = 'Could not publish status. Please try again.';
      if (err instanceof Error) {
        if (err.message.includes('Missing or insufficient permissions')) {
          friendly =
            'Permission denied while posting status. Please check your internet and try again.';
        } else {
          friendly = err.message;
        }
      }
      setError(friendly);
    } finally {
      setPosting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-royal-300/25 bg-obsidian-900 shadow-2xl animate-modal-spring">
        <div className="flex items-center justify-between header-aura px-5 py-4 border-b border-royal-300/15">
          <div>
            <h2 className="text-lg font-extrabold text-white">Add Status</h2>
            <p className="text-[11px] text-royal-300/80">
              Visible to your contacts for 24 hours
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add status"
            className="rounded-xl p-2 text-royal-300/80 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handlePost} className="p-4 space-y-4">
          {/* Type Switcher */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                setMediaType('text');
                setMediaData('');
                setError('');
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
                mediaType === 'text'
                  ? 'bg-royal-600 text-white shadow'
                  : 'bg-obsidian-850 text-royal-300 border border-white/10'
              }`}
            >
              <Type className="h-4 w-4" />
              Text
            </button>
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              disabled={processing}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
                mediaType === 'image'
                  ? 'bg-emeraldGlow-500 text-obsidian-950 shadow'
                  : 'bg-obsidian-850 text-emeraldGlow-400 border border-white/10'
              }`}
            >
              <ImageIcon className="h-4 w-4" />
              Photo
            </button>
            <button
              type="button"
              onClick={() => videoInputRef.current?.click()}
              disabled={processing}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
                mediaType === 'video'
                  ? 'bg-emeraldGlow-500 text-obsidian-950 shadow'
                  : 'bg-obsidian-850 text-royal-300 border border-white/10'
              }`}
            >
              <Film className="h-4 w-4" />
              Video
            </button>
          </div>

          <input
            ref={imageInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/*"
            onChange={handlePickImage}
            className="hidden"
          />
          <input
            ref={videoInputRef}
            type="file"
            accept="video/mp4,video/webm"
            onChange={handlePickVideo}
            className="hidden"
          />

          {/* Live Preview Card */}
          <div
            className={`relative flex h-60 w-full flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/15 p-5 ${activeBg}`}
          >
            {processing ? (
              <p className="text-xs font-bold text-white animate-pulse">
                Processing media...
              </p>
            ) : mediaType === 'image' && mediaData ? (
              <img
                src={mediaData}
                alt="Status preview"
                className="h-full w-full object-contain rounded-xl"
              />
            ) : mediaType === 'video' && mediaData ? (
              <video
                src={mediaData}
                controls
                className="h-full w-full object-contain rounded-xl"
              />
            ) : (
              <p className="text-center text-xl font-extrabold text-white drop-shadow break-words max-w-full">
                {caption.trim() || 'Share your thought, photo, or short video...'}
              </p>
            )}
          </div>

          {mediaType === 'text' && (
            <div className="flex items-center gap-2">
              {BG_THEMES.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBgTheme(b.id)}
                  className={`flex-1 rounded-xl py-1.5 text-[11px] font-bold text-white ring-2 transition ${b.cls} ${
                    bgTheme === b.id ? 'ring-white scale-105' : 'ring-transparent opacity-70'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          )}

          <input
            type="text"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder={
              mediaType === 'text' ? 'Type your status...' : 'Add a caption (optional)...'
            }
            maxLength={240}
            className="w-full rounded-2xl border border-white/10 bg-obsidian-850 px-4 py-3 text-sm text-white placeholder-white/40 focus:border-emeraldGlow-400 focus:outline-none focus:ring-2 focus:ring-emeraldGlow-500/20"
          />

          {mediaType === 'video' && (
            <p className="text-[11px] text-royal-300/75 text-center">
              MP4/WebM short clips supported (max ~500 KB for instant sharing).
            </p>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs text-red-200"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={posting || processing}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-royal-600 via-royal-500 to-emeraldGlow-500 px-5 py-3 text-sm font-bold text-white shadow-lg transition hover:brightness-110 disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            {posting ? 'Publishing...' : 'Post Status'}
          </button>
        </form>
      </div>
    </div>
  );
}
