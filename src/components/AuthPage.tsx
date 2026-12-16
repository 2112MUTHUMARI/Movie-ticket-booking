import React, { useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  fetchSignInMethodsForEmail,
  GoogleAuthProvider,
  linkWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  updateProfile,
  type AuthCredential,
  type User,
} from 'firebase/auth';
import { ArrowLeft, Film, Lock, Mail, User as UserIcon } from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import { syncUserAccount } from '../services/cinemaService';

interface AuthPageProps {
  initialMode?: 'login' | 'register';
  redirectNotice?: string | null;
  externalError?: string | null;
  onBeforeRedirect?: () => void;
  onAuthSuccess: (user: User) => void;
  onCancel: () => void;
}

export function formatAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';

  switch (code) {
    case 'auth/unauthorized-domain':
      return `Domain "${host}" is not authorized for Firebase Authentication. Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains.`;
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Switch to Sign In to continue.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/operation-not-allowed':
      return 'This sign-in provider is not enabled yet. Enable Google and Email/Password under Firebase Console → Authentication → Sign-in method.';
    case 'auth/admin-restricted-operation':
      return 'Sign-up is restricted by project policy. Enable customer sign-in providers in Firebase Console.';
    case 'auth/user-disabled':
      return 'This account has been disabled in Firebase Authentication.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Redirecting to Google Sign-In...';
    case 'auth/web-storage-unsupported':
      return 'Browser storage is restricted for popups. Switching to full-page Google Redirect...';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing sign-in. Try again or use Google Redirect below.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in window was already open. Please try again.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using Email & Password. Sign in with your password below once to link Google automatically.';
    case 'auth/network-request-failed':
      return 'Network error while contacting Firebase Authentication. Please check your internet connection and try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/internal-error':
      return `Authentication encountered a configuration or browser error on "${host}". Try Google Redirect below or verify your Authorized domains in Firebase Console.`;
    default: {
      if (err instanceof Error) {
        if (err.message.includes('Missing or insufficient permissions')) {
          return 'Signed in with Firebase Auth, but saving your customer profile in Firestore was denied by security rules. Please verify deployed firestore.rules.';
        }
        return err.message;
      }
      return 'Authentication failed. Please try again.';
    }
  }
}

export const AuthPage: React.FC<AuthPageProps> = ({
  initialMode = 'login',
  redirectNotice,
  externalError,
  onBeforeRedirect,
  onAuthSuccess,
  onCancel,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(externalError || null);
  const [pendingGoogleCred, setPendingGoogleCred] = useState<AuthCredential | null>(null);
  const [pendingConflictEmail, setPendingConflictEmail] = useState<string | null>(null);

  useEffect(() => {
    if (externalError) {
      setError(externalError);
    }
  }, [externalError]);

  async function handleEmailSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setError(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter your email and password.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'register') {
        const cleanName = fullName.trim();
        if (!cleanName) {
          setError('Please enter your full name.');
          setSubmitting(false);
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        await updateProfile(cred.user, { displayName: cleanName.slice(0, 80) });
        await syncUserAccount(cred.user);
        setPendingGoogleCred(null);
        setPendingConflictEmail(null);
        onAuthSuccess(cred.user);
      } else {
        const cred = await signInWithEmailAndPassword(auth, trimmedEmail, password);
        if (
          pendingGoogleCred &&
          pendingConflictEmail &&
          trimmedEmail.toLowerCase() === pendingConflictEmail.toLowerCase()
        ) {
          await linkWithCredential(cred.user, pendingGoogleCred).catch(() => undefined);
        }
        await syncUserAccount(cred.user);
        setPendingGoogleCred(null);
        setPendingConflictEmail(null);
        onAuthSuccess(cred.user);
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function startGoogleRedirect(): Promise<void> {
    setError(null);
    setGoogleBusy(true);
    try {
      onBeforeRedirect?.();
      await signInWithRedirect(auth, googleProvider);
    } catch (err) {
      setError(formatAuthError(err));
      setGoogleBusy(false);
    }
  }

  async function handleGoogleLogin(): Promise<void> {
    setError(null);
    setGoogleBusy(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await syncUserAccount(cred.user);
      setPendingGoogleCred(null);
      setPendingConflictEmail(null);
      onAuthSuccess(cred.user);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';

      if (code === 'auth/popup-blocked' || code === 'auth/web-storage-unsupported') {
        await startGoogleRedirect();
        return;
      }

      if (code === 'auth/account-exists-with-different-credential') {
        const googleCred = GoogleAuthProvider.credentialFromError(
          err as Parameters<typeof GoogleAuthProvider.credentialFromError>[0]
        );
        const conflictEmail =
          typeof err === 'object' &&
          err !== null &&
          'customData' in err &&
          typeof (err as { customData?: { email?: unknown } }).customData?.email === 'string'
            ? String((err as { customData?: { email?: unknown } }).customData?.email)
            : '';

        if (googleCred && conflictEmail) {
          setPendingGoogleCred(googleCred);
          setPendingConflictEmail(conflictEmail);
          setEmail(conflictEmail);
          setMode('login');
          try {
            const methods = await fetchSignInMethodsForEmail(auth, conflictEmail);
            if (methods.includes('password') || methods.length === 0) {
              setError(
                `An account for ${conflictEmail} already exists with Email & Password. Sign in with your password below once to link your Google account automatically.`
              );
              return;
            }
          } catch {
            // Fall back to default helpful conflict message below
          }
        }
      }

      setError(formatAuthError(err));
    } finally {
      setGoogleBusy(false);
    }
  }

  const activeError = error || externalError;

  return (
    <div className="max-w-md mx-auto py-4 space-y-6">
      <button
        type="button"
        onClick={onCancel}
        className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Movies</span>
      </button>

      <div className="bg-[#0C1322] border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6 shadow-2xl shadow-black/40">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-red-600/15 border border-red-500/30 text-red-400 flex items-center justify-center mx-auto">
            <Film className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-white">
            {mode === 'login' ? 'Sign In to Book Tickets' : 'Create Customer Account'}
          </h1>
          <p className="text-sm text-slate-400">
            {redirectNotice ||
              'Access your digital QR tickets, wishlist movies, and book seats instantly.'}
          </p>
        </div>

        <div className="grid grid-cols-2 p-1 bg-[#070B14] border border-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'login' ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === 'register' ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Register
          </button>
        </div>

        {activeError && (
          <div className="p-3.5 rounded-xl bg-red-950/60 border border-red-800/70 text-xs text-red-200 leading-relaxed">
            {activeError}
          </div>
        )}

        <div className="space-y-2">
          <button
            type="button"
            disabled={googleBusy || submitting}
            onClick={() => void handleGoogleLogin()}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 bg-white hover:bg-slate-100 disabled:opacity-50 text-slate-900 text-sm font-semibold rounded-xl transition-colors cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 5c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.79 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.91 6.16-4.91z"
              />
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
            </svg>
            <span>{googleBusy ? 'Connecting to Google...' : 'Continue with Google'}</span>
          </button>

          <button
            type="button"
            disabled={googleBusy || submitting}
            onClick={() => void startGoogleRedirect()}
            className="w-full text-center text-[11px] text-slate-400 hover:text-slate-200 underline underline-offset-2 py-1 disabled:opacity-50 cursor-pointer"
          >
            Popup blocked or on mobile? Sign in with Google Redirect
          </button>
        </div>

        <div className="relative flex items-center justify-center">
          <div className="border-t border-slate-800 w-full" />
          <span className="px-3 bg-[#0C1322] text-[11px] uppercase tracking-wider text-slate-500 whitespace-nowrap">
            or with email
          </span>
          <div className="border-t border-slate-800 w-full" />
        </div>

        <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  maxLength={80}
                  placeholder="Arjun Kumar"
                  className="w-full pl-10 pr-4 py-2.5 bg-[#070B14] border border-slate-800 rounded-xl text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-red-500"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                maxLength={160}
                placeholder="you@example.com"
                className="w-full pl-10 pr-4 py-2.5 bg-[#070B14] border border-slate-800 rounded-xl text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-red-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter your password'}
                className="w-full pl-10 pr-4 py-2.5 bg-[#070B14] border border-slate-800 rounded-xl text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-red-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || googleBusy}
            className="w-full py-3 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
          >
            {submitting
              ? mode === 'login'
                ? 'Signing In...'
                : 'Creating Account...'
              : mode === 'login'
              ? pendingGoogleCred
                ? 'Sign In & Link Google'
                : 'Sign In'
              : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
};
