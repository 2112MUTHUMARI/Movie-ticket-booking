import React, { useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Film,
  Flame,
  Heart,
  MapPin,
  Search,
  Sparkles,
  Star,
  Ticket,
  X,
} from 'lucide-react';
import type { Cinema, Movie, Show } from '../types';
import { formatInr, isBeforeShowtime } from '../utils/format';

interface HomePageProps {
  movies: Movie[];
  cinemas: Cinema[];
  shows: Show[];
  loading: boolean;
  wishlistIds: string[];
  onToggleWishlist: (movieId: string) => void;
  onSelectMovie: (movieId: string) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  movies,
  cinemas,
  shows,
  loading,
  wishlistIds,
  onToggleWishlist,
  onSelectMovie,
}) => {
  const [search, setSearch] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [languageFilter, setLanguageFilter] = useState('All');
  const [genreFilter, setGenreFilter] = useState('All');
  const [availabilityFilter, setAvailabilityFilter] = useState<'ALL' | 'NOW_SHOWING' | 'COMING_SOON'>('ALL');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const searchBoxRef = useRef<HTMLDivElement>(null);

  const featuredMovie =
    movies.find((m) => m.title.toLowerCase() === 'amaran') ||
    movies.find((m) => m.availabilityStatus === 'NOW_SHOWING') ||
    movies[0] ||
    null;

  const languages = ['All', 'Tamil', 'Hindi', 'Telugu'];
  const genres = ['All', 'Action', 'Thriller', 'Crime', 'Mystery', 'Drama'];

  const suggestions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return movies
      .filter(
        (m) =>
          m.title.toLowerCase().includes(q) ||
          m.genre.toLowerCase().includes(q) ||
          m.language.toLowerCase().includes(q) ||
          m.cast.some((actor) => actor.toLowerCase().includes(q))
      )
      .slice(0, 6);
  }, [movies, search]);

  const filteredMovies = useMemo(() => {
    const q = search.trim().toLowerCase();
    return movies.filter((m) => {
      const matchesSearch =
        !q ||
        m.title.toLowerCase().includes(q) ||
        m.genre.toLowerCase().includes(q) ||
        m.language.toLowerCase().includes(q) ||
        m.cast.some((actor) => actor.toLowerCase().includes(q));
      const matchesLanguage =
        languageFilter === 'All' || m.language.toLowerCase() === languageFilter.toLowerCase();
      const matchesGenre =
        genreFilter === 'All' || m.genre.toLowerCase().includes(genreFilter.toLowerCase());
      const matchesAvailability =
        availabilityFilter === 'ALL' || m.availabilityStatus === availabilityFilter;
      return matchesSearch && matchesLanguage && matchesGenre && matchesAvailability;
    });
  }, [movies, search, languageFilter, genreFilter, availabilityFilter]);

  const trendingMovies = filteredMovies.filter((m) => m.trending);
  const nowShowingMovies = filteredMovies.filter((m) => m.availabilityStatus === 'NOW_SHOWING');
  const comingSoonMovies = filteredMovies.filter((m) => m.availabilityStatus === 'COMING_SOON');

  const hasActiveFilters =
    search.trim().length > 0 ||
    languageFilter !== 'All' ||
    genreFilter !== 'All' ||
    availabilityFilter !== 'ALL';

  function getLowestFareForMovie(movieId: string): number | null {
    const movieShows = shows.filter(
      (s) => s.movieId === movieId && isBeforeShowtime(s.showDateTime)
    );
    if (movieShows.length === 0) return null;
    return Math.min(...movieShows.map((s) => s.fareInr));
  }

  function resetFilters(): void {
    setSearch('');
    setLanguageFilter('All');
    setGenreFilter('All');
    setAvailabilityFilter('ALL');
  }

  function renderMovieCard(movie: Movie) {
    const minFare = getLowestFareForMovie(movie.id);
    const isWishlisted = wishlistIds.includes(movie.id);
    const isComingSoon = movie.availabilityStatus === 'COMING_SOON';

    return (
      <article
        key={movie.id}
        className="group bg-[#0C1322] border border-slate-800/90 hover:border-red-500/60 rounded-xl overflow-hidden transition-transform duration-150 hover:-translate-y-0.5 flex flex-col"
      >
        <div
          onClick={() => onSelectMovie(movie.id)}
          className="relative aspect-[3/4] bg-[#070B14] overflow-hidden cursor-pointer"
        >
          {!brokenImages[movie.id] ? (
            <img
              src={movie.posterUrl}
              alt={`${movie.title} poster`}
              referrerPolicy="no-referrer"
              onError={() => setBrokenImages((prev) => ({ ...prev, [movie.id]: true }))}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 to-[#080E1A] p-6 text-center">
              <Film className="w-10 h-10 text-red-500 mb-3" />
              <span className="text-lg font-semibold text-white">{movie.title}</span>
            </div>
          )}

          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0C1322] via-[#0C1322]/60 to-transparent" />

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist(movie.id);
            }}
            aria-label={isWishlisted ? `Remove ${movie.title} from wishlist` : `Save ${movie.title} to wishlist`}
            className={`absolute top-3 right-3 w-9 h-9 rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
              isWishlisted
                ? 'bg-red-600 border-red-400 text-white'
                : 'bg-[#070B14]/80 border-slate-700/80 text-slate-300 hover:text-white hover:border-red-400'
            }`}
          >
            <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-white' : ''}`} />
          </button>
        </div>

        <div
          onClick={() => onSelectMovie(movie.id)}
          className="p-5 flex-1 flex flex-col justify-between space-y-4 cursor-pointer"
        >
          <div>
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="inline-flex items-center gap-1 font-mono text-white font-semibold tabular-nums">
                <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                {movie.rating.toFixed(1)}/10
              </span>
              <span>
                {movie.language} · {movie.duration}
              </span>
            </div>

            <h3 className="mt-2 text-lg font-semibold text-white group-hover:text-red-400 transition-colors">
              {movie.title}
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">{movie.genre}</p>
            <p className="mt-1.5 text-[11px] text-slate-500 flex items-center gap-1.5">
              <Calendar className="w-3 h-3 text-slate-500 shrink-0" />
              <span>Release: {movie.releaseDate}</span>
            </p>
          </div>

          <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between">
            <span className="text-xs text-slate-300 font-mono tabular-nums">
              {isComingSoon
                ? 'Coming Soon'
                : minFare !== null
                ? `From ${formatInr(minFare)}`
                : 'View Showtimes'}
            </span>
            <span className="text-xs font-semibold text-red-400 group-hover:text-red-300 whitespace-nowrap">
              {isComingSoon ? 'View Details →' : 'Book Tickets →'}
            </span>
          </div>
        </div>
      </article>
    );
  }

  return (
    <div className="space-y-14">
      {/* Main Website Spotlight Hero */}
      {featuredMovie && (
        <section className="bg-[#0C1322] border border-slate-800/80 rounded-2xl overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-7 p-8 sm:p-10 lg:p-12 flex flex-col justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-red-400">
                  Movie Ticket Booking
                </p>

                <h1 className="mt-3 text-3xl sm:text-5xl font-bold tracking-tight text-white [text-wrap:balance]">
                  {featuredMovie.title}
                </h1>

                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-300">
                  <span className="inline-flex items-center gap-1.5 font-mono text-white font-semibold tabular-nums">
                    <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                    {featuredMovie.rating.toFixed(1)}/10
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span>{featuredMovie.language}</span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span>{featuredMovie.genre}</span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="tabular-nums">{featuredMovie.duration}</span>
                </div>

                <p className="mt-5 text-base text-slate-300 leading-relaxed max-w-xl">
                  {featuredMovie.synopsis}
                </p>
              </div>

              <div className="mt-8 pt-6 border-t border-slate-800/80 flex flex-wrap items-center gap-4 sm:gap-6">
                <button
                  type="button"
                  onClick={() => onSelectMovie(featuredMovie.id)}
                  className="inline-flex items-center gap-2.5 px-6 py-3 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Ticket className="w-4 h-4" />
                  <span>Book Tickets</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleWishlist(featuredMovie.id)}
                  className="inline-flex items-center gap-2 px-4 py-3 bg-[#070B14] hover:bg-slate-800 border border-slate-700 text-slate-200 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Heart
                    className={`w-4 h-4 ${
                      wishlistIds.includes(featuredMovie.id)
                        ? 'text-red-500 fill-red-500'
                        : 'text-slate-400'
                    }`}
                  />
                  <span>{wishlistIds.includes(featuredMovie.id) ? 'Saved' : 'Add to Wishlist'}</span>
                </button>
                {getLowestFareForMovie(featuredMovie.id) !== null && (
                  <span className="text-sm text-slate-400 tabular-nums">
                    From{' '}
                    <span className="text-white font-mono font-semibold">
                      {formatInr(getLowestFareForMovie(featuredMovie.id)!)}
                    </span>
                  </span>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 relative min-h-[320px] lg:min-h-[420px] bg-[#070B14]">
              {!brokenImages[featuredMovie.id] ? (
                <img
                  src={featuredMovie.posterUrl}
                  alt={`${featuredMovie.title} movie poster`}
                  referrerPolicy="no-referrer"
                  onError={() => setBrokenImages((prev) => ({ ...prev, [featuredMovie.id]: true }))}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 to-[#080E1A] p-8 text-center">
                  <Film className="w-10 h-10 text-red-500 mb-3" />
                  <span className="text-lg font-semibold text-white">{featuredMovie.title}</span>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0C1322] via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#0C1322] lg:via-[#0C1322]/25 lg:to-transparent" />
            </div>
          </div>
        </section>
      )}

      {/* Search & Filters Bar */}
      <section className="bg-[#0C1322] border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Search Input with Live Suggestions */}
          <div ref={searchBoxRef} className="relative flex-1 max-w-xl">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => {
                setTimeout(() => setShowSuggestions(false), 180);
              }}
              onChange={(e) => {
                setSearch(e.target.value);
                setShowSuggestions(true);
              }}
              placeholder="Search by movie title, actor, language, or genre..."
              className="w-full pl-10 pr-10 py-2.5 bg-[#070B14] border border-slate-800 rounded-xl text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-red-500"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}

            {/* Search Suggestions Dropdown */}
            {showSuggestions && search.trim().length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-2 z-30 bg-[#0C1322] border border-slate-700 rounded-xl shadow-2xl overflow-hidden">
                {suggestions.length === 0 ? (
                  <div className="px-4 py-3 text-xs text-slate-400">
                    No matching movies found for “{search}”.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-800/80">
                    {suggestions.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onMouseDown={() => onSelectMovie(m.id)}
                        className="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-slate-800/70 text-left transition-colors cursor-pointer"
                      >
                        <img
                          src={m.posterUrl}
                          alt={m.title}
                          referrerPolicy="no-referrer"
                          className="w-9 h-12 object-cover rounded border border-slate-700 shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-white truncate">{m.title}</p>
                          <p className="text-xs text-slate-400 truncate">
                            {m.language} · {m.genre} · ★ {m.rating.toFixed(1)}
                          </p>
                        </div>
                        <span className="text-[11px] font-medium text-red-400 shrink-0">
                          {m.availabilityStatus === 'COMING_SOON' ? 'Coming Soon' : 'Book'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Language & Availability Selectors */}
          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter by language"
              value={languageFilter}
              onChange={(e) => setLanguageFilter(e.target.value)}
              className="px-3.5 py-2.5 bg-[#070B14] border border-slate-800 rounded-xl text-xs font-medium text-white focus:outline-none focus:border-red-500"
            >
              {languages.map((lang) => (
                <option key={lang} value={lang}>
                  {lang === 'All' ? 'All Languages' : lang}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by availability"
              value={availabilityFilter}
              onChange={(e) =>
                setAvailabilityFilter(e.target.value as 'ALL' | 'NOW_SHOWING' | 'COMING_SOON')
              }
              className="px-3.5 py-2.5 bg-[#070B14] border border-slate-800 rounded-xl text-xs font-medium text-white focus:outline-none focus:border-red-500"
            >
              <option value="ALL">All Availability</option>
              <option value="NOW_SHOWING">Now Showing</option>
              <option value="COMING_SOON">Coming Soon</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-xl transition-colors cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Genre Chips Row */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {genres.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGenreFilter(g)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                genreFilter === g
                  ? 'bg-red-600 border-red-500 text-white'
                  : 'bg-[#070B14] border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
              }`}
            >
              {g === 'All' ? 'All Genres' : g}
            </button>
          ))}
        </div>
      </section>

      {/* Loading Animation */}
      {loading ? (
        <section className="space-y-6">
          <div className="flex items-center justify-center gap-3 py-4 text-sm text-slate-300">
            <span className="w-5 h-5 rounded-full border-2 border-red-500 border-t-transparent animate-spin" />
            <span>Loading Tamil movies and live showtimes...</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="bg-[#0C1322] border border-slate-800 rounded-xl overflow-hidden animate-pulse"
              >
                <div className="aspect-[3/4] bg-slate-800/60" />
                <div className="p-5 space-y-2.5">
                  <div className="h-4 bg-slate-800 rounded w-1/3" />
                  <div className="h-5 bg-slate-800 rounded w-2/3" />
                  <div className="h-3 bg-slate-800 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : filteredMovies.length === 0 ? (
        <div className="bg-[#0C1322] border border-slate-800 rounded-2xl p-12 text-center space-y-4">
          <Film className="w-10 h-10 text-slate-500 mx-auto" />
          <div>
            <h2 className="text-lg font-semibold text-white">No movies match your filters</h2>
            <p className="mt-1 text-sm text-slate-400">
              Try clearing your search query or switching language and genre filters.
            </p>
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            Show All Movies
          </button>
        </div>
      ) : (
        <div className="space-y-14">
          {/* Section 1: Trending Movies */}
          {trendingMovies.length > 0 && (
            <section className="space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <Flame className="w-5 h-5 text-red-500" />
                  <h2 className="text-2xl font-semibold text-white">Trending Movies</h2>
                </div>
                <span className="text-xs text-slate-400 tabular-nums">
                  {trendingMovies.length} titles
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {trendingMovies.map((movie) => renderMovieCard(movie))}
              </div>
            </section>
          )}

          {/* Section 2: Now Showing */}
          {nowShowingMovies.length > 0 && (
            <section className="space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <Ticket className="w-5 h-5 text-emerald-400" />
                  <h2 className="text-2xl font-semibold text-white">Now Showing</h2>
                </div>
                <span className="text-xs text-slate-400 tabular-nums">
                  {nowShowingMovies.length} in cinemas
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {nowShowingMovies.map((movie) => renderMovieCard(movie))}
              </div>
            </section>
          )}

          {/* Section 3: Coming Soon */}
          {comingSoonMovies.length > 0 && (
            <section className="space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <Sparkles className="w-5 h-5 text-amber-400" />
                  <h2 className="text-2xl font-semibold text-white">Coming Soon</h2>
                </div>
                <span className="text-xs text-slate-400 tabular-nums">
                  {comingSoonMovies.length} upcoming
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {comingSoonMovies.map((movie) => renderMovieCard(movie))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Featured Cinemas Strip */}
      {cinemas.length > 0 && (
        <section className="space-y-5 pt-2">
          <div>
            <h2 className="text-xl font-semibold text-white">Partner Cinemas</h2>
            <p className="mt-1 text-sm text-slate-400">
              Dolby Atmos, IMAX, and 4K Laser auditoriums across Chennai.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {cinemas.map((cinema) => (
              <div
                key={cinema.id}
                className="bg-[#0C1322] border border-slate-800 rounded-xl p-5 space-y-2"
              >
                <div className="flex items-start gap-2 text-white font-medium text-sm">
                  <MapPin className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{cinema.name}</span>
                </div>
                <p className="text-xs text-slate-400">{cinema.location}</p>
                <p className="text-xs text-slate-500 pt-1">
                  {cinema.screens.join(' · ')}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
