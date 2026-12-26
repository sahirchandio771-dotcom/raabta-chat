import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Info,
  MoreVertical,
  Send,
  Settings,
  Star,
  Trash2,
} from 'lucide-react';
import { Avatar } from './Avatar';
import { formatDayLabel, formatMessageTime } from '../firebase';
import {
  BUBBLE_RADIUS_CLASSES,
  FONT_SIZE_CLASSES,
  WALLPAPER_CLASSES,
  getTextTheme,
  type AppPreferences,
} from '../preferences';
import type { ChatMessage, ConversationItem } from '../types';

interface ChatViewProps {
  currentUid: string;
  conversation: ConversationItem;
  messages: ChatMessage[];
  preferences: AppPreferences;
  onBack: () => void;
  onSendMessage: (text: string) => Promise<void>;
  onDeleteMessage: (messageId: string) => Promise<void>;
  onOpenInfo: () => void;
  onOpenSettings: () => void;
  onToggleFavorite: () => void;
  onDeleteContact: () => void;
}

export function ChatView({
  currentUid,
  conversation,
  messages,
  preferences,
  onBack,
  onSendMessage,
  onDeleteMessage,
  onOpenInfo,
  onOpenSettings,
  onToggleFavorite,
  onDeleteContact,
}: ChatViewProps) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const theme = getTextTheme(preferences.textTheme);
  const fontClass = FONT_SIZE_CLASSES[preferences.fontSize];
  const radius = BUBBLE_RADIUS_CLASSES[preferences.bubbleStyle];
  const wallpaperClass = WALLPAPER_CLASSES[preferences.wallpaper];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, conversation.chatId]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = draft.trim();
    if (!clean || sending) return;
    setDraft('');
    setSending(true);
    try {
      await onSendMessage(clean);
    } catch {
      setDraft(clean);
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  let lastDayKey = '';

  return (
    <div className="flex h-full w-full flex-col bg-obsidian-950 animate-fade-in-up">
      {/* Top Chat Header */}
      <header className="relative z-20 flex items-center justify-between border-b border-royal-300/15 header-aura px-3 py-3 sm:px-5 backdrop-blur-xl">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to chats"
            className="rounded-xl p-2 text-white/80 transition hover:bg-white/10 hover:text-white md:hidden"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={onOpenInfo}
            className="flex items-center gap-3 min-w-0 rounded-2xl p-1 -m-1 text-left transition hover:bg-white/5"
          >
            <Avatar
              name={conversation.displayName}
              photoURL={conversation.photoURL}
              size="md"
              showOnline
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="truncate text-sm sm:text-base font-bold text-white">
                  {conversation.displayName}
                </h2>
                {conversation.favorite && (
                  <Star className="h-3.5 w-3.5 shrink-0 fill-royal-300 text-royal-300" />
                )}
              </div>
              <p className="truncate text-xs text-emeraldGlow-400">
                {conversation.phone || conversation.bio || 'Tap for contact info'}
              </p>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenInfo}
            title="Contact Info"
            className="rounded-xl p-2 text-royal-300/85 transition hover:bg-white/10 hover:text-white"
          >
            <Info className="h-5 w-5" />
          </button>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="More options"
              title="Menu"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-emeraldGlow-500/15 text-emeraldGlow-400 ring-1 ring-emeraldGlow-500/35 transition hover:bg-emeraldGlow-500 hover:text-obsidian-950"
            >
              <MoreVertical className="h-5 w-5" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-48 overflow-hidden rounded-2xl border border-royal-300/20 bg-obsidian-900/98 backdrop-blur-xl py-1.5 shadow-2xl shadow-black/70 animate-modal-spring">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenInfo();
                  }}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-medium text-white transition hover:bg-royal-600/25"
                >
                  <Info className="h-4 w-4 text-royal-300" />
                  Contact Info
                </button>
                {conversation.contact && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onToggleFavorite();
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-medium text-white transition hover:bg-royal-600/25"
                  >
                    <Star
                      className={`h-4 w-4 ${
                        conversation.favorite
                          ? 'fill-royal-300 text-royal-300'
                          : 'text-royal-300'
                      }`}
                    />
                    {conversation.favorite ? 'Unfavorite' : 'Add to Favorites'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenSettings();
                  }}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-medium text-white transition hover:bg-emeraldGlow-500/20"
                >
                  <Settings className="h-4 w-4 text-emeraldGlow-400" />
                  Settings & Themes
                </button>
                {conversation.contact && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onDeleteContact();
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-medium text-red-300 transition hover:bg-red-500/15"
                  >
                    <Trash2 className="h-4 w-4" />
                    Remove Contact
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Messages Area */}
      <div className={`${wallpaperClass} flex-1 overflow-y-auto px-3 py-4 sm:px-6`}>
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center px-6">
            <div className="rounded-3xl border border-royal-300/20 bg-obsidian-900/80 backdrop-blur-md px-6 py-6 max-w-xs shadow-2xl animate-float">
              <p className="text-sm font-bold text-white">
                Say hello to {conversation.displayName} 👋
              </p>
              <p className="mt-1.5 text-xs text-royal-300/80 leading-relaxed">
                Start a private real-time conversation below.
              </p>
            </div>
          </div>
        ) : (
          <div className="mx-auto flex max-w-3xl flex-col gap-2.5">
            {messages.map((msg) => {
              const isMine = msg.senderId === currentUid;
              const ms = msg.createdAt?.toMillis?.() ?? Date.now();
              const dayKey = new Date(ms).toDateString();
              const showDay = dayKey !== lastDayKey;
              lastDayKey = dayKey;

              return (
                <div key={msg.id} className="flex flex-col">
                  {showDay && (
                    <div className="my-3 flex justify-center">
                      <span className="rounded-full border border-royal-300/20 bg-obsidian-900/90 px-3.5 py-1 text-[11px] font-semibold text-royal-300 shadow-sm">
                        {formatDayLabel(ms)}
                      </span>
                    </div>
                  )}

                  <div
                    className={`group flex items-end gap-1.5 ${
                      isMine ? 'justify-end animate-msg-out' : 'justify-start animate-msg-in'
                    }`}
                  >
                    {isMine && (
                      <button
                        type="button"
                        onClick={() => onDeleteMessage(msg.id)}
                        title="Delete message"
                        aria-label="Delete message"
                        className="mb-1 rounded-lg p-1 text-white/30 opacity-0 transition hover:bg-red-500/20 hover:text-red-300 group-hover:opacity-100 focus:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}

                    <div
                      className={`max-w-[82%] sm:max-w-[70%] px-4 py-2.5 shadow-md ${
                        isMine
                          ? `${radius.out} ${theme.outClass}`
                          : `${radius.in} ${theme.inClass}`
                      }`}
                    >
                      <p className={`whitespace-pre-wrap break-words ${fontClass}`}>
                        {msg.text}
                      </p>
                      <div
                        className={`mt-1 flex items-center justify-end gap-1 text-[10px] font-medium ${
                          isMine ? theme.outTimeClass : theme.inTimeClass
                        }`}
                      >
                        <span>{formatMessageTime(ms)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSend}
        className="border-t border-royal-300/15 bg-obsidian-900/95 px-3 py-3 sm:px-5 backdrop-blur-xl"
      >
        <div className="mx-auto flex max-w-3xl items-end gap-2.5">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Message..."
            rows={1}
            maxLength={2000}
            className="max-h-32 min-h-[44px] flex-1 resize-none rounded-2xl border border-royal-300/20 bg-obsidian-850 px-4 py-2.5 text-sm text-white placeholder-royal-300/45 focus:border-emeraldGlow-400 focus:outline-none focus:ring-2 focus:ring-emeraldGlow-500/20"
          />
          <button
            type="submit"
            disabled={!draft.trim() || sending}
            aria-label="Send message"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emeraldGlow-500 to-royal-600 text-white shadow-lg shadow-emeraldGlow-600/25 transition hover:scale-105 hover:brightness-110 active:scale-95 focus:outline-none focus:ring-2 focus:ring-emeraldGlow-400 disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
