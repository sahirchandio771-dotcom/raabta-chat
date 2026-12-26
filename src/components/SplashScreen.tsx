import { MessageSquareText } from 'lucide-react';

export function SplashScreen() {
  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-obsidian-950 overflow-hidden">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 -left-20 h-80 w-80 rounded-full bg-royal-600/35 blur-[110px] animate-orb" />
        <div className="absolute -bottom-24 -right-20 h-80 w-80 rounded-full bg-emeraldGlow-500/30 blur-[110px] animate-orb" />
      </div>

      <div className="relative flex flex-col items-center">
        <div className="relative flex items-center justify-center">
          <span className="absolute h-24 w-24 rounded-3xl border border-royal-300/45 animate-splash-ring" />
          <span className="absolute h-24 w-24 rounded-3xl border border-emeraldGlow-400/40 animate-splash-ring [animation-delay:380ms]" />
          <div className="relative flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br from-royal-600 via-royal-500 to-emeraldGlow-500 shadow-2xl shadow-royal-600/45 ring-2 ring-white/25 animate-splash-pop">
            <MessageSquareText className="h-12 w-12 text-white" strokeWidth={2.2} />
          </div>
        </div>

        <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-white animate-fade-in-up">
          Raabta
        </h1>
        <p className="mt-1.5 text-xs font-medium tracking-widest uppercase text-royal-300/80 animate-fade-in-up">
          Private · Instant · Connected
        </p>

        <div className="mt-7 flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-royal-500 animate-bounce [animation-delay:0ms]" />
          <span className="h-2 w-2 rounded-full bg-royal-300 animate-bounce [animation-delay:140ms]" />
          <span className="h-2 w-2 rounded-full bg-emeraldGlow-400 animate-bounce [animation-delay:280ms]" />
        </div>
      </div>
    </div>
  );
}
