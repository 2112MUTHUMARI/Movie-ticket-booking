# Security Specification & Threat Model (Movie Ticket Booking)

## 1. Data Invariants
1. **Customer-Only Auth**: No admin roles or privileged dashboards exist. Users authenticate via Google or Email/Password and can read/write only their own profile, wishlist, and bookings.
2. **Public Catalog, Zero PII**: `movies`, `cinemas`, `shows`, and `seats` contain zero PII and are publicly readable.
3. **Prevent Duplicate Seat Bookings**: `seats/{showId}__{seatNumber}` locks are write-once (`allow update: if false;`) and require atomic `existsAfter` booking creation in the same transaction.
4. **Pricing & Showtime Integrity**: Bookings enforce `pricePerTicket == show.fareInr`, `totalAmount == pricePerTicket * ticketCount`, and `request.time < show.showDateTime`.
5. **Cancellation Policy & Seat Release**: Customers can cancel only their own `CONFIRMED` bookings prior to showtime, atomically releasing seat locks and decrementing `show.bookedCount`.
