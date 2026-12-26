export interface CountryCode {
  iso: string;
  name: string;
  dial: string;
}

export const COUNTRY_CODES: CountryCode[] = [
  { iso: 'PK', name: 'Pakistan', dial: '+92' },
  { iso: 'US', name: 'USA / Canada', dial: '+1' },
  { iso: 'GB', name: 'United Kingdom', dial: '+44' },
  { iso: 'AE', name: 'UAE', dial: '+971' },
  { iso: 'SA', name: 'Saudi Arabia', dial: '+966' },
  { iso: 'IN', name: 'India', dial: '+91' },
  { iso: 'BD', name: 'Bangladesh', dial: '+880' },
  { iso: 'TR', name: 'Turkey', dial: '+90' },
  { iso: 'DE', name: 'Germany', dial: '+49' },
  { iso: 'FR', name: 'France', dial: '+33' },
  { iso: 'IT', name: 'Italy', dial: '+39' },
  { iso: 'ES', name: 'Spain', dial: '+34' },
  { iso: 'AU', name: 'Australia', dial: '+61' },
  { iso: 'MY', name: 'Malaysia', dial: '+60' },
  { iso: 'ID', name: 'Indonesia', dial: '+62' },
  { iso: 'QA', name: 'Qatar', dial: '+974' },
  { iso: 'KW', name: 'Kuwait', dial: '+965' },
  { iso: 'OM', name: 'Oman', dial: '+968' },
  { iso: 'BH', name: 'Bahrain', dial: '+973' },
  { iso: 'EG', name: 'Egypt', dial: '+20' },
  { iso: 'NG', name: 'Nigeria', dial: '+234' },
  { iso: 'ZA', name: 'South Africa', dial: '+27' },
  { iso: 'CN', name: 'China', dial: '+86' },
  { iso: 'JP', name: 'Japan', dial: '+81' },
  { iso: 'KR', name: 'South Korea', dial: '+82' },
  { iso: 'BR', name: 'Brazil', dial: '+55' },
];

export async function compressStatusImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a JPG, PNG, or WebP photo.');
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image.'));
      el.src = url;
    });

    const maxDim = 960;
    let w = img.width;
    let h = img.height;
    if (w > maxDim || h > maxDim) {
      if (w >= h) {
        h = Math.round((h * maxDim) / w);
        w = maxDim;
      } else {
        w = Math.round((w * maxDim) / h);
        h = maxDim;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas is unavailable in this browser.');
    ctx.drawImage(img, 0, 0, w, h);

    for (const q of [0.80, 0.68, 0.56, 0.44, 0.34]) {
      const out = canvas.toDataURL('image/jpeg', q);
      if (out.length <= 460000) return out;
    }
    throw new Error('Image is still too large. Try a smaller photo.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function readStatusVideo(file: File): Promise<string> {
  const type = file.type;
  if (type !== 'video/mp4' && type !== 'video/webm') {
    throw new Error('Please select an MP4 or WebM video clip.');
  }
  if (file.size > 520 * 1024) {
    throw new Error(
      'Video is too large for instant status sharing (max ~500 KB). Please pick a shorter clip (3-5s).'
    );
  }
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      if (!res || res.length > 720000) {
        reject(new Error('Video is too large. Please pick a shorter clip.'));
        return;
      }
      resolve(res);
    };
    reader.onerror = () => reject(new Error('Could not read the selected video.'));
    reader.readAsDataURL(file);
  });
}

export function formatTimeAgo(ms: number): string {
  const diff = Math.max(0, Date.now() - ms);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ago`;
}
