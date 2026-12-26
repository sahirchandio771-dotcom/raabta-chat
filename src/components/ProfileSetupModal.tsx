import { useRef, useState } from 'react';
import {
  Bell,
  Camera,
  Check,
  Copy,
  Download,
  FileText,
  Lock,
  LogOut,
  Palette,
  Phone,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  User,
  Volume2,
  X,
} from 'lucide-react';
import { Avatar } from './Avatar';
import { hashPin, savePinHash } from './PinLockScreen';
import { formatPhoneDisplay, isValidPhoneInput } from '../firebase';
import {
  BUBBLE_RADIUS_CLASSES,
  DEFAULT_PREFERENCES,
  FONT_SIZE_CLASSES,
  TEXT_THEMES,
  compressAvatarFile,
  getTextTheme,
  playMessageChime,
  showSystemNotification,
  type AppPreferences,
  type BubbleStyleId,
  type FontSizeId,
  type WallpaperId,
} from '../preferences';
import type { UserProfile } from '../types';

type SettingsTab = 'profile' | 'appearance' | 'alerts' | 'account';

interface ProfileSetupModalProps {
  mode: 'onboarding' | 'settings';
  uid: string;
  userEmail?: string | null;
  initialDisplayName: string;
  initialPhotoURL: string;
  existingProfile: UserProfile | null;
  preferences: AppPreferences;
  onPreferencesChange: (next: AppPreferences) => void;
  hasPin?: boolean;
  onPinHashChange?: (nextHash: string) => void;
  onLockNow?: () => void;
  onSave: (data: {
    phone: string;
    displayName: string;
    bio: string;
    photoURL: string;
  }) => Promise<void>;
  onClose?: () => void;
  onSignOut?: () => void;
}

export function ProfileSetupModal({
  mode,
  uid,
  userEmail,
  initialDisplayName,
  initialPhotoURL,
  existingProfile,
  preferences,
  onPreferencesChange,
  hasPin = false,
  onPinHashChange,
  onLockNow,
  onSave,
  onClose,
  onSignOut,
}: ProfileSetupModalProps) {
  const [tab, setTab] = useState<SettingsTab>('profile');
  const [phone, setPhone] = useState(existingProfile?.phone || '');
  const [displayName, setDisplayName] = useState(
    existingProfile?.displayName || initialDisplayName || ''
  );
  const [bio, setBio] = useState(
    existingProfile?.bio || 'Hey there! I am using Raabta.'
  );
  const [photoURL, setPhotoURL] = useState(
    existingProfile?.photoURL || initialPhotoURL || ''
  );
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [localError, setLocalError] = useState('');
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );
  const [pinInput, setPinInput] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [pinMsg, setPinMsg] = useState('');
  const [pinError, setPinError] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewTheme = getTextTheme(preferences.textTheme);

  const handleSavePin = async () => {
    setPinError('');
    setPinMsg('');
    if (!/^\d{4}$/.test(pinInput)) {
      setPinError('Enter exactly 4 digits (0-9).');
      return;
    }
    if (pinInput !== pinConfirm) {
      setPinError('PIN entries do not match.');
      return;
    }
    const h = await hashPin(uid, pinInput);
    savePinHash(uid, h);
    onPinHashChange?.(h);
    setPinInput('');
    setPinConfirm('');
    setPinMsg(hasPin ? 'Security PIN updated!' : 'Security PIN enabled!');
    setTimeout(() => setPinMsg(''), 2500);
  };

  const handleRemovePin = () => {
    savePinHash(uid, '');
    onPinHashChange?.('');
    setPinMsg('Security PIN removed.');
    setTimeout(() => setPinMsg(''), 2200);
  };

  const handlePhotoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLocalError('');
    setUploadingPhoto(true);
    try {
      const dataUrl = await compressAvatarFile(file);
      setPhotoURL(dataUrl);
      setSavedNotice('Photo selected! Tap Save to apply.');
      setTimeout(() => setSavedNotice(''), 2500);
    } catch (err: unknown) {
      setLocalError(
        err instanceof Error ? err.message : 'Unable to process selected photo.'
      );
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    setSavedNotice('');

    const cleanName = displayName.trim();
    const cleanBio = bio.trim();
    const cleanPhone = formatPhoneDisplay(phone);

    if (!isValidPhoneInput(cleanPhone)) {
      setLocalError('Please enter a valid phone number (7 to 15 digits).');
      return;
    }
    if (!cleanName || cleanName.length > 60) {
      setLocalError('Display name must be between 1 and 60 characters.');
      return;
    }
    if (cleanBio.length > 200) {
      setLocalError('Bio must be 200 characters or fewer.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        phone: cleanPhone,
        displayName: cleanName,
        bio: cleanBio,
        photoURL,
      });
      if (mode === 'settings') {
        setSavedNotice('Profile saved successfully!');
        setTimeout(() => setSavedNotice(''), 2200);
      }
    } catch (err: unknown) {
      setLocalError(
        err instanceof Error
          ? err.message
          : 'Could not save your profile. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCopyPhone = async () => {
    if (!existingProfile?.phone) return;
    try {
      await navigator.clipboard.writeText(existingProfile.phone);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleRequestNotifications = async () => {
    if (!('Notification' in window)) {
      setNotifPermission('unsupported');
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifPermission(perm);
    if (perm === 'granted') {
      await showSystemNotification(
        'Raabta Notifications Active',
        'You will now receive instant alerts for new messages.'
      );
    }
  };

  const handleTestNotification = async () => {
    if (preferences.soundEnabled) playMessageChime();
    if (notifPermission === 'granted') {
      await showSystemNotification('Raabta', 'Hey! Your message notifications are working.');
    } else {
      await handleRequestNotifications();
    }
  };

  const card = (
    <div className="relative w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden rounded-3xl border border-royal-300/25 bg-obsidian-900/98 backdrop-blur-2xl shadow-2xl shadow-black/85 animate-modal-spring">
      {/* Header */}
      <div className="flex items-center justify-between header-aura px-5 py-4 border-b border-royal-300/15 shrink-0">
        <div>
          <h2 className="text-lg font-extrabold text-white">
            {mode === 'onboarding' ? 'Set Up Your Profile' : 'Settings'}
          </h2>
          <p className="text-[11px] text-royal-300/80">
            {mode === 'onboarding'
              ? 'Add your photo, phone number, name, and bio to start'
              : 'Customize profile, text themes, alerts, and account'}
          </p>
        </div>
        {mode === 'settings' && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-xl p-2 text-royal-300/80 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Tabs in Settings mode */}
      {mode === 'settings' && (
        <div className="flex items-center gap-1.5 border-b border-white/10 bg-obsidian-950/60 px-3 py-2 overflow-x-auto shrink-0">
          {(
            [
              { id: 'profile', label: 'Profile', icon: User },
              { id: 'appearance', label: 'Themes', icon: Palette },
              { id: 'alerts', label: 'Notifications', icon: Bell },
              { id: 'account', label: 'Account', icon: ShieldCheck },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-gradient-to-r from-royal-600 to-emeraldGlow-500 text-white shadow-md shadow-royal-700/30'
                    : 'text-royal-300/80 hover:bg-obsidian-800 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {(mode === 'onboarding' || tab === 'profile') && (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Avatar + Gallery Upload */}
            <div className="flex flex-col items-center">
              <div className="relative group">
                <Avatar name={displayName || 'User'} photoURL={photoURL} size="xl" showOnline />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingPhoto}
                  aria-label="Upload photo from gallery"
                  className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-emeraldGlow-500 text-obsidian-950 shadow-lg ring-2 ring-obsidian-900 transition hover:scale-110 hover:bg-emeraldGlow-400"
                >
                  <Camera className="h-4 w-4" />
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/*"
                onChange={handlePhotoPick}
                className="hidden"
              />
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingPhoto}
                  className="flex items-center gap-1.5 rounded-full border border-emeraldGlow-500/40 bg-emeraldGlow-500/15 px-3.5 py-1.5 text-[11px] font-semibold text-emeraldGlow-400 transition hover:bg-emeraldGlow-500 hover:text-obsidian-950"
                >
                  <Camera className="h-3.5 w-3.5" />
                  {uploadingPhoto ? 'Processing...' : 'Upload from Gallery'}
                </button>
                {photoURL && (
                  <button
                    type="button"
                    onClick={() => setPhotoURL('')}
                    className="flex items-center gap-1 rounded-full border border-white/10 bg-obsidian-850 px-3 py-1.5 text-[11px] font-semibold text-red-300 transition hover:bg-red-500/15"
                  >
                    <Trash2 className="h-3 w-3" />
                    Remove
                  </button>
                )}
              </div>
            </div>

            {mode === 'settings' && existingProfile?.phone && (
              <div className="flex items-center justify-between rounded-2xl border border-emeraldGlow-500/25 bg-emeraldGlow-500/10 px-4 py-2.5">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-emeraldGlow-400">
                    Your Registered Number
                  </p>
                  <p className="text-sm font-bold text-white">{existingProfile.phone}</p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyPhone}
                  className="flex items-center gap-1.5 rounded-xl bg-emeraldGlow-500/20 px-3 py-1.5 text-xs font-semibold text-emeraldGlow-400 transition hover:bg-emeraldGlow-500 hover:text-obsidian-950"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            )}

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-royal-300">
                <Phone className="h-3.5 w-3.5 text-emeraldGlow-400" />
                Phone Number
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+92 300 1234567"
                maxLength={24}
                required
                className="w-full rounded-2xl border border-white/10 bg-obsidian-850 px-4 py-3 text-sm text-white placeholder-white/35 focus:border-emeraldGlow-400 focus:outline-none focus:ring-2 focus:ring-emeraldGlow-500/25"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-royal-300">
                <User className="h-3.5 w-3.5 text-royal-400" />
                Display Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your name"
                maxLength={60}
                required
                className="w-full rounded-2xl border border-white/10 bg-obsidian-850 px-4 py-3 text-sm text-white placeholder-white/35 focus:border-royal-400 focus:outline-none focus:ring-2 focus:ring-royal-500/25"
              />
              <p className="mt-1 text-right text-[10px] text-white/40">
                {displayName.length}/60
              </p>
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-royal-300">
                <FileText className="h-3.5 w-3.5 text-royal-300" />
                Description / Bio
              </label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Write something about yourself..."
                rows={2}
                maxLength={200}
                className="w-full resize-none rounded-2xl border border-white/10 bg-obsidian-850 px-4 py-3 text-sm text-white placeholder-white/35 focus:border-royal-400 focus:outline-none focus:ring-2 focus:ring-royal-500/25"
              />
              <p className="mt-1 text-right text-[10px] text-white/40">{bio.length}/200</p>
            </div>

            {localError && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-200"
              >
                {localError}
              </div>
            )}

            {savedNotice && (
              <div className="rounded-xl border border-emeraldGlow-500/40 bg-emeraldGlow-500/15 px-3.5 py-2 text-xs font-semibold text-emeraldGlow-400 text-center">
                {savedNotice}
              </div>
            )}

            <button
              type="submit"
              disabled={saving || uploadingPhoto}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-royal-600 via-royal-500 to-emeraldGlow-500 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-royal-700/30 transition hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-emeraldGlow-400 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving
                ? 'Saving...'
                : mode === 'onboarding'
                  ? 'Save & Start Chatting'
                  : 'Save Changes'}
            </button>
          </form>
        )}

        {mode === 'settings' && tab === 'appearance' && (
          <div className="space-y-5 animate-fade-in-up">
            {/* Live Preview */}
            <div className="rounded-2xl border border-royal-300/20 bg-obsidian-950 p-4 space-y-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-royal-300/75">
                Live Text Theme Preview
              </p>
              <div className="flex justify-start">
                <div
                  className={`px-3.5 py-2 max-w-[78%] shadow ${BUBBLE_RADIUS_CLASSES[preferences.bubbleStyle].in} ${previewTheme.inClass}`}
                >
                  <p className={FONT_SIZE_CLASSES[preferences.fontSize]}>
                    Hello! Loving this new theme ✨
                  </p>
                  <p className={`mt-0.5 text-[10px] ${previewTheme.inTimeClass}`}>9:41 PM</p>
                </div>
              </div>
              <div className="flex justify-end">
                <div
                  className={`px-3.5 py-2 max-w-[78%] shadow ${BUBBLE_RADIUS_CLASSES[preferences.bubbleStyle].out} ${previewTheme.outClass}`}
                >
                  <p className={FONT_SIZE_CLASSES[preferences.fontSize]}>
                    Looks awesome on Raabta!
                  </p>
                  <p className={`mt-0.5 text-[10px] text-right ${previewTheme.outTimeClass}`}>
                    9:42 PM
                  </p>
                </div>
              </div>
            </div>

            {/* Text Themes */}
            <div>
              <p className="mb-2 text-xs font-bold text-white">Message Text Theme</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {TEXT_THEMES.map((t) => {
                  const selected = preferences.textTheme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() =>
                        onPreferencesChange({ ...preferences, textTheme: t.id })
                      }
                      className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition ${
                        selected
                          ? 'border-emeraldGlow-400 bg-obsidian-800 ring-1 ring-emeraldGlow-400/50'
                          : 'border-white/10 bg-obsidian-850 hover:border-royal-300/40'
                      }`}
                    >
                      <span
                        className={`h-8 w-8 shrink-0 rounded-xl bg-gradient-to-br ${t.swatch} ring-1 ring-white/20`}
                      />
                      <span className="flex-1 text-xs font-semibold text-white">
                        {t.label}
                      </span>
                      {selected && <Check className="h-4 w-4 text-emeraldGlow-400" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Font Size */}
            <div>
              <p className="mb-2 text-xs font-bold text-white">Text Size</p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'sm', label: 'Small' },
                    { id: 'md', label: 'Normal' },
                    { id: 'lg', label: 'Large' },
                  ] as { id: FontSizeId; label: string }[]
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      onPreferencesChange({ ...preferences, fontSize: item.id })
                    }
                    className={`rounded-xl py-2.5 text-xs font-semibold transition ${
                      preferences.fontSize === item.id
                        ? 'bg-royal-600 text-white shadow-md shadow-royal-700/30'
                        : 'bg-obsidian-850 text-royal-300 border border-white/10 hover:bg-obsidian-800'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Bubble Style */}
            <div>
              <p className="mb-2 text-xs font-bold text-white">Bubble Shape</p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'rounded', label: 'Rounded' },
                    { id: 'sharp', label: 'Modern' },
                    { id: 'pill', label: 'Pill' },
                  ] as { id: BubbleStyleId; label: string }[]
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      onPreferencesChange({ ...preferences, bubbleStyle: item.id })
                    }
                    className={`rounded-xl py-2.5 text-xs font-semibold transition ${
                      preferences.bubbleStyle === item.id
                        ? 'bg-emeraldGlow-500 text-obsidian-950 font-bold shadow-md'
                        : 'bg-obsidian-850 text-royal-300 border border-white/10 hover:bg-obsidian-800'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Chat Wallpaper */}
            <div>
              <p className="mb-2 text-xs font-bold text-white">Chat Wallpaper</p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'aurora', label: 'Aurora Glow', cls: 'wp-aurora' },
                    { id: 'grid', label: 'Obsidian Grid', cls: 'wp-grid' },
                    { id: 'mist', label: 'Purple Mist', cls: 'wp-mist' },
                    { id: 'minimal', label: 'Pure Black', cls: 'wp-minimal' },
                  ] as { id: WallpaperId; label: string; cls: string }[]
                ).map((wp) => (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() =>
                      onPreferencesChange({ ...preferences, wallpaper: wp.id })
                    }
                    className={`relative overflow-hidden rounded-2xl border p-3.5 text-left transition ${wp.cls} ${
                      preferences.wallpaper === wp.id
                        ? 'border-emeraldGlow-400 ring-1 ring-emeraldGlow-400/50'
                        : 'border-white/15 hover:border-royal-300/45'
                    }`}
                  >
                    <span className="text-xs font-semibold text-white drop-shadow">
                      {wp.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {mode === 'settings' && tab === 'alerts' && (
          <div className="space-y-4 animate-fade-in-up">
            <div className="rounded-2xl border border-royal-300/20 bg-obsidian-850 p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-white">Message Notifications</p>
                <p className="text-xs text-royal-300/75">
                  Status:{' '}
                  <span
                    className={
                      notifPermission === 'granted'
                        ? 'text-emeraldGlow-400 font-semibold'
                        : 'text-amber-300 font-semibold'
                    }
                  >
                    {notifPermission === 'granted'
                      ? 'Enabled'
                      : notifPermission === 'denied'
                        ? 'Blocked in browser'
                        : notifPermission === 'unsupported'
                          ? 'In-app only'
                          : 'Not enabled yet'}
                  </span>
                </p>
              </div>
              {notifPermission !== 'granted' && notifPermission !== 'unsupported' && (
                <button
                  type="button"
                  onClick={handleRequestNotifications}
                  className="shrink-0 rounded-xl bg-emeraldGlow-500 px-3.5 py-2 text-xs font-bold text-obsidian-950 transition hover:bg-emeraldGlow-400"
                >
                  Enable
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() =>
                onPreferencesChange({
                  ...preferences,
                  soundEnabled: !preferences.soundEnabled,
                })
              }
              className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-obsidian-850 p-4 text-left transition hover:border-royal-300/35"
            >
              <div className="flex items-center gap-3">
                <Volume2 className="h-5 w-5 text-emeraldGlow-400" />
                <div>
                  <p className="text-sm font-semibold text-white">Notification Sound</p>
                  <p className="text-xs text-royal-300/70">
                    Play a soft chime when messages arrive
                  </p>
                </div>
              </div>
              <span
                className={`h-6 w-11 rounded-full p-0.5 transition ${
                  preferences.soundEnabled ? 'bg-emeraldGlow-500' : 'bg-obsidian-700'
                }`}
              >
                <span
                  className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    preferences.soundEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                onPreferencesChange({
                  ...preferences,
                  showPreview: !preferences.showPreview,
                })
              }
              className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-obsidian-850 p-4 text-left transition hover:border-royal-300/35"
            >
              <div className="flex items-center gap-3">
                <Bell className="h-5 w-5 text-royal-300" />
                <div>
                  <p className="text-sm font-semibold text-white">Show Message Preview</p>
                  <p className="text-xs text-royal-300/70">
                    Display message text inside alert popups
                  </p>
                </div>
              </div>
              <span
                className={`h-6 w-11 rounded-full p-0.5 transition ${
                  preferences.showPreview ? 'bg-royal-600' : 'bg-obsidian-700'
                }`}
              >
                <span
                  className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    preferences.showPreview ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>

            <button
              type="button"
              onClick={handleTestNotification}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-emeraldGlow-500/40 bg-emeraldGlow-500/15 px-4 py-3 text-xs font-bold text-emeraldGlow-400 transition hover:bg-emeraldGlow-500 hover:text-obsidian-950"
            >
              <Bell className="h-4 w-4" />
              Send Test Notification
            </button>
          </div>
        )}

        {mode === 'settings' && tab === 'account' && (
          <div className="space-y-3 animate-fade-in-up">
            {/* Free 4-Digit Security PIN Lock */}
            <div className="rounded-2xl border border-emeraldGlow-500/30 bg-obsidian-850 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-emeraldGlow-400" />
                  <p className="text-xs font-bold text-white">App Security PIN Lock</p>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    hasPin
                      ? 'bg-emeraldGlow-500/20 text-emeraldGlow-400'
                      : 'bg-white/10 text-white/60'
                  }`}
                >
                  {hasPin ? 'Active' : 'Off'}
                </span>
              </div>
              <p className="text-[11px] text-royal-300/75 leading-relaxed">
                Protect your chats on this device with a 4-digit PIN whenever you reopen Raabta.
              </p>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder={hasPin ? 'New 4-digit PIN' : '4-digit PIN'}
                  className="rounded-xl border border-white/10 bg-obsidian-900 px-3 py-2 text-center text-sm tracking-widest text-white placeholder-white/35 focus:border-emeraldGlow-400 focus:outline-none"
                />
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={pinConfirm}
                  onChange={(e) => setPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="Confirm PIN"
                  className="rounded-xl border border-white/10 bg-obsidian-900 px-3 py-2 text-center text-sm tracking-widest text-white placeholder-white/35 focus:border-emeraldGlow-400 focus:outline-none"
                />
              </div>

              {pinError && (
                <p role="alert" className="text-[11px] font-semibold text-red-300">
                  {pinError}
                </p>
              )}
              {pinMsg && (
                <p className="text-[11px] font-semibold text-emeraldGlow-400">{pinMsg}</p>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleSavePin()}
                  className="flex-1 rounded-xl bg-gradient-to-r from-emeraldGlow-500 to-royal-600 px-3 py-2 text-xs font-bold text-white transition hover:brightness-110"
                >
                  {hasPin ? 'Update PIN' : 'Enable PIN'}
                </button>
                {hasPin && onLockNow && (
                  <button
                    type="button"
                    onClick={onLockNow}
                    className="rounded-xl border border-royal-400/40 bg-royal-600/20 px-3 py-2 text-xs font-semibold text-royal-300 hover:bg-royal-600 hover:text-white"
                  >
                    Lock Now
                  </button>
                )}
                {hasPin && (
                  <button
                    type="button"
                    onClick={handleRemovePin}
                    className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/20"
                  >
                    Turn Off
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-obsidian-850 p-4 space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-royal-300/75">
                Signed In Account
              </p>
              <p className="text-sm font-bold text-white">{displayName}</p>
              {userEmail && <p className="text-xs text-royal-300/80">{userEmail}</p>}
              <p className="text-[11px] text-emeraldGlow-400">
                Stay signed in is active on this device
              </p>
            </div>

            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-royal-400/40 bg-royal-600/20 px-4 py-3 text-xs font-bold text-royal-300 transition hover:bg-royal-600 hover:text-white"
            >
              <Download className="h-4 w-4" />
              About &amp; Download Website
            </a>

            <a
              href="/download/Raabta.apk"
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-emeraldGlow-500/40 bg-emeraldGlow-500/15 px-4 py-3 text-xs font-bold text-emeraldGlow-400 transition hover:bg-emeraldGlow-500 hover:text-obsidian-950"
            >
              <Download className="h-4 w-4" />
              Download Android (.APK)
            </a>

            <a
              href="/download/Raabta.ipa"
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-xs font-bold text-white transition hover:bg-white hover:text-obsidian-950"
            >
              <Download className="h-4 w-4" />
              Download iPhone (.IPA)
            </a>

            <button
              type="button"
              onClick={() => onPreferencesChange({ ...DEFAULT_PREFERENCES })}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-obsidian-850 px-4 py-3 text-xs font-semibold text-royal-300 transition hover:bg-obsidian-800 hover:text-white"
            >
              <RotateCcw className="h-4 w-4" />
              Reset Theme & Appearance Defaults
            </button>

            <div className="rounded-2xl border border-white/5 bg-obsidian-950/70 px-4 py-3 text-center">
              <p className="text-xs font-bold text-white">Raabta</p>
              <p className="text-[10px] text-white/45 mt-0.5">
                Global private messaging &amp; Status
              </p>
            </div>

            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs font-bold text-red-300 transition hover:bg-red-500/20"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            )}
          </div>
        )}

        {mode === 'onboarding' && onSignOut && (
          <button
            type="button"
            onClick={onSignOut}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-obsidian-850 px-4 py-2.5 text-xs font-semibold text-white/75 transition hover:border-red-400/40 hover:bg-red-500/10 hover:text-red-300"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        )}
      </div>
    </div>
  );

  if (mode === 'onboarding') {
    return (
      <div className="relative h-full w-full overflow-y-auto bg-obsidian-950 flex items-center justify-center p-4">
        <div className="pointer-events-none fixed inset-0 overflow-hidden">
          <div className="absolute -top-32 left-10 h-96 w-96 rounded-full bg-royal-600/28 blur-[110px] animate-orb" />
          <div className="absolute bottom-0 right-10 h-96 w-96 rounded-full bg-emeraldGlow-500/22 blur-[110px] animate-orb" />
        </div>
        {card}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      {card}
    </div>
  );
}
