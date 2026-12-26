import { useState } from 'react';
import { Globe, Phone, Search, UserPlus, X } from 'lucide-react';
import { COUNTRY_CODES } from '../statusHelpers';
import { formatPhoneDisplay, isValidPhoneInput } from '../firebase';

interface AddContactModalProps {
  onAddContact: (phone: string) => Promise<void>;
  onClose: () => void;
}

export function AddContactModal({ onAddContact, onClose }: AddContactModalProps) {
  const [countryDial, setCountryDial] = useState('+92');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    const trimmed = phone.trim();
    const combined = trimmed.startsWith('+')
      ? trimmed
      : `${countryDial}${trimmed.replace(/^0+/, '')}`;
    const formatted = formatPhoneDisplay(combined);
    if (!isValidPhoneInput(formatted)) {
      setLocalError('Please enter a valid phone number (7 to 15 digits).');
      return;
    }

    setLoading(true);
    try {
      await onAddContact(formatted);
      onClose();
    } catch (err: unknown) {
      setLocalError(
        err instanceof Error ? err.message : 'Unable to add this contact right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-sm rounded-3xl border border-emeraldGlow-500/25 bg-obsidian-900/95 backdrop-blur-2xl p-6 shadow-2xl shadow-black/80 animate-modal-spring">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close add contact"
          className="absolute right-4 top-4 rounded-xl p-2 text-royal-300/75 transition hover:bg-obsidian-800 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emeraldGlow-500/20 text-emeraldGlow-400 ring-1 ring-emeraldGlow-500/40">
            <UserPlus className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Add New Contact</h2>
            <p className="text-xs text-emeraldGlow-400 flex items-center gap-1">
              <Globe className="h-3 w-3" />
              All countries supported worldwide
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-royal-300">
              <Phone className="h-3.5 w-3.5 text-emeraldGlow-400" />
              Country &amp; Phone Number
            </label>
            <div className="flex gap-2">
              <select
                value={countryDial}
                onChange={(e) => setCountryDial(e.target.value)}
                aria-label="Country code"
                className="w-28 shrink-0 rounded-2xl border border-white/10 bg-obsidian-850 px-2.5 py-3 text-xs font-semibold text-white focus:border-emeraldGlow-400 focus:outline-none"
              >
                {COUNTRY_CODES.map((c) => (
                  <option key={c.iso} value={c.dial} className="bg-obsidian-900">
                    {c.iso} {c.dial}
                  </option>
                ))}
              </select>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="300 1234567"
                maxLength={24}
                autoFocus
                required
                className="min-w-0 flex-1 rounded-2xl border border-white/10 bg-obsidian-850 px-4 py-3 text-sm text-white placeholder-white/35 focus:border-emeraldGlow-400 focus:outline-none focus:ring-2 focus:ring-emeraldGlow-500/25"
              />
            </div>
            <p className="mt-1.5 text-[11px] text-white/45">
              Or type a full international number starting with <span className="text-royal-300">+</span> (e.g. +1, +44, +971, +92).
            </p>
          </div>

          {localError && (
            <div
              role="alert"
              className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-200"
            >
              {localError}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emeraldGlow-500 to-royal-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-emeraldGlow-600/20 transition hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-emeraldGlow-400 disabled:opacity-60"
          >
            <Search className="h-4 w-4" />
            {loading ? 'Searching...' : 'Add & Start Chat'}
          </button>
        </form>
      </div>
    </div>
  );
}
