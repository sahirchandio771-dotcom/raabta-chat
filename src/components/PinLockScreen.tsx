import { useState } from 'react';
import { Delete, Lock, LogOut, ShieldCheck } from 'lucide-react';

export async function hashPin(uid: string, pin: string): Promise<string> {
  const data = new TextEncoder().encode(`raabta-pin:${uid}:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function getPinHash(uid: string): string {
  try {
    return localStorage.getItem(`raabta_pin_${uid}`) || '';
  } catch {
    return '';
  }
}

export function savePinHash(uid: string, hash: string): void {
  try {
    if (hash) localStorage.setItem(`raabta_pin_${uid}`, hash);
    else localStorage.removeItem(`raabta_pin_${uid}`);
  } catch {
    // ignore storage errors
  }
}

interface PinLockScreenProps {
  uid: string;
  userName: string;
  expectedHash: string;
  onUnlock: () => void;
  onForgotSignOut: () => void;
}

export function PinLockScreen({
  uid,
  userName,
  expectedHash,
  onUnlock,
  onForgotSignOut,
}: PinLockScreenProps) {
  const [digits, setDigits] = useState('');
  const [error, setError] = useState('');
  const [shake, setShake] = useState(false);

  const handleDigit = async (d: string) => {
    if (digits.length >= 4) return;
    setError('');
    const next = digits + d;
    setDigits(next);

    if (next.length === 4) {
      const h = await hashPin(uid, next);
      if (h === expectedHash) {
        onUnlock();
      } else {
        setShake(true);
        setError('Incorrect PIN. Please try again.');
        setTimeout(() => {
          setDigits('');
          setShake(false);
        }, 420);
      }
    }
  };

  const handleBackspace = () => {
    setError('');
    setDigits((prev) => prev.slice(0, -1));
  };

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];

  return (
    <div className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-obsidian-950 p-6 overflow-hidden">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 -left-20 h-80 w-80 rounded-full bg-royal-600/28 blur-[110px] animate-orb" />
        <div className="absolute -bottom-24 -right-20 h-80 w-80 rounded-full bg-emeraldGlow-500/22 blur-[110px] animate-orb" />
      </div>

      <div className="relative w-full max-w-xs flex flex-col items-center text-center animate-modal-spring">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-royal-600 via-royal-500 to-emeraldGlow-500 shadow-2xl shadow-royal-700/40 ring-2 ring-white/20">
          <Lock className="h-8 w-8 text-white" />
        </div>

        <h1 className="text-2xl font-extrabold text-white">Raabta Locked</h1>
        <p className="mt-1 text-xs text-royal-300/80">
          Welcome back, {userName}. Enter your 4-digit PIN.
        </p>

        {/* 4 PIN dots */}
        <div
          className={`mt-6 flex items-center gap-4 transition-transform ${
            shake ? 'translate-x-2' : ''
          }`}
        >
          {[0, 1, 2, 3].map((i) => {
            const filled = i < digits.length;
            return (
              <span
                key={i}
                className={`h-4 w-4 rounded-full transition-all duration-150 ${
                  filled
                    ? 'scale-110 bg-emeraldGlow-400 shadow-lg shadow-emeraldGlow-500/60 ring-2 ring-emeraldGlow-300/50'
                    : 'bg-obsidian-800 ring-2 ring-royal-300/35'
                }`}
              />
            );
          })}
        </div>

        <div className="mt-3 h-5">
          {error && (
            <p role="alert" className="text-xs font-semibold text-red-300">
              {error}
            </p>
          )}
        </div>

        {/* Numeric Keypad */}
        <div className="mt-4 grid w-full grid-cols-3 gap-3">
          {keys.map((k, idx) => {
            if (k === '') return <div key={idx} />;
            if (k === 'del') {
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={handleBackspace}
                  aria-label="Backspace"
                  className="flex h-16 items-center justify-center rounded-2xl bg-obsidian-850/90 text-royal-300 ring-1 ring-white/10 transition hover:bg-obsidian-800 hover:text-white active:scale-95"
                >
                  <Delete className="h-5 w-5" />
                </button>
              );
            }
            return (
              <button
                key={idx}
                type="button"
                onClick={() => void handleDigit(k)}
                className="flex h-16 items-center justify-center rounded-2xl bg-obsidian-900/90 text-2xl font-bold text-white ring-1 ring-royal-300/20 shadow-md transition hover:bg-royal-600/35 hover:ring-emeraldGlow-400/50 active:scale-95"
              >
                {k}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onForgotSignOut}
          className="mt-7 inline-flex items-center gap-1.5 text-xs font-semibold text-royal-300/75 transition hover:text-red-300"
        >
          <LogOut className="h-3.5 w-3.5" />
          Forgot PIN? Sign out to reset
        </button>

        <div className="mt-3 inline-flex items-center gap-1 text-[10px] text-emeraldGlow-400/75">
          <ShieldCheck className="h-3.5 w-3.5" />
          Protected on this device
        </div>
      </div>
    </div>
  );
}
