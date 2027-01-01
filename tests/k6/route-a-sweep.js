/**
 * Παραμετρικό k6 script για εύρεση του ορίου αντοχής του Route A
 * (GET /api/v1/rides/search?origin=Kalamaria) στον GitHub runner.
 * Δέχεται VUS και DURATION από μεταβλητές περιβάλλοντος.
 */
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:5000';
const VUS = Number(__ENV.VUS || 10);
const DURATION = __ENV.DURATION || '15s';

// Thresholds με βάση τις ΜΛΑ R-24 (απόκριση Load) και R-25 (αξιοπιστία)
export const options = {
  vus: VUS,
  duration: DURATION,
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
  },
};

// Έλεγχος HTTP 200 και του κοινού response envelope (success: true)
export default function () {
  const res = http.get(`${BASE_URL}/api/v1/rides/search?origin=Kalamaria`, {
    timeout: '5s',
  });

  check(res, {
    'status is 200': (r) => r.status === 200,
    'success is true': (r) => {
      if (r.status !== 200) return false;
      try {
        return JSON.parse(r.body).success === true;
      } catch {
        return false;
      }
    },
  });

  sleep(1);
}