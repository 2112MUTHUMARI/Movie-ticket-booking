import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { ArrowLeft, CheckCircle2, LogIn, RefreshCw, Ticket } from 'lucide-react';
import {
  bookSeatsAtomic,
  listOccupiedSeats,
  subscribeToShowSeats,
} from '../services/cinemaService';
import type { Booking, Movie, SeatLock, Show } from '../types';
import {
  formatDateTime,
  formatInr,
  isBeforeShowtime,
  seatNumberToLabel,
} from '../utils/format';

interface SeatSelectionPageProps {
  movie: Movie;
  show: Show;
  currentUser: User | null;
  selectedSeats: number[];
  onSelectedSeatsChange: (seats: number[]) => void;
  onRequireAuth: () => void;
  onBack: () => void;
  onBookingConfirmed: (booking: Booking) => void;
}

export const SeatSelectionPage: React.FC<SeatSelectionPageProps> = ({
  movie,
  show,
  currentUser,
  selectedSeats,
  onSelectedSeatsChange,
  onRequireAuth,
  onBack,
  onBookingConfirmed,
}) => {
  const [locks, setLocks] = useState<SeatLock[]>([]);
  const [loadingSeats, setLoadingSeats] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selectedSeatsRef = React.useRef<number[]>(selectedSeats);
  selectedSeatsRef.current = selectedSeats;

  useEffect(() => {
    setLoadingSeats(true);
    setError(null);
    const unsubscribe = subscribeToShowSeats(
      show.id,
      (liveLocks) => {
        setLocks(liveLocks);
        setLoadingSeats(false);
        const occupied = new Set(liveLocks.map((l) => l.seatNumber));
        const currentSelected = selectedSeatsRef.current;
        const pruned = currentSelected.filter((s) => !occupied.has(s));
        if (pruned.length !== currentSelected.length) {
          onSelectedSeatsChange(pruned);
        }
      },
      (err) => {
        setError(err.message);
        setLoadingSeats(false);
      }
    );
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show.id]);

  async function handleManualRefresh(): Promise<void> {
    setLoadingSeats(true);
    setError(null);
    try {
      const data = await listOccupiedSeats(show.id);
      setLocks(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to refresh seat layout.');
    } finally {
      setLoadingSeats(false);
    }
  }

  const occupiedSet = new Set(locks.map((l) => l.seatNumber));
  const showOpen = isBeforeShowtime(show.showDateTime);

  const rowsCount = Math.ceil(show.capacity / 10);
  const totalAmount = selectedSeats.length * show.fareInr;
  const selectedLabels = [...selectedSeats]
    .sort((a, b) => a - b)
    .map((n) => seatNumberToLabel(n));

  function toggleSeat(seatNum: number): void {
    if (occupiedSet.has(seatNum) || !showOpen) return;
    setError(null);
    if (selectedSeats.includes(seatNum)) {
      onSelectedSeatsChange(selectedSeats.filter((s) => s !== seatNum));
    } else {
      if (selectedSeats.length >= 10) {
        setError('You can select up to 10 seats per booking.');
        return;
      }
      onSelectedSeatsChange([...selectedSeats, seatNum]);
    }
  }

  async function handleConfirmBooking(): Promise<void> {
    if (selectedSeats.length === 0) return;
    setError(null);

    if (!currentUser) {
      onRequireAuth();
      return;
    }

    setSubmitting(true);
    try {
      const booking = await bookSeatsAtomic({
        show,
        movie,
        seatNumbers: selectedSeats,
        user: currentUser,
      });
      onSelectedSeatsChange([]);
      onBookingConfirmed(booking);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking could not be completed.');
      await handleManualRefresh();
      onSelectedSeatsChange([]);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Change Showtime</span>
          </button>
          <h1 className="text-2xl font-bold text-white">{movie.title}</h1>
          <p className="mt-1 text-sm text-slate-400">
            {show.cinemaName} · {show.screen} · {formatDateTime(show.showDateTime)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleManualRefresh()}
          className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#0C1322] hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-medium rounded-lg transition-colors self-start cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingSeats ? 'animate-spin' : ''}`} />
          <span>Sync Seats</span>
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-950/60 border border-red-800/70 text-sm text-red-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Visual Seat Map */}
        <div className="xl:col-span-8 bg-[#0C1322] border border-slate-800 rounded-2xl p-6 sm:p-8">
          {/* Legend: Green = Available, Red = Booked, Highlighted = Selected */}
          <div className="flex flex-wrap items-center justify-center gap-6 mb-8 text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded border border-emerald-500 bg-emerald-500/20 inline-block" />
              <span>Available</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded border-2 border-white bg-amber-400 inline-block shadow-sm shadow-amber-400/50" />
              <span>Selected</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded border border-red-500/80 bg-red-600/35 inline-block" />
              <span>Booked</span>
            </div>
          </div>

          {loadingSeats ? (
            <div className="py-20 flex flex-col items-center justify-center gap-3 text-sm text-slate-400">
              <span className="w-6 h-6 rounded-full border-2 border-red-500 border-t-transparent animate-spin" />
              <span>Loading auditorium seat layout...</span>
            </div>
          ) : (
            <div className="overflow-x-auto pb-4">
              <div className="min-w-[500px] max-w-xl mx-auto space-y-2.5">
                {Array.from({ length: rowsCount }, (_, rowIdx) => {
                  const rowChar = String.fromCharCode(65 + rowIdx);
                  return (
                    <div key={rowChar} className="flex items-center justify-center gap-4">
                      <span className="w-5 text-xs font-mono text-slate-500 text-right shrink-0">
                        {rowChar}
                      </span>

                      <div className="flex items-center gap-2">
                        {Array.from({ length: 10 }, (_, colIdx) => {
                          const seatNum = rowIdx * 10 + colIdx + 1;
                          if (seatNum > show.capacity) {
                            return <div key={colIdx} className="w-9 h-9" />;
                          }
                          const isOccupied = occupiedSet.has(seatNum);
                          const isSelected = selectedSeats.includes(seatNum);
                          const label = seatNumberToLabel(seatNum);
                          const aisleGap = colIdx === 5 ? 'ml-4' : '';

                          return (
                            <button
                              key={seatNum}
                              type="button"
                              disabled={isOccupied || !showOpen}
                              onClick={() => toggleSeat(seatNum)}
                              aria-label={`Seat ${label} ${isOccupied ? 'Booked' : isSelected ? 'Selected' : 'Available'}`}
                              className={`w-9 h-9 rounded-lg border text-[11px] font-mono tabular-nums font-semibold transition-all ${aisleGap} ${
                                isOccupied
                                  ? 'bg-red-600/25 border-red-500/70 text-red-300/60 cursor-not-allowed'
                                  : isSelected
                                  ? 'bg-amber-400 border-2 border-white text-slate-950 font-bold shadow-md shadow-amber-400/30 scale-105 cursor-pointer'
                                  : 'bg-emerald-500/15 border-emerald-500/70 text-emerald-300 hover:bg-emerald-500/30 hover:border-emerald-300 cursor-pointer'
                              }`}
                            >
                              {colIdx + 1}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Theater Screen Curve */}
          <div className="mt-10 text-center">
            <div className="h-2 max-w-md mx-auto rounded-full bg-gradient-to-r from-slate-800 via-red-500/80 to-slate-800" />
            <p className="mt-2.5 text-[11px] tracking-[0.25em] text-slate-400 uppercase">
              All eyes this way please · Screen
            </p>
          </div>
        </div>

        {/* Sticky Booking Summary Panel */}
        <div className="xl:col-span-4 bg-[#0C1322] border border-slate-800 rounded-2xl p-6 space-y-5 xl:sticky xl:top-24">
          <h2 className="text-lg font-semibold text-white">Booking Summary</h2>

          <div className="space-y-3 text-sm border-b border-slate-800 pb-4">
            <div className="flex justify-between">
              <span className="text-slate-400">Ticket Price</span>
              <span className="font-mono text-white tabular-nums">{formatInr(show.fareInr)}</span>
            </div>

            <div className="flex justify-between items-start gap-4">
              <span className="text-slate-400 shrink-0">Selected Seats</span>
              <span className="font-mono text-white text-right">
                {selectedLabels.length > 0 ? selectedLabels.join(', ') : 'None selected'}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-slate-400">Tickets</span>
              <span className="font-mono text-white tabular-nums">{selectedSeats.length}</span>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-300">Total Amount</span>
            <span className="text-2xl font-mono font-bold text-white tabular-nums">
              {formatInr(totalAmount)}
            </span>
          </div>

          {!showOpen ? (
            <div className="p-3 rounded-lg bg-amber-950/50 border border-amber-800/60 text-xs text-amber-200">
              Showtime has passed. Online booking is closed for this screening.
            </div>
          ) : !currentUser ? (
            <button
              type="button"
              disabled={selectedSeats.length === 0}
              onClick={onRequireAuth}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>
                {selectedSeats.length === 0
                  ? 'Select Seats to Continue'
                  : `Sign In to Book · ${formatInr(totalAmount)}`}
              </span>
            </button>
          ) : (
            <button
              type="button"
              disabled={selectedSeats.length === 0 || submitting}
              onClick={() => void handleConfirmBooking()}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
            >
              <Ticket className="w-4 h-4" />
              <span>
                {submitting
                  ? 'Confirming Seats...'
                  : selectedSeats.length === 0
                  ? 'Select Seats to Continue'
                  : `Confirm Booking · ${formatInr(totalAmount)}`}
              </span>
            </button>
          )}

          <div className="flex items-start gap-2 text-xs text-slate-400 pt-1">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Live seat availability updates automatically and seats lock atomically on confirmation.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
