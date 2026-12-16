// Security TDD Specification Test Suite for Firestore Rules
// Verifies the Dirty Dozen payloads against DRAFT_firestore.rules / firestore.rules

export const DIRTY_DOZEN_CASES = [
  {
    name: 'Duplicate Admin Bootstrap',
    path: 'system/bootstrap',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Self-Assigned Admin Profile after bootstrap',
    path: 'users/attacker_uid',
    operation: 'create',
    payload: { role: 'ADMIN' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Counter Role Escalation',
    path: 'users/counter_uid',
    operation: 'update',
    payload: { role: 'ADMIN' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Unverified Email Spoof',
    path: 'shows/show_1',
    operation: 'get',
    auth: { email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Counter Creating Show',
    path: 'shows/show_99',
    operation: 'create',
    role: 'COUNTER',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Double Seat Booking',
    path: 'seats/show_1__5',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Post-Showtime Booking',
    path: 'bookings/bk_late',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Over-Capacity Seat Number',
    path: 'seats/show_1__999',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Orphaned Seat Lock Without Booking',
    path: 'seats/show_1__8',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Cancelled Booking Re-Activation',
    path: 'bookings/bk_cancelled',
    operation: 'update',
    payload: { status: 'CONFIRMED' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Post-Showtime Cancellation',
    path: 'bookings/bk_past',
    operation: 'update',
    payload: { status: 'CANCELLED' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Shadow Field Injection',
    path: 'bookings/bk_shadow',
    operation: 'create',
    payload: { discountOverride: 0 },
    expected: 'PERMISSION_DENIED',
  },
];
