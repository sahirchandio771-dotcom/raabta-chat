import { useState } from 'react';
import { Check, Copy, Phone, Star, Trash2, User, X } from 'lucide-react';
import { Avatar } from './Avatar';
import type { ConversationItem } from '../types';

interface ContactInfoModalProps {
  conversation: ConversationItem;
  onToggleFavorite: () => void;
  onDeleteContact: () => void;
  onClose: () => void;
}

export function ContactInfoModal({
  conversation,
  onToggleFavorite,
  onDeleteContact,
  onClose,
}: ContactInfoModalProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!conversation.phone) return;
    try {
      await navigator.clipboard.writeText(conversation.phone);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-sm rounded-3xl border border-royal-300/20 bg-obsidian-900/95 backdrop-blur-2xl p-6 shadow-2xl shadow-black/80 animate-fade-in-up">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close contact info"
          className="absolute right-4 top-4 rounded-xl p-2 text-royal-300/75 transition hover:bg-obsidian-800 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex flex-col items-center text-center">
          <Avatar
            name={conversation.displayName}
            photoURL={conversation.photoURL}
            size="xl"
            showOnline
          />
          <h2 className="mt-4 text-xl font-bold text-white">{conversation.displayName}</h2>
          <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-emeraldGlow-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emeraldGlow-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emeraldGlow-400" />
            Active on Raabta
          </span>
        </div>

        <div className="mt-5 space-y-3">
          {conversation.phone && (
            <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-obsidian-850 px-4 py-3">
              <div className="flex items-center gap-3 min-w-0">
                <Phone className="h-4 w-4 shrink-0 text-emeraldGlow-400" />
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-white/45">
                    Phone
                  </p>
                  <p className="truncate text-sm font-semibold text-white">{conversation.phone}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="rounded-lg p-1.5 text-emeraldGlow-400 hover:bg-emeraldGlow-500/15"
                title="Copy phone number"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
          )}

          <div className="rounded-2xl border border-white/10 bg-obsidian-850 px-4 py-3">
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-white/45">
              <User className="h-3.5 w-3.5 text-royal-300" />
              About
            </div>
            <p className="mt-1 text-sm text-royal-300/95 leading-relaxed">
              {conversation.bio || 'No bio added yet.'}
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          {conversation.contact && (
            <button
              type="button"
              onClick={onToggleFavorite}
              className={`flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-semibold transition ${
                conversation.favorite
                  ? 'border border-royal-400/50 bg-royal-600/25 text-royal-300'
                  : 'border border-white/10 bg-obsidian-850 text-white hover:border-royal-400/40'
              }`}
            >
              <Star
                className={`h-4 w-4 ${conversation.favorite ? 'fill-royal-300 text-royal-300' : ''}`}
              />
              {conversation.favorite ? 'Remove from Favorites' : 'Add to Favorites'}
            </button>
          )}

          {conversation.contact && (
            <button
              type="button"
              onClick={() => {
                onDeleteContact();
                onClose();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-red-500/25 bg-red-500/10 px-4 py-2.5 text-xs font-semibold text-red-300 transition hover:bg-red-500/20"
            >
              <Trash2 className="h-4 w-4" />
              Remove Contact
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
