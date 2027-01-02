/**
 * Παραμετρικό k6 script για εύρεση του ορίου αντοχής του Route A
 * (GET /api/v1/rides/search?origin=Kalamaria) στον GitHub runner.
 * Δέχεται VUS και DURATION από μεταβλητές περιβάλλοντος.
 */
import { RELIABILITY_THRESHOLDS, getAndCheck } from './lib/common.js';

const VUS = Number(__ENV.VUS || 10);
const DURATION = __ENV.DURATION || '15s';

// Thresholds με βάση τις ΜΛΑ R-24 (απόκριση Load) και R-25 (αξιοπιστία)
export const options = {
  vus: VUS,
  duration: DURATION,
  thresholds: {
    http_req_duration: ['p(95)<500'],
    ...RELIABILITY_THRESHOLDS,
  },
};

// Ένα αίτημα αναζήτησης ανά επανάληψη, για τη μέτρηση του ορίου σε VUS χρήστες
export default function () {
  getAndCheck('/api/v1/rides/search?origin=Kalamaria', { timeout: '5s' });
}
