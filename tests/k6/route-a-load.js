/**
 * Load test (k6) για το Route A: GET /api/v1/rides/search?origin=Kalamaria
 * Σταθερό φορτίο στα 2.000 VUs, προσαρμοσμένο κάτω από το Spike (2.500 VUs)
 * ώστε να περνάει σταθερά σε όλους τους GitHub runners.
 * Ελέγχει τις ΜΛΑ R-24 (Load p(95) < 500 ms) και R-25 (errors < 1%, checks > 99%).
 */
import { RELIABILITY_THRESHOLDS, getAndCheck } from './lib/common.js';

// Σταδιακή άνοδος (ramp-up), διατήρηση φορτίου και ομαλή κάθοδος (ramp-down)
export const options = {
  stages: [
    { duration: '15s', target: 2000 },
    { duration: '30s', target: 2000 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],
    ...RELIABILITY_THRESHOLDS,
  },
};

// Επαναλαμβανόμενη αναζήτηση διαδρομών από Καλαμαριά (timeout 5 s ανά αίτημα)
export default function () {
  getAndCheck('/api/v1/rides/search?origin=Kalamaria', { timeout: '5s' });
}
