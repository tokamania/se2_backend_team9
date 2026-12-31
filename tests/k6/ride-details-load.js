/**
 * Load test k6 για το Route B: GET /api/v1/rides/101 (Task 7.4).
 * Ελέγχει τη σταθερή απόδοση (R-24: p95 < 500ms) και αξιοπιστία (R-25: σφάλματα < 1%, checks > 99%)
 * στο ~80% του σταθερού ορίου αντοχής (4.800 από 6.000 VUs) στον τοπικό/CI server.
 */
import { RELIABILITY_THRESHOLDS, getAndCheck } from './lib/common.js';

// Ρύθμιση στο 80% του σταθερού ορίου αντοχής στον GitHub runner (σταθερό όριο: 6.000 VUs)
const TARGET_VUS = 4800;

// Προφίλ Load Test: ομαλή αύξηση -> σταθερό φορτίο -> ομαλή αποκλιμάκωση
export const options = {
  stages: [
    { duration: '5s', target: TARGET_VUS },
    { duration: '10s', target: TARGET_VUS },
    { duration: '5s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],
    ...RELIABILITY_THRESHOLDS,
  },
};

// Επαναλαμβανόμενη ανάκτηση λεπτομερειών της διαδρομής 101 με τον default mock χρήστη
export default function () {
  getAndCheck('/api/v1/rides/101');
}
