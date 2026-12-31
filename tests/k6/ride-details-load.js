/**
 * Load test k6 για το Route B: GET /api/v1/rides/101 (Task 7.4).
 * Ελέγχει τη σταθερή απόδοση (R-24: p95 < 500ms) και αξιοπιστία (R-25: σφάλματα < 1%, checks > 99%)
 * υπό διαρκές φορτίο στον τοπικό/CI backend server (ποτέ στο Render).
 */
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:5000';
// Προσωρινή παραμετροποίηση VUs/διάρκειας για την εύρεση ορίου αντοχής στον GitHub runner
const TARGET_VUS = Number(__ENV.VUS) || 50;
const HOLD_DURATION = __ENV.HOLD_DURATION || '20s';

// Προφίλ Load Test: ομαλή αύξηση -> σταθερό φορτίο -> ομαλή αποκλιμάκωση
export const options = {
  stages: [
    { duration: '5s', target: TARGET_VUS },
    { duration: HOLD_DURATION, target: TARGET_VUS },
    { duration: '5s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
  },
};

// Ασφαλής έλεγχος του JSON envelope χωρίς exception αν αποτύχει η σύνδεση
const isSuccessEnvelope = (res) => {
  try {
    return res.json('success') === true;
  } catch {
    return false;
  }
};

// Επαναλαμβανόμενη ανάκτηση λεπτομερειών της διαδρομής 101 με τον default mock χρήστη
export default function () {
  const res = http.get(`${BASE_URL}/api/v1/rides/101`);
  check(res, {
    'status is 200': (r) => r.status === 200,
    'response success is true': (r) => r.status === 200 && isSuccessEnvelope(r),
  });
  sleep(1);
}