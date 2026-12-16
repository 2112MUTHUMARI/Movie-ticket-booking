import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { CalendarClock, History, LogIn, QrCode, Ticket, XCircle } from 'lucide-react';
import { cancelBookingAtomic, listMyBookings } from '../services/cinemaService';
import type { Booking } from '../types';
import { formatDateTime, formatInr, isBeforeShowtime } from '../utils/format';

interface MyBookingsPageProps {
  currentUser: User | null;
  onRequireAuth: () => void;
  onSelectBooking: (booking: Booking) => void;
  onBookingCancelled: (booking: Booking) => Promise<void>;
  onBrowseMovies: () => void;
}

export const MyBookingsPage: React.FC<MyBookingsPageProps> = ({
  currentUser,
  onRequireAuth,
  onSelectBooking,
  onBookingCancelled,
  onBrowseMovies,
}) => {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadBookings(uid: string): Promise<void> {
    setLoading(true);
    setError(null);
    try {
      const rows = await listMyBookings(uid);
      setBookings(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your bookings.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setBookings([]);
    setError(null);
    if (currentUser) {
      void loadBookings(currentUser.uid);
    }
  }, [currentUser?.uid]);

  async function handleCancel(booking: Booking): Promise<void> {
    if (!currentUser) return;
    setCancellingId(booking.id);
    setError(null);
    try {
      const updated = await cancelBookingAtomic(booking.id);
      await loadBookings(currentUser.uid);
      await onBookingCancelled(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not cancel booking.');
    } finally {
      setCancellingId(null);
    }
  }

  if (!currentUser) {
    return (
      <div className="max-w-lg mx-auto bg-[#0C1322] border border-slate-800 rounded-2xl p-8 text-center space-y-5">
        <div className="w-12 h-12 rounded-xl bg-red-600/15 border border-red-500/30 text-red-400 flex items-center justify-center mx-auto">
          <Ticket className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">My Bookings & History</h1>
          <p className="mt-2 text-sm text-slate-400">
            Sign in with Google or your email account to view upcoming digital QR tickets, booking history, or cancel tickets before showtime.
          </p>
        </div>
        <button
          type="button"
          onClick={onRequireAuth}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
        >
          <LogIn className="w-4 h-4" />
          <span>Sign In / Register</span>
        </button>
      </div>
    );
  }

  const upcomingBookings = bookings.filter(
    (b) => b.status === 'CONFIRMED' && isBeforeShowtime(b.showDateTime)
  );
  const historyBookings = bookings.filter(
    (b) => b.status === 'CANCELLED' || !isBeforeShowtime(b.showDateTime)
  );

  function renderBookingCard(b: Booking) {
    const beforeShow = isBeforeShowtime(b.showDateTime);
    const canCancel = b.status === 'CONFIRMED' && beforeShow;
    return (
      <div
        key={b.id}
        className="bg-[#0C1322] border border-slate-800 rounded-2xl overflow-hidden flex flex-col justify-between"
      >
        <div className="p-5 sm:p-6 flex items-start gap-4">
          <img
            src={b.posterUrl}
            alt={`${b.movieTitle} poster`}
            referrerPolicy="no-referrer"
            className="w-20 h-28 object-cover rounded-lg border border-slate-800 shrink-0"
          />
          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs text-slate-300 truncate">
                {b.bookingReference}
              </span>
              <span
                className={`text-xs font-semibold shrink-0 ${
                  b.status === 'CONFIRMED' ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {b.status}
              </span>
            </div>

            <h3 className="text-lg font-bold text-white truncate">{b.movieTitle}</h3>
            <p className="text-xs text-slate-300 truncate">
              {b.cinemaName} · {b.screen}
            </p>
            <p className="text-xs text-slate-400 tabular-nums">
              {formatDateTime(b.showDateTime)}
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              <span className="text-slate-300">
                Seats:{' '}
                <span className="font-mono font-semibold text-white">
                  {b.seatLabels.join(', ')}
                </span>
              </span>
              <span className="text-slate-300">
                Total:{' '}
                <span className="font-mono font-semibold text-white tabular-nums">
                  {formatInr(b.totalAmount)}
                </span>
              </span>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-[#070B14] border-t border-slate-800 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelectBooking(b)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200 hover:text-white underline underline-offset-4 cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5 text-red-400" />
            <span>View Digital Ticket</span>
          </button>

          {canCancel ? (
            <button
              type="button"
              disabled={cancellingId === b.id}
              onClick={() => void handleCancel(b)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-red-600/15 hover:bg-red-600 border border-red-500/40 text-red-200 hover:text-white text-xs font-medium rounded-lg transition-colors cursor-pointer"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>{cancellingId === b.id ? 'Cancelling...' : 'Cancel Ticket'}</span>
            </button>
          ) : b.status === 'CANCELLED' ? (
            <span className="text-xs text-slate-500">Cancelled · Seats Released</span>
          ) : (
            <span className="text-xs text-slate-500">Completed Show</span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">My Bookings</h1>
          <p className="mt-1 text-sm text-slate-400">
            Upcoming QR tickets and booking history for {currentUser.email}
          </p>
        </div>

        <button
          type="button"
          onClick={onBrowseMovies}
          className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-lg transition-colors self-start cursor-pointer"
        >
          <Ticket className="w-4 h-4" />
          <span>Book New Movie</span>
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-950/60 border border-red-800/70 text-sm text-red-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-[#0C1322] border border-slate-800 rounded-xl p-10 flex items-center justify-center gap-3 text-sm text-slate-300">
          <span className="w-5 h-5 rounded-full border-2 border-red-500 border-t-transparent animate-spin" />
          <span>Loading your tickets and history...</span>
        </div>
      ) : bookings.length === 0 ? (
        <div className="bg-[#0C1322] border border-slate-800 rounded-2xl p-12 text-center space-y-4">
          <CalendarClock className="w-10 h-10 text-slate-500 mx-auto" />
          <div>
            <h2 className="text-lg font-semibold text-white">No bookings yet</h2>
            <p className="mt-1 text-sm text-slate-400">
              Browse movies, select your seats, and get your digital QR ticket.
            </p>
          </div>
          <button
            type="button"
            onClick={onBrowseMovies}
            className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
          >
            Browse Movies
          </button>
        </div>
      ) : (
        <div className="space-y-10">
          {/* Upcoming Bookings */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Ticket className="w-5 h-5 text-emerald-400" />
                <h2 className="text-lg font-semibold text-white">
                  Upcoming Bookings ({upcomingBookings.length})
                </h2>
              </div>
              <span className="text-xs text-slate-400">
                Free cancellation available prior to showtime
              </span>
            </div>

            {upcomingBookings.length === 0 ? (
              <div className="bg-[#0C1322] border border-slate-800 rounded-xl p-6 text-sm text-slate-400">
                You have no upcoming shows scheduled.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {upcomingBookings.map((b) => renderBookingCard(b))}
              </div>
            )}
          </section>

          {/* Booking History */}
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <History className="w-5 h-5 text-slate-400" />
              <h2 className="text-lg font-semibold text-white">
                Booking History ({historyBookings.length})
              </h2>
            </div>

            {historyBookings.length === 0 ? (
              <div className="bg-[#0C1322] border border-slate-800 rounded-xl p-6 text-sm text-slate-400">
                No past or cancelled bookings yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {historyBookings.map((b) => renderBookingCard(b))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
