import React from 'react';
import type { User } from 'firebase/auth';
import { Film, Heart, Star, Trash2 } from 'lucide-react';
import type { Movie } from '../types';

interface WishlistPageProps {
  currentUser: User | null;
  movies: Movie[];
  wishlistIds: string[];
  onToggleWishlist: (movieId: string) => void;
  onSelectMovie: (movieId: string) => void;
  onRequireAuth: () => void;
  onBrowseMovies: () => void;
}

export const WishlistPage: React.FC<WishlistPageProps> = ({
  currentUser,
  movies,
  wishlistIds,
  onToggleWishlist,
  onSelectMovie,
  onRequireAuth,
  onBrowseMovies,
}) => {
  if (!currentUser) {
    return (
      <div className="max-w-lg mx-auto bg-[#0C1322] border border-slate-800 rounded-2xl p-8 text-center space-y-5">
        <div className="w-12 h-12 rounded-xl bg-red-600/15 border border-red-500/30 text-red-400 flex items-center justify-center mx-auto">
          <Heart className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">Your Movie Wishlist</h1>
          <p className="mt-2 text-sm text-slate-400">
            Sign in to save favourite and upcoming movies to your personal watchlist.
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

  const savedMovies = movies.filter((m) => wishlistIds.includes(m.id));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">My Wishlist</h1>
          <p className="mt-1 text-sm text-slate-400">
            Movies you saved for quick ticket booking and release tracking.
          </p>
        </div>

        <button
          type="button"
          onClick={onBrowseMovies}
          className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-lg transition-colors self-start cursor-pointer"
        >
          <Film className="w-4 h-4" />
          <span>Explore Movies</span>
        </button>
      </div>

      {savedMovies.length === 0 ? (
        <div className="bg-[#0C1322] border border-slate-800 rounded-2xl p-12 text-center space-y-4">
          <Heart className="w-10 h-10 text-slate-500 mx-auto" />
          <div>
            <h2 className="text-lg font-semibold text-white">Your wishlist is empty</h2>
            <p className="mt-1 text-sm text-slate-400">
              Tap the heart icon on any movie card to save it here.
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {savedMovies.map((movie) => (
            <article
              key={movie.id}
              className="bg-[#0C1322] border border-slate-800 hover:border-red-500/50 rounded-xl overflow-hidden flex flex-col justify-between transition-colors"
            >
              <div
                onClick={() => onSelectMovie(movie.id)}
                className="cursor-pointer group"
              >
                <div className="relative aspect-[3/4] bg-[#070B14] overflow-hidden">
                  <img
                    src={movie.posterUrl}
                    alt={`${movie.title} poster`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0C1322] via-[#0C1322]/50 to-transparent" />
                </div>

                <div className="p-5 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1 font-mono text-white font-semibold tabular-nums">
                      <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                      {movie.rating.toFixed(1)}/10
                    </span>
                    <span className={movie.availabilityStatus === 'COMING_SOON' ? 'text-amber-400 font-medium' : 'text-emerald-400 font-medium'}>
                      {movie.availabilityStatus === 'COMING_SOON' ? 'Coming Soon' : 'Now Showing'}
                    </span>
                  </div>
                  <h2 className="text-lg font-semibold text-white group-hover:text-red-400 transition-colors">
                    {movie.title}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {movie.language} · {movie.genre} · {movie.releaseDate}
                  </p>
                </div>
              </div>

              <div className="px-5 py-3.5 bg-[#070B14] border-t border-slate-800 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onToggleWishlist(movie.id)}
                  className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-red-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectMovie(movie.id)}
                  className="text-xs font-semibold text-red-400 hover:text-red-300 cursor-pointer"
                >
                  {movie.availabilityStatus === 'COMING_SOON' ? 'View Details →' : 'Book Tickets →'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
