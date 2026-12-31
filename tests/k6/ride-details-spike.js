/**
 * Spike test k6 για το Route B: GET /api/v1/rides/101 (Task 7.4).
 * Ελέγχει τη συμπεριφορά του API σε απότομη αιχμή κίνησης και την επαναφορά του,
 * με βάση τις ΜΛΑ (R-24: p95 < 1000ms, R-25: σφάλματα < 1%, checks > 99%).
 */
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:5000';
// Προσωρινή παραμετροποίηση αιχμής VUs για την εύρεση ορίου αντοχής στον GitHub runner
const SPIKE_VUS = Number(__ENV.VUS) || 100;

// Προφίλ Spike Test: χαμηλό baseline -> απότομη άνοδος -> σύντομη αιχμή -> απότομη πτώση & ανάκαμψη
export const options = {
  stages: [
    { duration: '5s', target: 5 },
    { duration: '3s', target: SPIKE_VUS },
    { duration: '10s', target: SPIKE_VUS },
    { duration: '3s', target: 5 },
    { duration: '5s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<1000'],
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

// Αίτημα λεπτομερειών διαδρομής 101 από κάθε εικονικό χρήστη κατά τη διάρκεια της αιχμής
export default function () {
  const res = http.get(`${BASE_URL}/api/v1/rides/101`);
  check(res, {
    'status is 200': (r) => r.status === 200,
    'response success is true': (r) => r.status === 200 && isSuccessEnvelope(r),
  });
  sleep(1);
}