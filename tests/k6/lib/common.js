/**
 * Κοινές βοηθητικές συναρτήσεις για όλα τα k6 scripts (Load & Spike tests).
 * Κρατούν σε ένα σημείο τη διεύθυνση του backend και τους ελέγχους της απάντησης,
 * ώστε τα scripts να μην επαναλαμβάνουν τον ίδιο κώδικα.
 */
import http from 'k6/http';
import { check, sleep } from 'k6';

// Πάντα το backend του runner / τοπικό server, ποτέ το Render
export const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:5000';

// Thresholds αξιοπιστίας της R-25, κοινά σε Load και Spike tests
export const RELIABILITY_THRESHOLDS = {
  http_req_failed: ['rate<0.01'],
  checks: ['rate>0.99'],
};

// Ασφαλής έλεγχος του JSON envelope χωρίς exception σε περίπτωση αποτυχίας σύνδεσης
const isSuccessEnvelope = (res) => {
  try {
    return res.json('success') === true;
  } catch {
    return false;
  }
};

/**
 * Ένα GET αίτημα ενός εικονικού χρήστη: έλεγχος status 200 και success: true,
 * και παύση 1 s πριν από την επόμενη επανάληψη.
 *
 * @param {string} path - Διαδρομή μετά το BASE_URL (π.χ. '/api/v1/rides/101')
 * @param {Object} [params] - Προαιρετικές παράμετροι του http.get (π.χ. { timeout: '5s' })
 */
export function getAndCheck(path, params = {}) {
  const res = http.get(`${BASE_URL}${path}`, params);
  check(res, {
    'status is 200': (r) => r.status === 200,
    'response success is true': (r) => r.status === 200 && isSuccessEnvelope(r),
  });
  sleep(1);
}
