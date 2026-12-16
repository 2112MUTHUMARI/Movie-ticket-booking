import type { Timestamp } from 'firebase/firestore';

export type MovieAvailability = 'NOW_SHOWING' | 'COMING_SOON';

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  photoUrl?: string;
  wishlistIds: string[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Movie {
  id: string;
  title: string;
  language: string;
  genre: string;
  rating: number;
  duration: string;
  certificate: string;
  releaseDate: string;
  availabilityStatus: MovieAvailability;
  trending: boolean;
  cast: string[];
  synopsis: string;
  posterUrl: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Cinema {
  id: string;
  name: string;
  location: string;
  screens: string[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Show {
  id: string;
  showCode: string;
  movieId: string;
  movieTitle: string;
  cinemaId: string;
  cinemaName: string;
  cinemaLocation: string;
  screen: string;
  showDateTime: Timestamp;
  capacity: number;
  fareInr: number;
  bookedCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SeatLock {
  id: string;
  compositeKey: string;
  showId: string;
  seatNumber: number;
  status: 'BOOKED';
  bookingId: string;
  lockedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface Booking {
  id: string;
  bookingReference: string;
  userId: string;
  userEmail: string;
  userName: string;
  showId: string;
  movieId: string;
  movieTitle: string;
  posterUrl: string;
  cinemaName: string;
  cinemaLocation: string;
  screen: string;
  showDateTime: Timestamp;
  seatNumbers: number[];
  seatLabels: string[];
  ticketCount: number;
  pricePerTicket: number;
  totalAmount: number;
  status: BookingStatus;
  cancelledAt?: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type AppRoute =
  | 'home'
  | 'movie'
  | 'seats'
  | 'confirmation'
  | 'my-bookings'
  | 'wishlist'
  | 'profile'
  | 'auth';
