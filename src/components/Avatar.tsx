import { getInitials } from '../firebase';

interface AvatarProps {
  name: string;
  photoURL?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showOnline?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  sm: 'h-9 w-9 text-xs',
  md: 'h-11 w-11 text-sm',
  lg: 'h-14 w-14 text-base',
  xl: 'h-20 w-20 text-2xl',
};

const DOT_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  sm: 'h-2.5 w-2.5 border',
  md: 'h-3 w-3 border-2',
  lg: 'h-3.5 w-3.5 border-2',
  xl: 'h-4 w-4 border-2',
};

export function Avatar({ name, photoURL, size = 'md', showOnline = false }: AvatarProps) {
  const sizeClass = SIZE_CLASSES[size];
  return (
    <div className={`relative shrink-0 ${sizeClass}`}>
      {photoURL ? (
        <img
          src={photoURL}
          alt={name || 'User'}
          className={`${sizeClass} rounded-full object-cover ring-2 ring-royal-400/40 bg-obsidian-800`}
          referrerPolicy="no-referrer"
        />
      ) : (
        <div
          className={`${sizeClass} rounded-full bg-gradient-to-br from-royal-600 via-royal-500 to-emeraldGlow-500 text-white font-bold flex items-center justify-center ring-2 ring-royal-300/35 shadow-lg shadow-royal-700/20`}
        >
          {getInitials(name)}
        </div>
      )}
      {showOnline && (
        <span
          className={`absolute bottom-0 right-0 rounded-full bg-emeraldGlow-400 border-obsidian-950 ${DOT_CLASSES[size]}`}
        />
      )}
    </div>
  );
}
