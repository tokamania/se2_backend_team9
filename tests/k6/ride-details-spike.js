/**
 * Spike test k6 για το Route B: GET /api/v1/rides/101 (Task 7.4).
 * Ελέγχει τη συμπεριφορά του API σε απότομη αιχμή κίνησης και την επαναφορά του,
 * στο ~80% του μετρημένου ορίου αιχμής (4.800 από 6.000 VUs), με τα thresholds των ΜΛΑ.
 */
import { RELIABILITY_THRESHOLDS, getAndCheck } from './lib/common.js';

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
    ...RELIABILITY_THRESHOLDS,
  },
};

// Αίτημα λεπτομερειών διαδρομής 101 από κάθε εικονικό χρήστη κατά τη διάρκεια της αιχμής
export default function () {
  getAndCheck('/api/v1/rides/101');
}
