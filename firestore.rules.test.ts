// Security TDD Specification Test Suite for Firestore Rules
// Verifies customer-only security invariants against firestore.rules

export const SECURITY_RULE_CASES = [
  {
    name: 'Duplicate Catalog Seed Overwrite',
    path: 'system/catalogV2',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Shadow Role Injection on User Registration',
    path: 'users/customer_uid',
    operation: 'create',
    payload: { role: 'ADMIN' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Cross-User Profile Read',
    path: 'users/other_customer_uid',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Cross-User Booking List Without UID Filter',
    path: 'bookings',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Public Seat Map Read Allowed Without Admin',
    path: 'seats',
    operation: 'list',
    expected: 'ALLOW',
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
    name: 'Shadow Field Injection on Booking',
    path: 'bookings/bk_shadow',
    operation: 'create',
    payload: { discountOverride: 0 },
    expected: 'PERMISSION_DENIED',
  },
];
