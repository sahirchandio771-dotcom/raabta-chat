import { useState } from 'react';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { Lock, MessageSquareText, Sparkles, UserPlus, ExternalLink } from 'lucide-react';
import { auth } from '../firebase';

interface AuthScreenProps {
  onError: (msg: string) => void;
}

export function AuthScreen({ onError }: AuthScreenProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [showBrowserFallback, setShowBrowserFallback] = useState(() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  });

  const standaloneUrl = (() => {
    const u = new URL(window.location.href);
    if (u.hostname === '127.0.0.1') {
      u.hostname = 'localhost';
    }
    return u.toString();
  })();

  const handleGoogleSignIn = async () => {
    const current = new URL(window.location.href);
    if (current.hostname === '127.0.0.1') {
      current.hostname = 'localhost';
      window.location.replace(current.toString());
      return;
    }

    setSigningIn(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain'
      ) {
        setShowBrowserFallback(true);
      }
      const message =
        err instanceof Error ? err.message : 'Unable to sign in right now. Please try again.';
      onError(message);
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="relative h-full w-full overflow-y-auto bg-obsidian-950 flex items-center justify-center p-5">
      {/* Ambient purple + green glows on obsidian black */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 -left-24 h-96 w-96 rounded-full bg-royal-600/25 blur-[110px]" />
        <div className="absolute top-1/3 -right-24 h-80 w-80 rounded-full bg-emeraldGlow-500/20 blur-[110px]" />
        <div className="absolute -bottom-32 left-1/3 h-80 w-80 rounded-full bg-royal-300/15 blur-[120px]" />
      </div>

      <div className="relative w-full max-w-md rounded-3xl border border-royal-300/20 bg-obsidian-900/85 backdrop-blur-2xl p-8 shadow-2xl shadow-black/70 animate-fade-in-up">
        <div className="flex flex-col items-center text-center">
          <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-royal-600 via-royal-500 to-emeraldGlow-500 shadow-lg shadow-royal-600/35 ring-1 ring-white/25">
            <MessageSquareText className="h-8 w-8 text-white" strokeWidth={2.2} />
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-white">
            Raabta
          </h1>
          <p className="mt-2 text-sm text-royal-300/85 max-w-xs leading-relaxed">
            Private, modern messaging built for direct conversations. Connect with people by their number.
          </p>
        </div>

        <div className="mt-7 grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl border border-white/10 bg-obsidian-850/90 p-3 text-center">
            <UserPlus className="mx-auto mb-1.5 h-4 w-4 text-emeraldGlow-400" />
            <p className="text-[11px] font-medium text-white/90">Add by Number</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-obsidian-850/90 p-3 text-center">
            <Sparkles className="mx-auto mb-1.5 h-4 w-4 text-royal-300" />
            <p className="text-[11px] font-medium text-white/90">Instant Chat</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-obsidian-850/90 p-3 text-center">
            <Lock className="mx-auto mb-1.5 h-4 w-4 text-emeraldGlow-400" />
            <p className="text-[11px] font-medium text-white/90">Private Rooms</p>
          </div>
        </div>

        <div className="mt-7 space-y-3">
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={signingIn}
            className="group relative flex w-full items-center justify-center gap-3 rounded-2xl bg-white px-5 py-3.5 text-sm font-semibold text-obsidian-950 shadow-lg shadow-royal-700/20 transition hover:bg-royal-300/95 hover:text-obsidian-950 focus:outline-none focus:ring-2 focus:ring-emeraldGlow-400 disabled:opacity-60"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>{signingIn ? 'Signing in...' : 'Continue with Google'}</span>
          </button>

          {showBrowserFallback && (
            <a
              href={standaloneUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-emeraldGlow-500/40 bg-emeraldGlow-500/10 px-4 py-2.5 text-xs font-semibold text-emeraldGlow-400 transition hover:bg-emeraldGlow-500/20"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open in Browser to Sign In
            </a>
          )}
        </div>

        <p className="mt-5 text-center text-[11px] text-white/45 leading-relaxed">
          After signing in, register your phone number, display name, and bio to start chatting.
        </p>
      </div>
    </div>
  );
}
