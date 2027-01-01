/**
 * Load test (k6) για το Route A: GET /api/v1/rides/search?origin=Kalamaria
 * Σταθερό φορτίο στα 2.000 VUs, προσαρμοσμένο κάτω από το Spike (2.500 VUs)
 * ώστε να περνάει σταθερά σε όλους τους GitHub runners.
 * Ελέγχει τις ΜΛΑ R-24 (Load p(95) < 500 ms) και R-25 (errors < 1%, checks > 99%).
 */
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:5000';

// Σταδιακή άνοδος (ramp-up), διατήρηση φορτίου και ομαλή κάθοδος (ramp-down)
export const options = {
  stages: [
    { duration: '15s', target: 2000 },
    { duration: '30s', target: 2000 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
  },
};

// Επαναλαμβανόμενος έλεγχος HTTP 200 και response envelope (success: true)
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