export type TextThemeId = 'cyber' | 'lavender' | 'emerald' | 'classic' | 'neon';
export type FontSizeId = 'sm' | 'md' | 'lg';
export type BubbleStyleId = 'rounded' | 'sharp' | 'pill';
export type WallpaperId = 'aurora' | 'grid' | 'mist' | 'minimal';

export interface AppPreferences {
  textTheme: TextThemeId;
  fontSize: FontSizeId;
  bubbleStyle: BubbleStyleId;
  wallpaper: WallpaperId;
  soundEnabled: boolean;
  showPreview: boolean;
}

export const DEFAULT_PREFERENCES: AppPreferences = {
  textTheme: 'cyber',
  fontSize: 'md',
  bubbleStyle: 'rounded',
  wallpaper: 'aurora',
  soundEnabled: true,
  showPreview: true,
};

const PREFS_KEY = 'raabta_prefs_v2';

export function loadPreferences(): AppPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<AppPreferences>;
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function savePreferences(prefs: AppPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

export interface TextThemeMeta {
  id: TextThemeId;
  label: string;
  outClass: string;
  outTimeClass: string;
  inClass: string;
  inTimeClass: string;
  swatch: string;
}

export const TEXT_THEMES: TextThemeMeta[] = [
  {
    id: 'cyber',
    label: 'Cyber Bloom',
    outClass:
      'bg-gradient-to-br from-royal-600 via-royal-500 to-emeraldGlow-600 text-white shadow-royal-900/40',
    outTimeClass: 'text-white/75',
    inClass: 'bg-white text-obsidian-950 ring-1 ring-royal-300/30 shadow-black/30',
    inTimeClass: 'text-obsidian-700/70',
    swatch: 'from-violet-600 to-emerald-500',
  },
  {
    id: 'lavender',
    label: 'Midnight Lavender',
    outClass:
      'bg-gradient-to-br from-royal-400 to-royal-700 text-white shadow-royal-900/45',
    outTimeClass: 'text-royal-300/90',
    inClass:
      'bg-obsidian-800/95 text-royal-300 ring-1 ring-royal-300/30 shadow-black/40',
    inTimeClass: 'text-royal-300/60',
    swatch: 'from-violet-300 to-purple-700',
  },
  {
    id: 'emerald',
    label: 'Emerald Pulse',
    outClass:
      'bg-gradient-to-br from-emeraldGlow-500 to-emeraldGlow-600 text-obsidian-950 font-medium shadow-emeraldGlow-600/30',
    outTimeClass: 'text-obsidian-950/65',
    inClass:
      'bg-obsidian-850 text-white ring-1 ring-emeraldGlow-500/30 shadow-black/40',
    inTimeClass: 'text-emeraldGlow-400/75',
    swatch: 'from-emerald-400 to-green-700',
  },
  {
    id: 'classic',
    label: 'Classic White',
    outClass: 'bg-white text-obsidian-950 ring-1 ring-white/40 shadow-black/30',
    outTimeClass: 'text-obsidian-700/70',
    inClass:
      'bg-obsidian-800 text-white ring-1 ring-royal-300/20 shadow-black/40',
    inTimeClass: 'text-white/55',
    swatch: 'from-white to-slate-300',
  },
  {
    id: 'neon',
    label: 'Neon Obsidian',
    outClass:
      'bg-obsidian-900 text-emeraldGlow-400 ring-1 ring-emeraldGlow-400/60 shadow-emeraldGlow-500/20',
    outTimeClass: 'text-emeraldGlow-400/65',
    inClass:
      'bg-obsidian-900 text-royal-300 ring-1 ring-royal-400/55 shadow-royal-700/20',
    inTimeClass: 'text-royal-300/65',
    swatch: 'from-slate-900 via-purple-600 to-emerald-400',
  },
];

export function getTextTheme(id: TextThemeId): TextThemeMeta {
  return TEXT_THEMES.find((t) => t.id === id) || TEXT_THEMES[0];
}

export const FONT_SIZE_CLASSES: Record<FontSizeId, string> = {
  sm: 'text-xs leading-relaxed',
  md: 'text-sm leading-relaxed',
  lg: 'text-base leading-relaxed',
};

export const BUBBLE_RADIUS_CLASSES: Record<
  BubbleStyleId,
  { out: string; in: string }
> = {
  rounded: { out: 'rounded-2xl rounded-br-md', in: 'rounded-2xl rounded-bl-md' },
  sharp: { out: 'rounded-lg rounded-br-sm', in: 'rounded-lg rounded-bl-sm' },
  pill: { out: 'rounded-3xl rounded-br-lg', in: 'rounded-3xl rounded-bl-lg' },
};

export const WALLPAPER_CLASSES: Record<WallpaperId, string> = {
  aurora: 'wp-aurora',
  grid: 'wp-grid',
  mist: 'wp-mist',
  minimal: 'wp-minimal',
};

export async function compressAvatarFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file (JPG, PNG, or WebP).');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image.'));
      el.src = objectUrl;
    });

    const size = 200;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image processing is not supported in this browser.');

    const minSide = Math.min(img.width, img.height);
    const sx = (img.width - minSide) / 2;
    const sy = (img.height - minSide) / 2;
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

    for (const q of [0.82, 0.7, 0.56, 0.42]) {
      const dataUrl = canvas.toDataURL('image/jpeg', q);
      if (dataUrl.length <= 110000) return dataUrl;
    }
    throw new Error('Image is too complex. Please pick a simpler photo.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function playMessageChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(660, now);
    osc1.frequency.exponentialRampToValueAtTime(880, now + 0.11);
    gain1.gain.setValueAtTime(0.001, now);
    gain1.gain.exponentialRampToValueAtTime(0.11, now + 0.02);
    gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.26);

    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(1046, now + 0.09);
    gain2.gain.setValueAtTime(0.001, now + 0.09);
    gain2.gain.exponentialRampToValueAtTime(0.07, now + 0.12);
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.09);
    osc2.stop(now + 0.36);

    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 500);
  } catch {
    // autoplay may block before user gesture
  }
}

export async function showSystemNotification(
  title: string,
  body: string,
  chatId?: string
): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const opts: NotificationOptions & { renotify?: boolean; vibrate?: number[] } = {
    body,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: chatId ? `raabta-${chatId}` : `raabta-${Date.now()}`,
    renotify: true,
    silent: false,
    vibrate: [200, 100, 200],
    data: { chatId: chatId || '' },
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg =
        (await navigator.serviceWorker.getRegistration()) ||
        (await navigator.serviceWorker.ready.catch(() => undefined));
      if (reg && reg.showNotification) {
        await reg.showNotification(title, opts);
        return;
      }
    }
    new Notification(title, opts);
  } catch {
    // Notification blocked on unsupported host
  }
}
