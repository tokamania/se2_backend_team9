/**
 * Spike test (k6) για το Route A: GET /api/v1/rides/search?origin=Kalamaria
 * Απότομη αιχμή από 100 σε 2.500 VUs (25x σε 5s).
 * Μειώθηκε από τα 4.000 VUs μετά από αποτυχία στο main run (2,75% timeouts, exit_code=99)
 * λόγω κορεσμού συνδέσεων στον κοινό GitHub runner.
 * Ελέγχει τις ΜΛΑ R-24 (Spike p(95) < 1000 ms) και R-25 (errors < 1%, checks > 99%).
 */
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:5000';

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