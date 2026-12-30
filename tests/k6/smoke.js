/**
 * Smoke test k6 για επιβεβαίωση του CI performance pipeline.
 * Στοχεύει αποκλειστικά το τοπικό/CI backend API (όχι το Render).
 */
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:5000';

// Ελάχιστο φορτίο και ενδεικτικά thresholds μέχρι να οριστούν οι ΜΛΑ στο 7.2
export const options = {
  vus: 5,
  duration: '10s',
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500'],
  },
};

// Επαναλαμβανόμενος έλεγχος του health endpoint από κάθε εικονικό χρήστη
export default function () {
  const res = http.get(`${BASE_URL}/api/v1/health`);
  check(res, {
    'status is 200': (r) => r.status === 200,
  });
  sleep(1);
}