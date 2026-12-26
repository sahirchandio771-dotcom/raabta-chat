import { useEffect, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  Trash2,
  X,
} from 'lucide-react';
import { db } from '../firebase';
import { formatTimeAgo } from '../statusHelpers';
import { Avatar } from './Avatar';
import type { StatusBgTheme, StatusPost, StatusView, UserProfile } from '../types';

interface StatusViewerModalProps {
  statuses: StatusPost[];
  currentUser: UserProfile;
  onDeleteStatus: (statusId: string) => Promise<void>;
  onClose: () => void;
}

const BG_MAP: Record<StatusBgTheme, string> = {
  purple: 'bg-gradient-to-br from-royal-700 via-royal-500 to-fuchsia-600',
  emerald: 'bg-gradient-to-br from-emeraldGlow-600 via-emerald-500 to-royal-700',
  obsidian: 'bg-gradient-to-br from-obsidian-950 via-obsidian-800 to-royal-700',
  sunset: 'bg-gradient-to-br from-violet-600 via-pink-500 to-emerald-500',
};

export function StatusViewerModal({
  statuses,
  currentUser,
  onDeleteStatus,
  onClose,
}: StatusViewerModalProps) {
  const [index, setIndex] = useState(0);
  const [viewsList, setViewsList] = useState<StatusView[]>([]);
  const [myLiked, setMyLiked] = useState(false);
  const [showViewersSheet, setShowViewersSheet] = useState(false);

  const safeIndex = Math.min(index, Math.max(0, statuses.length - 1));
  const current = statuses[safeIndex];
  const isOwner = current?.ownerId === currentUser.uid;

  useEffect(() => {
    if (!current) {
      onClose();
      return;
    }

    let unsub: Unsubscribe | null = null;
    setViewsList([]);
    setShowViewersSheet(false);

    if (isOwner) {
      unsub = onSnapshot(
        collection(db, 'statuses', current.id, 'views'),
        (snap) => {
          const items: StatusView[] = snap.docs
            .map((d) => ({
              id: d.id,
              ...(d.data() as Omit<StatusView, 'id'>),
            }))
            .sort(
              (a, b) =>
                (b.viewedAt?.toMillis?.() ?? 0) - (a.viewedAt?.toMillis?.() ?? 0)
            );
          setViewsList(items);
        },
        () => {}
      );
    } else {
      const viewRef = doc(db, 'statuses', current.id, 'views', currentUser.uid);
      unsub = onSnapshot(
        viewRef,
        (snap) => {
          if (snap.exists()) {
            setMyLiked(Boolean((snap.data() as StatusView).liked));
          } else {
            setMyLiked(false);
            void setDoc(viewRef, {
              viewerUid: currentUser.uid,
              viewerName: currentUser.displayName,
              viewerPhotoURL: currentUser.photoURL || '',
              liked: false,
              viewedAt: serverTimestamp(),
            }).catch(() => {});
          }
        },
        () => {}
      );
    }

    return () => {
      unsub?.();
    };
  }, [current?.id, isOwner, currentUser.uid, currentUser.displayName, currentUser.photoURL, onClose]);

  if (!current) return null;

  const likesCount = viewsList.filter((v) => v.liked).length;
  const createdMs = current.createdAt?.toMillis?.() ?? Date.now();
  const bgCls = BG_MAP[current.bgTheme] || BG_MAP.purple;

  const handleToggleLike = async () => {
    if (isOwner) return;
    const nextLiked = !myLiked;
    setMyLiked(nextLiked);
    try {
      await setDoc(doc(db, 'statuses', current.id, 'views', currentUser.uid), {
        viewerUid: currentUser.uid,
        viewerName: currentUser.displayName,
        viewerPhotoURL: currentUser.photoURL || '',
        liked: nextLiked,
        viewedAt: serverTimestamp(),
      });
    } catch {
      setMyLiked(!nextLiked);
    }
  };

  const handleNext = () => {
    if (safeIndex < statuses.length - 1) setIndex(safeIndex + 1);
    else onClose();
  };

  const handlePrev = () => {
    if (safeIndex > 0) setIndex(safeIndex - 1);
  };

  const handleDelete = async () => {
    await onDeleteStatus(current.id);
    if (statuses.length <= 1) onClose();
    else if (safeIndex >= statuses.length - 1) setIndex(Math.max(0, safeIndex - 1));
  };

  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-black/95 backdrop-blur-xl animate-fade-in-up">
      {/* Progress bars */}
      <div className="flex items-center gap-1.5 px-4 pt-3 pb-1">
        {statuses.map((st, idx) => (
          <div
            key={st.id}
            className="h-1 flex-1 overflow-hidden rounded-full bg-white/25"
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                idx <= safeIndex
                  ? 'w-full bg-gradient-to-r from-royal-400 to-emeraldGlow-400'
                  : 'w-0'
              }`}
            />
          </div>
        ))}
      </div>

      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <Avatar name={current.ownerName} photoURL={current.ownerPhotoURL} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-white">
              {isOwner ? 'My Status' : current.ownerName}
            </p>
            <p className="text-[11px] text-royal-300/80">{formatTimeAgo(createdMs)}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isOwner && (
            <button
              type="button"
              onClick={() => void handleDelete()}
              title="Delete status"
              className="rounded-xl bg-red-500/20 p-2 text-red-300 hover:bg-red-500/35"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close status viewer"
            className="rounded-xl bg-white/10 p-2 text-white hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="relative flex-1 flex items-center justify-center overflow-hidden px-4 py-2">
        {safeIndex > 0 && (
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous status"
            className="absolute left-3 z-10 rounded-full bg-black/50 p-2 text-white backdrop-blur hover:bg-black/80"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
        )}

        <div
          className={`flex h-full w-full max-w-lg flex-col items-center justify-center overflow-hidden rounded-3xl ${
            current.mediaType === 'text' ? bgCls : 'bg-obsidian-950'
          }`}
        >
          {current.mediaType === 'image' && (
            <img
              src={current.mediaData}
              alt={current.caption || 'Status'}
              className="max-h-full max-w-full object-contain"
            />
          )}
          {current.mediaType === 'video' && (
            <video
              src={current.mediaData}
              controls
              autoPlay
              playsInline
              className="max-h-full max-w-full object-contain"
            />
          )}
          {current.mediaType === 'text' && (
            <p className="px-8 text-center text-2xl sm:text-3xl font-extrabold text-white drop-shadow break-words max-w-full leading-snug">
              {current.caption}
            </p>
          )}
        </div>

        {safeIndex < statuses.length - 1 && (
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next status"
            className="absolute right-3 z-10 rounded-full bg-black/50 p-2 text-white backdrop-blur hover:bg-black/80"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        )}
      </div>

      {/* Caption for photo/video */}
      {current.mediaType !== 'text' && current.caption && (
        <p className="px-6 pb-2 text-center text-sm font-medium text-white/95 max-w-xl mx-auto">
          {current.caption}
        </p>
      )}

      {/* Footer: Like (for viewers) or Views + Likes list button (for owner) */}
      <div className="px-5 pb-6 pt-2 flex items-center justify-center">
        {isOwner ? (
          <button
            type="button"
            onClick={() => setShowViewersSheet((p) => !p)}
            className="flex items-center gap-3 rounded-full border border-royal-300/30 bg-obsidian-900/95 px-5 py-2.5 text-xs font-bold text-white shadow-xl hover:border-emeraldGlow-400"
          >
            <span className="inline-flex items-center gap-1.5 text-emeraldGlow-400">
              <Eye className="h-4 w-4" />
              {viewsList.length} {viewsList.length === 1 ? 'View' : 'Views'}
            </span>
            <span className="h-3.5 w-px bg-white/20" />
            <span className="inline-flex items-center gap-1.5 text-pink-400">
              <Heart className="h-4 w-4 fill-pink-400" />
              {likesCount} {likesCount === 1 ? 'Like' : 'Likes'}
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void handleToggleLike()}
            className={`flex items-center gap-2 rounded-full px-6 py-3 text-sm font-bold transition shadow-xl ${
              myLiked
                ? 'bg-pink-500 text-white scale-105 shadow-pink-500/40'
                : 'bg-obsidian-900/95 text-white border border-white/20 hover:border-pink-400'
            }`}
          >
            <Heart className={`h-5 w-5 ${myLiked ? 'fill-white' : ''}`} />
            {myLiked ? 'Liked!' : 'Like Status'}
          </button>
        )}
      </div>

      {/* Owner's Views & Likes Drawer */}
      {isOwner && showViewersSheet && (
        <div className="fixed inset-x-0 bottom-0 z-[80] mx-auto max-w-lg rounded-t-3xl border border-royal-300/25 bg-obsidian-900/98 p-5 shadow-2xl max-h-[55vh] flex flex-col animate-fade-in-up">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <h3 className="text-sm font-bold text-white">
              Viewed by {viewsList.length} · {likesCount} Likes
            </h3>
            <button
              type="button"
              onClick={() => setShowViewersSheet(false)}
              className="rounded-lg p-1 text-royal-300 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto pt-3 space-y-2">
            {viewsList.length === 0 ? (
              <p className="py-6 text-center text-xs text-royal-300/75">
                No views yet. Your contacts will appear here once they open this status.
              </p>
            ) : (
              viewsList.map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between rounded-2xl bg-obsidian-850 px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={v.viewerName} photoURL={v.viewerPhotoURL} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-white">
                        {v.viewerName}
                      </p>
                      <p className="text-[10px] text-royal-300/70">
                        {formatTimeAgo(v.viewedAt?.toMillis?.() ?? Date.now())}
                      </p>
                    </div>
                  </div>
                  {v.liked && (
                    <Heart className="h-4 w-4 shrink-0 fill-pink-500 text-pink-500" />
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
