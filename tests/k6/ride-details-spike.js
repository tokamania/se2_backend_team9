/**
 * Spike test k6 για το Route B: GET /api/v1/rides/101 (Task 7.4).
 * Ελέγχει τη συμπεριφορά του API σε απότομη αιχμή κίνησης και την επαναφορά του,
 * στο ~80% του μετρημένου ορίου αιχμής (4.800 από 6.000 VUs), με τα thresholds των ΜΛΑ.
 */
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:5000';
// Ρύθμιση στο 80% του ορίου αιχμής στον GitHub runner (όριο: 6.000 VUs, έσπασε στα 8.000 VUs)
const SPIKE_VUS = 4800;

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

// Ασφαλής έλεγχος του JSON envelope χωρίς exception σε περίπτωση αποτυχίας σύνδεσης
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