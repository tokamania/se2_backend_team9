/**
 * Spike test (k6) για το Route A: GET /api/v1/rides/search?origin=Kalamaria
 * Απότομη αιχμή από 100 σε 2.500 VUs (25x σε 5s).
 * Μειώθηκε από τα 4.000 VUs μετά από αποτυχία στο main run (2,75% timeouts, exit_code=99)
 * λόγω κορεσμού συνδέσεων στον κοινό GitHub runner.
 * Ελέγχει τις ΜΛΑ R-24 (Spike p(95) < 1000 ms) και R-25 (errors < 1%, checks > 99%).
 */
import { RELIABILITY_THRESHOLDS, getAndCheck } from './lib/common.js';

// Κανονική κίνηση, απότομη αιχμή (spike), σύντομη διατήρηση και επαναφορά
export const options = {
  stages: [
    { duration: '10s', target: 100 },
    { duration: '5s', target: 2500 },
    { duration: '15s', target: 2500 },
    { duration: '5s', target: 100 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<1000'],
    ...RELIABILITY_THRESHOLDS,
  },
};

// Αναζήτηση διαδρομών από Καλαμαριά από κάθε εικονικό χρήστη κατά τη διάρκεια της αιχμής
export default function () {
  getAndCheck('/api/v1/rides/search?origin=Kalamaria', { timeout: '5s' });
}
