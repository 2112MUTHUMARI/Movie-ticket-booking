import { useCallback, useEffect, useRef, useState } from 'react';
import { getRedirectResult, onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  CheckCircle2,
  ChevronDown,
  Film,
  Heart,
  LogOut,
  Menu,
  Ticket,
  User as UserIcon,
  X,
} from 'lucide-react';
import { AuthPage, formatAuthError } from './components/AuthPage';
import { BookingConfirmationPage } from './components/BookingConfirmationPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomePage } from './components/HomePage';
import { MovieShowtimesPage } from './components/MovieShowtimesPage';
import { MyBookingsPage } from './components/MyBookingsPage';
import { ProfilePage } from './components/ProfilePage';
import { SeatSelectionPage } from './components/SeatSelectionPage';
import { WishlistPage } from './components/WishlistPage';
import { auth } from './firebase';
import {
  ensureCatalogSeededInFirestore,
  loadPublicCatalog,
  rollForwardExpiredDemoShows,
  syncUserAccount,
  toggleWishlistMovie,
} from './services/cinemaService';
import type { AppRoute, Booking, Cinema, Movie, Show, UserAccount } from './types';

const AUTH_RETURN_STATE_KEY = 'mtb_auth_return_state';

interface StoredReturnState {
  route: AppRoute;
  movieId: string | null;
  showId: string | null;
  seats: number[];
}

function StorefrontApp() {
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);

  const [route, setRoute] = useState<AppRoute>('home');
  const [returnRouteAfterAuth, setReturnRouteAfterAuth] = useState<AppRoute>('home');
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [authRedirectError, setAuthRedirectError] = useState<string | null>(null);

  const [movies, setMovies] = useState<Movie[]>([]);
  const [cinemas, setCinemas] = useState<Cinema[]>([]);
  const [shows, setShows] = useState<Show[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [selectedMovieId, setSelectedMovieId] = useState<string | null>(null);
  const [selectedShow, setSelectedShow] = useState<Show | null>(null);
  const [pendingRestoreShowId, setPendingRestoreShowId] = useState<string | null>(null);
  const [pendingSeats, setPendingSeats] = useState<number[]>([]);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const profileDropdownRef = useRef<HTMLDivElement>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 5000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent): void {
      if (
        profileDropdownRef.current &&
        !profileDropdownRef.current.contains(e.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const refreshCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    setCatalogError(null);
    try {
      const data = await loadPublicCatalog();
      setMovies(data.movies);
      setCinemas(data.cinemas);
      setShows(data.shows);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Unable to load movies right now.');
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  // Handle Google Redirect Sign-In fallback (when popup is blocked on Vercel/mobile)
  useEffect(() => {
    let active = true;
    getRedirectResult(auth)
      .then((result) => {
        if (!active || !result) return;
        const raw = sessionStorage.getItem(AUTH_RETURN_STATE_KEY);
        if (raw) {
          sessionStorage.removeItem(AUTH_RETURN_STATE_KEY);
          try {
            const parsed = JSON.parse(raw) as StoredReturnState;
            const targetRoute = parsed.route && parsed.route !== 'auth' ? parsed.route : 'home';
            if (parsed.movieId) setSelectedMovieId(parsed.movieId);
            if (Array.isArray(parsed.seats)) setPendingSeats(parsed.seats);
            if (parsed.showId) {
              setPendingRestoreShowId(parsed.showId);
            }
            setReturnRouteAfterAuth(targetRoute);
            setRoute(targetRoute);
          } catch {
            setRoute('home');
          }
        }
        showToast(
          `Welcome, ${result.user.displayName || result.user.email?.split('@')[0] || 'Movie Buff'}!`
        );
      })
      .catch((err) => {
        if (!active) return;
        setAuthRedirectError(formatAuthError(err));
        setRoute('auth');
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  // Resolve selectedShow once catalog shows finish loading after redirect return
  useEffect(() => {
    if (!pendingRestoreShowId || shows.length === 0) return;
    const match = shows.find((s) => s.id === pendingRestoreShowId);
    if (match) {
      setSelectedShow(match);
    }
    setPendingRestoreShowId(null);
  }, [pendingRestoreShowId, shows]);

  const previousUidRef = useRef<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      const nextUid = user?.uid || null;
      if (previousUidRef.current && previousUidRef.current !== nextUid) {
        setConfirmedBooking(null);
        setPendingSeats([]);
      }
      previousUidRef.current = nextUid;

      setCurrentUser(user);
      setAuthReady(true);
      if (user) {
        setAuthRedirectError(null);
        try {
          const account = await syncUserAccount(user);
          setUserAccount(account);
          const seeded = await ensureCatalogSeededInFirestore(user.uid);
          if (seeded) {
            await refreshCatalog();
          }
        } catch (err) {
          console.warn('Account sync notice:', err);
        }
      } else {
        setUserAccount(null);
      }
    });
    return unsubscribe;
  }, [refreshCatalog]);

  // Ensure demo schedule never becomes completely expired in Firestore
  useEffect(() => {
    if (!currentUser || loadingCatalog || shows.length === 0) return;
    const nowMs = Date.now();
    if (shows.some((s) => s.showDateTime.toMillis() > nowMs)) return;

    void rollForwardExpiredDemoShows(currentUser.uid, shows).then((rolled) => {
      if (rolled) {
        void refreshCatalog();
      }
    });
  }, [currentUser, loadingCatalog, shows, refreshCatalog]);

  // Ensure authenticated users on the auth route redirect automatically
  useEffect(() => {
    if (authReady && currentUser && route === 'auth') {
      setRoute(returnRouteAfterAuth && returnRouteAfterAuth !== 'auth' ? returnRouteAfterAuth : 'home');
    }
  }, [authReady, currentUser, route, returnRouteAfterAuth]);

  function navigateTo(target: AppRoute): void {
    setProfileMenuOpen(false);
    setMobileMenuOpen(false);
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openAuthScreen(returnTo: AppRoute = 'home', notice?: string): void {
    setReturnRouteAfterAuth(returnTo);
    setAuthNotice(notice || null);
    setAuthRedirectError(null);
    navigateTo('auth');
  }

  function persistReturnStateBeforeRedirect(): void {
    const payload: StoredReturnState = {
      route: returnRouteAfterAuth,
      movieId: selectedMovieId,
      showId: selectedShow?.id || null,
      seats: pendingSeats,
    };
    sessionStorage.setItem(AUTH_RETURN_STATE_KEY, JSON.stringify(payload));
  }

  async function handleSignOut(): Promise<void> {
    await signOut(auth);
    setCurrentUser(null);
    setUserAccount(null);
    setConfirmedBooking(null);
    setPendingSeats([]);
    setProfileMenuOpen(false);
    setMobileMenuOpen(false);
    showToast('Signed out successfully.');
    if (route === 'profile' || route === 'wishlist' || route === 'confirmation') {
      navigateTo('home');
    }
  }

  async function handleToggleWishlist(movieId: string): Promise<void> {
    if (!currentUser) {
      openAuthScreen(route, 'Sign in or create an account to save movies to your wishlist.');
      return;
    }
    const currentList = userAccount?.wishlistIds || [];
    const exists = currentList.includes(movieId);
    const optimistic = exists
      ? currentList.filter((id) => id !== movieId)
      : [...currentList, movieId];

    setUserAccount((prev) => (prev ? { ...prev, wishlistIds: optimistic } : prev));
    try {
      const saved = await toggleWishlistMovie(currentUser.uid, movieId, currentList);
      setUserAccount((prev) => (prev ? { ...prev, wishlistIds: saved } : prev));
      showToast(exists ? 'Removed from wishlist.' : 'Saved to your wishlist.');
    } catch {
      setUserAccount((prev) => (prev ? { ...prev, wishlistIds: currentList } : prev));
    }
  }

  const selectedMovie = movies.find((m) => m.id === selectedMovieId) || null;
  const wishlistIds = userAccount?.wishlistIds || [];
  const displayName =
    userAccount?.displayName ||
    currentUser?.displayName ||
    currentUser?.email?.split('@')[0] ||
    'User';
  const avatarInitial = displayName.trim().charAt(0).toUpperCase();

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-50 flex flex-col">
      {/* Responsive Navigation Bar */}
      <header className="sticky top-0 z-40 bg-[#070B14]/95 backdrop-blur border-b border-slate-800/80 print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="inline-flex items-center gap-2.5 text-base sm:text-lg font-extrabold tracking-tight text-white hover:text-red-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="w-8 h-8 rounded-lg bg-red-600 text-white flex items-center justify-center shrink-0">
              <Film className="w-4 h-4" />
            </span>
            <span>MOVIE TICKET BOOKING</span>
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <button
              type="button"
              onClick={() => navigateTo('home')}
              className={`hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                route === 'home' || route === 'movie' || route === 'seats'
                  ? 'text-white underline'
                  : ''
              }`}
            >
              Movies
            </button>
            <button
              type="button"
              onClick={() => navigateTo('my-bookings')}
              className={`hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                route === 'my-bookings' || route === 'confirmation' ? 'text-white underline' : ''
              }`}
            >
              My Bookings
            </button>
            <button
              type="button"
              onClick={() => navigateTo('wishlist')}
              className={`inline-flex items-center gap-1.5 hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                route === 'wishlist' ? 'text-white underline' : ''
              }`}
            >
              <span>Wishlist</span>
              {wishlistIds.length > 0 && (
                <span className="font-mono text-xs text-red-400 tabular-nums">
                  ({wishlistIds.length})
                </span>
              )}
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {!authReady ? (
              <span className="text-xs text-slate-500">...</span>
            ) : currentUser ? (
              <div ref={profileDropdownRef} className="relative">
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((prev) => !prev)}
                  className="inline-flex items-center gap-2.5 pl-1.5 pr-3 py-1.5 bg-[#0C1322] hover:bg-slate-800 border border-slate-800 rounded-xl text-xs font-medium text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  {currentUser.photoURL ? (
                    <img
                      src={currentUser.photoURL}
                      alt={displayName}
                      referrerPolicy="no-referrer"
                      className="w-6 h-6 rounded-lg object-cover"
                    />
                  ) : (
                    <span className="w-6 h-6 rounded-lg bg-red-600 text-white flex items-center justify-center text-xs font-bold">
                      {avatarInitial}
                    </span>
                  )}
                  <span className="hidden sm:inline max-w-[120px] truncate">{displayName}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {profileMenuOpen && (
                  <div className="absolute right-0 mt-2 w-60 bg-[#0C1322] border border-slate-800 rounded-xl shadow-2xl overflow-hidden z-50">
                    <div className="px-4 py-3 border-b border-slate-800 bg-[#070B14]">
                      <p className="text-sm font-semibold text-white truncate">{displayName}</p>
                      <p className="text-xs text-slate-400 truncate">{currentUser.email}</p>
                    </div>
                    <div className="py-1.5 text-xs">
                      <button
                        type="button"
                        onClick={() => navigateTo('profile')}
                        className="w-full px-4 py-2.5 flex items-center gap-2.5 text-slate-200 hover:bg-slate-800/80 hover:text-white text-left cursor-pointer"
                      >
                        <UserIcon className="w-4 h-4 text-slate-400" />
                        <span>My Profile</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateTo('my-bookings')}
                        className="w-full px-4 py-2.5 flex items-center gap-2.5 text-slate-200 hover:bg-slate-800/80 hover:text-white text-left cursor-pointer"
                      >
                        <Ticket className="w-4 h-4 text-slate-400" />
                        <span>My Bookings</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateTo('wishlist')}
                        className="w-full px-4 py-2.5 flex items-center gap-2.5 text-slate-200 hover:bg-slate-800/80 hover:text-white text-left cursor-pointer"
                      >
                        <Heart className="w-4 h-4 text-slate-400" />
                        <span>Wishlist ({wishlistIds.length})</span>
                      </button>
                    </div>
                    <div className="border-t border-slate-800 py-1.5 text-xs">
                      <button
                        type="button"
                        onClick={() => void handleSignOut()}
                        className="w-full px-4 py-2.5 flex items-center gap-2.5 text-red-300 hover:bg-red-950/50 hover:text-red-200 text-left cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openAuthScreen('home')}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign In
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 rounded-lg bg-[#0C1322] border border-slate-800 text-slate-300 hover:text-white cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-800 bg-[#0C1322] px-4 py-3 space-y-2 text-sm">
            <button
              type="button"
              onClick={() => navigateTo('home')}
              className="block w-full text-left py-2 text-slate-200 hover:text-white cursor-pointer"
            >
              Movies
            </button>
            <button
              type="button"
              onClick={() => navigateTo('my-bookings')}
              className="block w-full text-left py-2 text-slate-200 hover:text-white cursor-pointer"
            >
              My Bookings
            </button>
            <button
              type="button"
              onClick={() => navigateTo('wishlist')}
              className="block w-full text-left py-2 text-slate-200 hover:text-white cursor-pointer"
            >
              Wishlist ({wishlistIds.length})
            </button>
            {currentUser && (
              <button
                type="button"
                onClick={() => navigateTo('profile')}
                className="block w-full text-left py-2 text-slate-200 hover:text-white cursor-pointer"
              >
                My Profile
              </button>
            )}
          </div>
        )}
      </header>

      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm bg-[#0C1322] border border-emerald-500/60 text-white px-4 py-3.5 rounded-xl shadow-2xl flex items-start gap-3 print:hidden">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm leading-relaxed flex-1">{toastMessage}</p>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {catalogError && (
          <div className="mb-6 p-4 rounded-xl bg-red-950/60 border border-red-800/70 text-sm text-red-200 flex items-center justify-between gap-4">
            <span>{catalogError}</span>
            <button
              type="button"
              onClick={() => void refreshCatalog()}
              className="text-xs underline whitespace-nowrap cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {route === 'home' && (
          <HomePage
            movies={movies}
            cinemas={cinemas}
            shows={shows}
            loading={loadingCatalog}
            wishlistIds={wishlistIds}
            onToggleWishlist={(movieId) => void handleToggleWishlist(movieId)}
            onSelectMovie={(movieId) => {
              setSelectedMovieId(movieId);
              navigateTo('movie');
            }}
          />
        )}

        {route === 'movie' && selectedMovie && (
          <MovieShowtimesPage
            movie={selectedMovie}
            shows={shows}
            isWishlisted={wishlistIds.includes(selectedMovie.id)}
            onToggleWishlist={(movieId) => void handleToggleWishlist(movieId)}
            onBack={() => navigateTo('home')}
            onSelectShow={(show) => {
              setSelectedShow(show);
              setPendingSeats([]);
              navigateTo('seats');
            }}
          />
        )}

        {route === 'seats' && (!selectedMovie || !selectedShow) && (pendingRestoreShowId || loadingCatalog) && (
          <div className="bg-[#0C1322] border border-slate-800 rounded-2xl p-12 text-center text-sm text-slate-400">
            Restoring your selected showtime...
          </div>
        )}

        {route === 'seats' && selectedMovie && selectedShow && (
          <SeatSelectionPage
            movie={selectedMovie}
            show={selectedShow}
            currentUser={currentUser}
            selectedSeats={pendingSeats}
            onSelectedSeatsChange={setPendingSeats}
            onRequireAuth={() =>
              openAuthScreen(
                'seats',
                'Sign in or register to lock your selected seats and receive your QR ticket.'
              )
            }
            onBack={() => navigateTo('movie')}
            onBookingConfirmed={(booking) => {
              setConfirmedBooking(booking);
              showToast(
                `Booking confirmed! Ticket ${booking.bookingReference} (${booking.seatLabels.join(', ')}) is ready.`
              );
              void refreshCatalog();
              navigateTo('confirmation');
            }}
          />
        )}

        {route === 'confirmation' && confirmedBooking && (
          <BookingConfirmationPage
            booking={confirmedBooking}
            onViewMyBookings={() => navigateTo('my-bookings')}
            onBrowseMovies={() => navigateTo('home')}
          />
        )}

        {route === 'my-bookings' && (
          <MyBookingsPage
            currentUser={currentUser}
            onRequireAuth={() =>
              openAuthScreen('my-bookings', 'Sign in to view your upcoming tickets and booking history.')
            }
            onSelectBooking={(b) => {
              setConfirmedBooking(b);
              navigateTo('confirmation');
            }}
            onBookingCancelled={async (cancelled) => {
              showToast(
                `Booking ${cancelled.bookingReference} cancelled and seats released.`
              );
              await refreshCatalog();
            }}
            onBrowseMovies={() => navigateTo('home')}
          />
        )}

        {route === 'wishlist' && (
          <WishlistPage
            currentUser={currentUser}
            movies={movies}
            wishlistIds={wishlistIds}
            onToggleWishlist={(movieId) => void handleToggleWishlist(movieId)}
            onSelectMovie={(movieId) => {
              setSelectedMovieId(movieId);
              navigateTo('movie');
            }}
            onRequireAuth={() =>
              openAuthScreen('wishlist', 'Sign in to view and manage your saved movies.')
            }
            onBrowseMovies={() => navigateTo('home')}
          />
        )}

        {route === 'profile' && (
          <ProfilePage
            currentUser={currentUser}
            account={userAccount}
            onAccountUpdated={(updated) => {
              setUserAccount(updated);
              showToast('Customer profile updated.');
            }}
            onRequireAuth={() => openAuthScreen('profile')}
            onOpenBookings={() => navigateTo('my-bookings')}
            onOpenWishlist={() => navigateTo('wishlist')}
            onSignOut={handleSignOut}
          />
        )}

        {route === 'auth' && (
          <AuthPage
            redirectNotice={authNotice}
            externalError={authRedirectError}
            onBeforeRedirect={persistReturnStateBeforeRedirect}
            onAuthSuccess={(user) => {
              setCurrentUser(user);
              setAuthRedirectError(null);
              showToast(`Welcome, ${user.displayName || user.email?.split('@')[0] || 'Movie Buff'}!`);
              navigateTo(returnRouteAfterAuth);
            }}
            onCancel={() => {
              setAuthRedirectError(null);
              navigateTo('home');
            }}
          />
        )}
      </main>

      <footer className="border-t border-slate-800/80 py-8 mt-12 print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <span>© 2026 Movie Ticket Booking. Online Cinema Ticketing.</span>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => navigateTo('home')}
              className="hover:text-white cursor-pointer"
            >
              Browse Movies
            </button>
            <button
              type="button"
              onClick={() => navigateTo('my-bookings')}
              className="hover:text-white cursor-pointer"
            >
              My Bookings
            </button>
            <button
              type="button"
              onClick={() => navigateTo('wishlist')}
              className="hover:text-white cursor-pointer"
            >
              Wishlist
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StorefrontApp />
    </ErrorBoundary>
  );
}
