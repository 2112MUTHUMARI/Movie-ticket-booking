import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { updateProfile, type User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type { Booking, Cinema, Movie, SeatLock, Show, UserAccount } from '../types';
import { buildDefaultCatalog, type DefaultCatalogPayload } from '../data/defaultCatalog';
import { generateFallbackReference, seatNumberToLabel } from '../utils/format';

const inFlightUserSyncs = new Map<string, Promise<UserAccount>>();
let inFlightCatalogSeed: Promise<boolean> | null = null;

function resolveUserEmail(user: User): string {
  const raw =
    user.email ||
    user.providerData?.find((p) => typeof p.email === 'string' && p.email.trim().length > 0)
      ?.email ||
    '';
  return raw.trim().slice(0, 160);
}

function resolveUserDisplayName(user: User, email: string): string {
  const cleanDisplay = typeof user.displayName === 'string' ? user.displayName.trim() : '';
  const emailPrefix = email.includes('@') ? email.split('@')[0].trim() : '';
  const candidate = cleanDisplay || emailPrefix || 'Movie Buff';
  return candidate.slice(0, 80);
}

export async function fetchDefaultCatalogFromServer(): Promise<DefaultCatalogPayload> {
  try {
    const res = await fetch('/api/catalog/defaults');
    if (res.ok) {
      return (await res.json()) as DefaultCatalogPayload;
    }
  } catch {
    // Fallback below for static deployments
  }
  return buildDefaultCatalog();
}

export async function loadPublicCatalog(): Promise<{
  movies: Movie[];
  cinemas: Cinema[];
  shows: Show[];
  isFromDefaults: boolean;
}> {
  try {
    const [movieSnap, cinemaSnap, showSnap, sentinelSnap] = await Promise.all([
      getDocs(query(collection(db, 'movies'), limit(100))),
      getDocs(query(collection(db, 'cinemas'), limit(100))),
      getDocs(query(collection(db, 'shows'), orderBy('showDateTime', 'asc'), limit(300))),
      getDoc(doc(db, 'system', 'catalogV2')),
    ]);

    if (sentinelSnap.exists() && !movieSnap.empty && !showSnap.empty) {
      const movies = movieSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Movie, 'id'>),
      }));
      const cinemas = cinemaSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Cinema, 'id'>),
      }));
      const shows = showSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Show, 'id'>),
      }));
      return { movies, cinemas, shows, isFromDefaults: false };
    }

    const defaults = await fetchDefaultCatalogFromServer();
    const nowTs = Timestamp.now();
    return {
      movies: defaults.movies.map((m) => ({ ...m, createdAt: nowTs, updatedAt: nowTs })),
      cinemas: defaults.cinemas.map((c) => ({ ...c, createdAt: nowTs, updatedAt: nowTs })),
      shows: defaults.shows.map((s) => ({
        id: s.id,
        showCode: s.showCode,
        movieId: s.movieId,
        movieTitle: s.movieTitle,
        cinemaId: s.cinemaId,
        cinemaName: s.cinemaName,
        cinemaLocation: s.cinemaLocation,
        screen: s.screen,
        showDateTime: Timestamp.fromDate(new Date(s.showDateTimeIso)),
        capacity: s.capacity,
        fareInr: s.fareInr,
        bookedCount: s.bookedCount,
        createdAt: nowTs,
        updatedAt: nowTs,
      })),
      isFromDefaults: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'movies');
  }
}

export async function ensureCatalogSeededInFirestore(uid: string): Promise<boolean> {
  if (inFlightCatalogSeed) {
    return inFlightCatalogSeed;
  }

  inFlightCatalogSeed = (async () => {
    try {
      const sentinelRef = doc(db, 'system', 'catalogV2');
      const sentinelSnap = await getDoc(sentinelRef);
      if (sentinelSnap.exists()) return false;

      const defaults = await fetchDefaultCatalogFromServer();
      const batch = writeBatch(db);

      batch.set(sentinelRef, {
        seeded: true,
        seededBy: uid,
        createdAt: serverTimestamp(),
      });

      for (const m of defaults.movies) {
        batch.set(doc(db, 'movies', m.id), {
          title: m.title.slice(0, 120),
          language: m.language.slice(0, 40),
          genre: m.genre.slice(0, 80),
          rating: m.rating,
          duration: m.duration.slice(0, 30),
          certificate: m.certificate.slice(0, 10),
          releaseDate: m.releaseDate.slice(0, 40),
          availabilityStatus: m.availabilityStatus,
          trending: Boolean(m.trending),
          cast: m.cast.slice(0, 10),
          synopsis: m.synopsis.slice(0, 600),
          posterUrl: m.posterUrl.slice(0, 500),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const c of defaults.cinemas) {
        batch.set(doc(db, 'cinemas', c.id), {
          name: c.name.slice(0, 120),
          location: c.location.slice(0, 120),
          screens: c.screens.slice(0, 12),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const s of defaults.shows) {
        batch.set(doc(db, 'shows', s.id), {
          showCode: s.showCode.slice(0, 32),
          movieId: s.movieId,
          movieTitle: s.movieTitle.slice(0, 120),
          cinemaId: s.cinemaId,
          cinemaName: s.cinemaName.slice(0, 120),
          cinemaLocation: s.cinemaLocation.slice(0, 120),
          screen: s.screen.slice(0, 60),
          showDateTime: Timestamp.fromDate(new Date(s.showDateTimeIso)),
          capacity: s.capacity,
          fareInr: s.fareInr,
          bookedCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      return true;
    } catch (error) {
      console.warn('Catalog seed notice:', error);
      return false;
    } finally {
      inFlightCatalogSeed = null;
    }
  })();

  return inFlightCatalogSeed;
}

export async function syncUserAccount(user: User): Promise<UserAccount> {
  const existingPromise = inFlightUserSyncs.get(user.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const syncPromise = (async (): Promise<UserAccount> => {
    const userRef = doc(db, 'users', user.uid);
    const email = resolveUserEmail(user);
    const displayName = resolveUserDisplayName(user, email);
    const photoUrl =
      typeof user.photoURL === 'string' && user.photoURL.trim().length > 0
        ? user.photoURL.trim().slice(0, 500)
        : undefined;

    try {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(userRef);
        if (!snap.exists()) {
          const payload: Record<string, unknown> = {
            uid: user.uid,
            email,
            displayName,
            wishlistIds: [],
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (photoUrl) payload.photoUrl = photoUrl;
          tx.set(userRef, payload);
        } else {
          const existing = snap.data() as Record<string, unknown>;
          const existingWishlist = Array.isArray(existing.wishlistIds)
            ? (existing.wishlistIds as unknown[])
                .filter((id): id is string => typeof id === 'string' && id.length > 0)
                .slice(0, 50)
            : [];
          const existingName =
            typeof existing.displayName === 'string' && existing.displayName.trim().length > 0
              ? existing.displayName.trim().slice(0, 80)
              : displayName;

          const nextDisplayName =
            typeof user.displayName === 'string' && user.displayName.trim().length > 0
              ? user.displayName.trim().slice(0, 80)
              : existingName;

          const updates: Record<string, unknown> = {
            displayName: nextDisplayName,
            wishlistIds: existingWishlist,
            updatedAt: serverTimestamp(),
          };
          if (photoUrl) {
            updates.photoUrl = photoUrl;
          } else if ('photoUrl' in existing && typeof existing.photoUrl !== 'string') {
            updates.photoUrl = deleteField();
          }
          if ('role' in existing) {
            updates.role = deleteField();
          }
          tx.update(userRef, updates);
        }
      });

      const fresh = await getDoc(userRef);
      return fresh.data() as UserAccount;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    } finally {
      inFlightUserSyncs.delete(user.uid);
    }
  })();

  inFlightUserSyncs.set(user.uid, syncPromise);
  return syncPromise;
}

export async function updateCustomerProfile(uid: string, displayName: string): Promise<UserAccount> {
  const cleanName = displayName.trim().slice(0, 80);
  if (!cleanName) {
    throw new Error('Display name cannot be empty.');
  }
  const userRef = doc(db, 'users', uid);
  try {
    if (auth.currentUser && auth.currentUser.uid === uid) {
      await updateProfile(auth.currentUser, { displayName: cleanName });
    }
    await updateDoc(userRef, {
      displayName: cleanName,
      updatedAt: serverTimestamp(),
    });
    const fresh = await getDoc(userRef);
    return fresh.data() as UserAccount;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function toggleWishlistMovie(
  uid: string,
  movieId: string,
  currentWishlist: string[]
): Promise<string[]> {
  const exists = currentWishlist.includes(movieId);
  const nextWishlist = exists
    ? currentWishlist.filter((id) => id !== movieId)
    : Array.from(new Set([...currentWishlist, movieId])).slice(0, 50);

  const userRef = doc(db, 'users', uid);
  try {
    await updateDoc(userRef, {
      wishlistIds: nextWishlist,
      updatedAt: serverTimestamp(),
    });
    return nextWishlist;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export function subscribeToShowSeats(
  showId: string,
  onData: (locks: SeatLock[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'seats'), where('showId', '==', showId), limit(250));
  return onSnapshot(
    q,
    (snap) => {
      const locks = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<SeatLock, 'id'>),
      }));
      onData(locks);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'seats');
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error('Unable to sync seat layout.'));
      }
    }
  );
}

export async function listOccupiedSeats(showId: string): Promise<SeatLock[]> {
  try {
    const q = query(collection(db, 'seats'), where('showId', '==', showId), limit(250));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SeatLock, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'seats');
  }
}

async function fetchUniqueBookingReference(): Promise<string> {
  try {
    const token = await auth.currentUser?.getIdToken();
    if (token) {
      const res = await fetch('/api/bookings/reference', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = (await res.json()) as { bookingReference: string };
        return data.bookingReference;
      }
    }
  } catch {
    // Fallback below
  }
  return generateFallbackReference();
}

let inFlightShowRollForward: Promise<boolean> | null = null;

export async function rollForwardExpiredDemoShows(uid: string, currentShows: Show[]): Promise<boolean> {
  if (!uid || currentShows.length === 0) return false;
  const nowMs = Date.now();
  const hasUpcoming = currentShows.some((s) => s.showDateTime.toMillis() > nowMs);
  if (hasUpcoming) return false;

  if (inFlightShowRollForward) return inFlightShowRollForward;

  inFlightShowRollForward = (async () => {
    try {
      const unbookedShows = currentShows.filter((s) => s.bookedCount === 0);
      if (unbookedShows.length === 0) return false;

      const defaults = await fetchDefaultCatalogFromServer();
      const defaultTimeById = new Map(
        defaults.shows.map((s) => [s.id, Timestamp.fromDate(new Date(s.showDateTimeIso))])
      );

      const batch = writeBatch(db);
      let updatedCount = 0;
      const fallbackFuture = Timestamp.fromDate(new Date(nowMs + 4 * 3600 * 1000));

      for (const show of unbookedShows) {
        const nextTime = defaultTimeById.get(show.id) || fallbackFuture;
        if (nextTime.toMillis() > nowMs) {
          batch.update(doc(db, 'shows', show.id), {
            showDateTime: nextTime,
            updatedAt: serverTimestamp(),
          });
          updatedCount += 1;
        }
      }

      if (updatedCount === 0) return false;
      await batch.commit();
      return true;
    } catch (error) {
      console.warn('Show schedule refresh notice:', error);
      return false;
    } finally {
      inFlightShowRollForward = null;
    }
  })();

  return inFlightShowRollForward;
}

export async function bookSeatsAtomic(params: {
  show: Show;
  movie: Movie;
  seatNumbers: number[];
  user: User;
}): Promise<Booking> {
  const activeUser = auth.currentUser;
  if (!activeUser || activeUser.uid !== params.user.uid) {
    throw new Error('Your session changed. Please sign in again to complete booking.');
  }

  const uniqueSeats = Array.from(new Set(params.seatNumbers)).sort((a, b) => a - b);
  if (uniqueSeats.length === 0 || uniqueSeats.length > 10) {
    throw new Error('Please select between 1 and 10 seats.');
  }

  // Ensure customer profile and catalog exist before transaction
  await syncUserAccount(activeUser);
  await ensureCatalogSeededInFirestore(activeUser.uid);

  const userEmail = resolveUserEmail(activeUser);
  if (userEmail.length < 3) {
    throw new Error('Your authenticated account must have a valid email address to book tickets.');
  }
  const userName = resolveUserDisplayName(activeUser, userEmail);

  const bookingReference = await fetchUniqueBookingReference();
  const bookingRef = doc(collection(db, 'bookings'));
  const showRef = doc(db, 'shows', params.show.id);

  try {
    await runTransaction(db, async (tx) => {
      const showSnap = await tx.get(showRef);
      if (!showSnap.exists()) {
        throw new Error('Selected show is no longer available.');
      }
      const liveShow = showSnap.data() as Omit<Show, 'id'>;

      if (Date.now() >= liveShow.showDateTime.toDate().getTime()) {
        throw new Error('This showtime has already started.');
      }
      if (uniqueSeats.some((num) => !Number.isInteger(num) || num < 1 || num > liveShow.capacity)) {
        throw new Error('One or more selected seats are invalid for this screen.');
      }
      if (liveShow.bookedCount + uniqueSeats.length > liveShow.capacity) {
        throw new Error('Not enough seats remaining for this show.');
      }

      const seatRefs = uniqueSeats.map((num) =>
        doc(db, 'seats', `${params.show.id}__${num}`)
      );
      const seatSnaps = await Promise.all(seatRefs.map((ref) => tx.get(ref)));

      for (let i = 0; i < seatSnaps.length; i++) {
        if (seatSnaps[i].exists()) {
          const label = seatNumberToLabel(uniqueSeats[i]);
          throw new Error(`Seat ${label} was just booked by another customer. Please choose another seat.`);
        }
      }

      const seatLabels = uniqueSeats.map((n) => seatNumberToLabel(n));
      const totalAmount = liveShow.fareInr * uniqueSeats.length;

      for (let i = 0; i < uniqueSeats.length; i++) {
        const seatNum = uniqueSeats[i];
        tx.set(seatRefs[i], {
          compositeKey: `${params.show.id}__${seatNum}`,
          showId: params.show.id,
          seatNumber: seatNum,
          status: 'BOOKED',
          bookingId: bookingRef.id,
          lockedBy: activeUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(bookingRef, {
        bookingReference,
        userId: activeUser.uid,
        userEmail,
        userName,
        showId: params.show.id,
        movieId: params.movie.id,
        movieTitle: liveShow.movieTitle.slice(0, 120),
        posterUrl: params.movie.posterUrl.slice(0, 500),
        cinemaName: liveShow.cinemaName.slice(0, 120),
        cinemaLocation: liveShow.cinemaLocation.slice(0, 120),
        screen: liveShow.screen.slice(0, 60),
        showDateTime: liveShow.showDateTime,
        seatNumbers: uniqueSeats,
        seatLabels,
        ticketCount: uniqueSeats.length,
        pricePerTicket: liveShow.fareInr,
        totalAmount,
        status: 'CONFIRMED',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.update(showRef, {
        bookedCount: increment(uniqueSeats.length),
        updatedAt: serverTimestamp(),
      });
    });

    const createdSnap = await getDoc(bookingRef);
    return { id: createdSnap.id, ...(createdSnap.data() as Omit<Booking, 'id'>) };
  } catch (error) {
    if (error instanceof Error && !error.message.includes('Missing or insufficient permissions')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `bookings/${bookingRef.id}`);
  }
}

export async function listMyBookings(uid: string): Promise<Booking[]> {
  try {
    const q = query(collection(db, 'bookings'), where('userId', '==', uid), limit(100));
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Booking, 'id'>),
    }));
    return rows.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'bookings');
  }
}

export async function cancelBookingAtomic(bookingId: string): Promise<Booking> {
  const activeUser = auth.currentUser;
  if (!activeUser) {
    throw new Error('Please sign in to cancel your booking.');
  }

  const bookingRef = doc(db, 'bookings', bookingId);

  try {
    await runTransaction(db, async (tx) => {
      const bookingSnap = await tx.get(bookingRef);
      if (!bookingSnap.exists()) {
        throw new Error('Booking not found.');
      }
      const booking = bookingSnap.data() as Omit<Booking, 'id'>;
      if (booking.userId !== activeUser.uid) {
        throw new Error('You can only cancel your own bookings.');
      }
      if (booking.status === 'CANCELLED') {
        throw new Error('Booking is already cancelled.');
      }

      const showRef = doc(db, 'shows', booking.showId);
      const showSnap = await tx.get(showRef);
      if (!showSnap.exists()) {
        throw new Error('Associated show not found.');
      }
      const liveShow = showSnap.data() as Omit<Show, 'id'>;

      if (Date.now() >= liveShow.showDateTime.toDate().getTime()) {
        throw new Error('Tickets cannot be cancelled after showtime has started.');
      }

      const seatRefs = booking.seatNumbers.map((num) =>
        doc(db, 'seats', `${booking.showId}__${num}`)
      );
      const seatSnaps = await Promise.all(seatRefs.map((ref) => tx.get(ref)));

      tx.update(bookingRef, {
        status: 'CANCELLED',
        cancelledAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      for (let i = 0; i < seatRefs.length; i++) {
        if (seatSnaps[i].exists()) {
          tx.delete(seatRefs[i]);
        }
      }

      tx.update(showRef, {
        bookedCount: increment(-booking.ticketCount),
        updatedAt: serverTimestamp(),
      });
    });

    const updatedSnap = await getDoc(bookingRef);
    return { id: updatedSnap.id, ...(updatedSnap.data() as Omit<Booking, 'id'>) };
  } catch (error) {
    if (error instanceof Error && !error.message.includes('Missing or insufficient permissions')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${bookingId}`);
  }
}
