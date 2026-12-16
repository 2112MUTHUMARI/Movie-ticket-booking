import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { CheckCircle2, Heart, LogOut, Mail, Save, Ticket, User as UserIcon } from 'lucide-react';
import { updateCustomerProfile } from '../services/cinemaService';
import type { UserAccount } from '../types';

interface ProfilePageProps {
  currentUser: User | null;
  account: UserAccount | null;
  onAccountUpdated: (updated: UserAccount) => void;
  onRequireAuth: () => void;
  onOpenBookings: () => void;
  onOpenWishlist: () => void;
  onSignOut: () => Promise<void>;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  currentUser,
  account,
  onAccountUpdated,
  onRequireAuth,
  onOpenBookings,
  onOpenWishlist,
  onSignOut,
}) => {
  const [displayName, setDisplayName] = useState(
    account?.displayName || currentUser?.displayName || ''
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(account?.displayName || currentUser?.displayName || '');
    setSavedNotice(false);
    setError(null);
  }, [currentUser?.uid, account?.displayName, currentUser?.displayName]);

  if (!currentUser) {
    return (
      <div className="max-w-lg mx-auto bg-[#0C1322] border border-slate-800 rounded-2xl p-8 text-center space-y-5">
        <div className="w-12 h-12 rounded-xl bg-red-600/15 border border-red-500/30 text-red-400 flex items-center justify-center mx-auto">
          <UserIcon className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">Your Customer Profile</h1>
          <p className="mt-2 text-sm text-slate-400">
            Sign in or register to manage your profile, saved movies, and booking history.
          </p>
        </div>
        <button
          type="button"
          onClick={onRequireAuth}
          className="px-6 py-3 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
        >
          Sign In / Register
        </button>
      </div>
    );
  }

  const initials = (account?.displayName || currentUser.displayName || currentUser.email || 'M')
    .trim()
    .charAt(0)
    .toUpperCase();
  const wishlistCount = account?.wishlistIds?.length ?? 0;

  async function handleSaveProfile(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!currentUser) return;
    setError(null);
    setSavedNotice(false);
    setSaving(true);
    try {
      const updated = await updateCustomerProfile(currentUser.uid, displayName);
      onAccountUpdated(updated);
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">My Profile</h1>
        <p className="mt-1 text-sm text-slate-400">
          Manage your customer account details and quick shortcuts.
        </p>
      </div>

      <div className="bg-[#0C1322] border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
          <div className="flex items-center gap-4">
            {currentUser.photoURL ? (
              <img
                src={currentUser.photoURL}
                alt={account?.displayName || 'Customer avatar'}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-2xl object-cover border border-slate-700"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-red-600/20 border border-red-500/40 text-red-400 flex items-center justify-center text-2xl font-bold">
                {initials}
              </div>
            )}
            <div>
              <h2 className="text-xl font-bold text-white">
                {account?.displayName || currentUser.displayName || 'Movie Buff'}
              </h2>
              <p className="text-sm text-slate-400 flex items-center gap-1.5 mt-0.5">
                <Mail className="w-3.5 h-3.5 text-slate-500" />
                <span>{currentUser.email}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg transition-colors self-start sm:self-center cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>

        <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-950/60 border border-red-800/70 text-xs text-red-200">
              {error}
            </div>
          )}
          {savedNotice && (
            <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-700/60 text-xs text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Profile updated successfully.</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                maxLength={80}
                className="w-full px-3.5 py-2.5 bg-[#070B14] border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-red-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                value={currentUser.email || ''}
                disabled
                className="w-full px-3.5 py-2.5 bg-[#070B14]/60 border border-slate-800/70 rounded-xl text-sm text-slate-400 cursor-not-allowed"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={onOpenBookings}
          className="bg-[#0C1322] hover:border-red-500/50 border border-slate-800 rounded-2xl p-5 text-left transition-colors cursor-pointer flex items-center justify-between"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-white font-semibold text-sm">
              <Ticket className="w-4 h-4 text-red-400" />
              <span>My Bookings & History</span>
            </div>
            <p className="text-xs text-slate-400">
              View digital QR tickets, upcoming shows, and past bookings.
            </p>
          </div>
          <span className="text-xs font-semibold text-red-400">Open →</span>
        </button>

        <button
          type="button"
          onClick={onOpenWishlist}
          className="bg-[#0C1322] hover:border-red-500/50 border border-slate-800 rounded-2xl p-5 text-left transition-colors cursor-pointer flex items-center justify-between"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-white font-semibold text-sm">
              <Heart className="w-4 h-4 text-red-400" />
              <span>Saved Wishlist ({wishlistCount})</span>
            </div>
            <p className="text-xs text-slate-400">
              Quick access to Tamil movies you want to watch next.
            </p>
          </div>
          <span className="text-xs font-semibold text-red-400">View →</span>
        </button>
      </div>
    </div>
  );
};
