import React, { useMemo, useState } from 'react';
import { ArrowLeft, Calendar, Clock, Film, Heart, MapPin, Star, Users } from 'lucide-react';
import type { Movie, Show } from '../types';
import {
  formatDateKey,
  formatDayTab,
  formatInr,
  formatTimeOnly,
  isBeforeShowtime,
} from '../utils/format';

interface MovieShowtimesPageProps {
  movie: Movie;
  shows: Show[];
  isWishlisted: boolean;
  onToggleWishlist: (movieId: string) => void;
  onBack: () => void;
  onSelectShow: (show: Show) => void;
}

export const MovieShowtimesPage: React.FC<MovieShowtimesPageProps> = ({
  movie,
  shows,
  isWishlisted,
  onToggleWishlist,
  onBack,
  onSelectShow,
}) => {
  const upcomingShows = useMemo(
    () =>
      shows
        .filter((s) => s.movieId === movie.id && isBeforeShowtime(s.showDateTime))
        .sort((a, b) => a.showDateTime.toMillis() - b.showDateTime.toMillis()),
    [shows, movie.id]
  );

  const dateKeys = useMemo(() => {
    const set = new Set<string>();
    upcomingShows.forEach((s) => set.add(formatDateKey(s.showDateTime)));
    return Array.from(set);
  }, [upcomingShows]);

  const [selectedDateKey, setSelectedDateKey] = useState<string>(dateKeys[0] || '');
  const [selectedCinemaId, setSelectedCinemaId] = useState<string>('ALL');
  const [imgBroken, setImgBroken] = useState(false);

  const activeDateKey = dateKeys.includes(selectedDateKey) ? selectedDateKey : dateKeys[0] || '';

  const showsForDate = upcomingShows.filter(
    (s) => formatDateKey(s.showDateTime) === activeDateKey
  );

  const cinemaOptions = useMemo(() => {
    const map = new Map<string, { id: string; name: string; location: string }>();
    showsForDate.forEach((s) => {
      if (!map.has(s.cinemaId)) {
        map.set(s.cinemaId, { id: s.cinemaId, name: s.cinemaName, location: s.cinemaLocation });
      }
    });
    return Array.from(map.values());
  }, [showsForDate]);

  const groupedByCinema = useMemo(() => {
    const filtered =
      selectedCinemaId === 'ALL'
        ? showsForDate
        : showsForDate.filter((s) => s.cinemaId === selectedCinemaId);

    const groups = new Map<
      string,
      { cinemaId: string; cinemaName: string; cinemaLocation: string; items: Show[] }
    >();
    for (const s of filtered) {
      const existing = groups.get(s.cinemaId);
      if (existing) {
        existing.items.push(s);
      } else {
        groups.set(s.cinemaId, {
          cinemaId: s.cinemaId,
          cinemaName: s.cinemaName,
          cinemaLocation: s.cinemaLocation,
          items: [s],
        });
      }
    }
    return Array.from(groups.values());
  }, [showsForDate, selectedCinemaId]);

  const isComingSoon = movie.availabilityStatus === 'COMING_SOON';

  return (
    <div className="space-y-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Movies</span>
      </button>

      {/* Movie Header Card */}
      <div className="bg-[#0C1322] border border-slate-800 rounded-2xl p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        <div className="md:col-span-3">
          <div className="aspect-[3/4] rounded-xl overflow-hidden bg-[#070B14] border border-slate-800">
            {!imgBroken ? (
              <img
                src={movie.posterUrl}
                alt={`${movie.title} poster`}
                referrerPolicy="no-referrer"
                onError={() => setImgBroken(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <Film className="w-10 h-10 text-red-500" />
              </div>
            )}
          </div>
        </div>

        <div className="md:col-span-9 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-x-3 text-xs font-medium text-red-400">
              <span>{isComingSoon ? 'Coming Soon' : 'Now Showing'}</span>
              <span aria-hidden="true">·</span>
              <span>{movie.language}</span>
              <span aria-hidden="true">·</span>
              <span>{movie.certificate}</span>
              <span aria-hidden="true">·</span>
              <span>{movie.duration}</span>
              <span aria-hidden="true">·</span>
              <span>Release: {movie.releaseDate}</span>
            </div>

            <button
              type="button"
              onClick={() => onToggleWishlist(movie.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                isWishlisted
                  ? 'bg-red-600/20 border-red-500 text-red-300'
                  : 'bg-[#070B14] border-slate-700 text-slate-300 hover:border-red-500 hover:text-white'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-red-500 text-red-500' : ''}`} />
              <span>{isWishlisted ? 'Saved to Wishlist' : 'Add to Wishlist'}</span>
            </button>
          </div>

          <h1 className="text-3xl sm:text-4xl font-bold text-white">{movie.title}</h1>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-300">
            <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-white tabular-nums">
              <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
              {movie.rating.toFixed(1)}/10
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>{movie.genre}</span>
          </div>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-3xl">
            {movie.synopsis}
          </p>

          {/* Cast List */}
          {movie.cast && movie.cast.length > 0 && (
            <div className="pt-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                <Users className="w-3.5 h-3.5 text-red-400" />
                <span>Starring Cast</span>
              </div>
              <p className="text-sm text-slate-200">{movie.cast.join(' · ')}</p>
            </div>
          )}
        </div>
      </div>

      {/* Coming Soon State or Showtime Selection */}
      {isComingSoon ? (
        <div className="bg-[#0C1322] border border-slate-800 rounded-2xl p-8 sm:p-10 text-center space-y-4">
          <Calendar className="w-10 h-10 text-amber-400 mx-auto" />
          <div className="space-y-1.5">
            <h2 className="text-xl font-semibold text-white">
              Releasing {movie.releaseDate}
            </h2>
            <p className="text-sm text-slate-400 max-w-md mx-auto">
              Ticket bookings for {movie.title} will open closer to the theatrical release date. Save it to your wishlist so you don’t miss opening day showtimes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onToggleWishlist(movie.id)}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
          >
            <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-white' : ''}`} />
            <span>{isWishlisted ? 'Saved in Wishlist' : 'Notify / Save to Wishlist'}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-white font-semibold text-lg">
              <Calendar className="w-5 h-5 text-red-400" />
              <h2>Select Cinema, Date & Showtime</h2>
            </div>

            {cinemaOptions.length > 1 && (
              <select
                value={selectedCinemaId}
                onChange={(e) => setSelectedCinemaId(e.target.value)}
                className="px-3.5 py-2 bg-[#0C1322] border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:border-red-500"
              >
                <option value="ALL">All Cinemas</option>
                {cinemaOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {c.location}
                  </option>
                ))}
              </select>
            )}
          </div>

          {dateKeys.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {dateKeys.map((key) => {
                const { weekday, dayNum, month } = formatDayTab(key);
                const active = key === activeDateKey;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setSelectedDateKey(key);
                      setSelectedCinemaId('ALL');
                    }}
                    className={`px-4 py-2.5 rounded-xl border text-center min-w-[76px] transition-colors cursor-pointer shrink-0 ${
                      active
                        ? 'bg-red-600 border-red-500 text-white'
                        : 'bg-[#0C1322] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-[11px] uppercase tracking-wider opacity-85">{weekday}</div>
                    <div className="text-lg font-mono font-bold tabular-nums leading-tight">
                      {dayNum}
                    </div>
                    <div className="text-[11px] opacity-85">{month}</div>
                  </button>
                );
              })}
            </div>
          )}

          {groupedByCinema.length === 0 ? (
            <div className="bg-[#0C1322] border border-slate-800 rounded-xl p-10 text-center">
              <Clock className="w-8 h-8 text-slate-500 mx-auto mb-3" />
              <p className="text-sm font-medium text-white">No upcoming showtimes available right now</p>
              <p className="mt-1 text-xs text-slate-400">
                Please select another date or check back soon for updated cinema schedules.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {groupedByCinema.map((group) => (
                <div
                  key={group.cinemaId}
                  className="bg-[#0C1322] border border-slate-800 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
                >
                  <div className="lg:w-1/3">
                    <div className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-red-400 shrink-0 mt-1" />
                      <div>
                        <h3 className="text-base font-semibold text-white">{group.cinemaName}</h3>
                        <p className="text-xs text-slate-400">{group.cinemaLocation}</p>
                      </div>
                    </div>
                  </div>

                  <div className="lg:w-2/3 flex flex-wrap gap-3">
                    {group.items.map((show) => {
                      const remaining = Math.max(0, show.capacity - show.bookedCount);
                      const full = remaining === 0;
                      return (
                        <button
                          key={show.id}
                          type="button"
                          disabled={full}
                          onClick={() => onSelectShow(show)}
                          className={`px-4 py-2.5 rounded-xl border text-left transition-colors min-w-[152px] ${
                            full
                              ? 'bg-slate-900/50 border-slate-800 text-slate-500 cursor-not-allowed'
                              : 'bg-[#070B14] border-slate-700 hover:border-red-500 text-white cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <span className="font-mono text-sm font-semibold tabular-nums">
                              {formatTimeOnly(show.showDateTime)}
                            </span>
                            <span className="font-mono text-xs text-emerald-400 tabular-nums">
                              {formatInr(show.fareInr)}
                            </span>
                          </div>
                          <div className="mt-1 text-[11px] text-slate-400 truncate">
                            {show.screen}
                          </div>
                          <div className="mt-0.5 text-[11px] tabular-nums">
                            {full ? (
                              <span className="text-red-400">Sold Out</span>
                            ) : (
                              <span className="text-slate-300">{remaining} seats left</span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
