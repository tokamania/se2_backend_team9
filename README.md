# UniRide AUTH – Backend (Team 9)

Software Engineering 2 (2026–2027) – REST API για το **UniRide AUTH**, πλατφόρμα carpooling
για τα μέλη του ΑΠΘ. Το frontend (React) βρίσκεται στο repo `se2_frontend_team9`.

## Τεχνολογίες
- Node.js + Express (ES modules)
- Swagger UI (`swagger-ui-express`) για την τεκμηρίωση του API
- Mock δεδομένα στη μνήμη (`models/mockData.js`) – προαιρετική σύνδεση MongoDB

## Εκτέλεση

Απαιτείται Node.js 20+.

```bash
npm install
copy .env.example .env      # Linux/macOS: cp .env.example .env
npm start                   # ή: npm run dev (αυτόματο restart με nodemon)
```

| URL | Περιγραφή |
|---|---|
| `http://localhost:5000/api/v1` | Base URL του API |
| `http://localhost:5000/api-docs` | Swagger UI (διαδραστική τεκμηρίωση, "Try it out") |
| `http://localhost:5000/api/v1/health` | Έλεγχος λειτουργίας |

Το OpenAPI αρχείο βρίσκεται στο [`docs/swagger.json`](docs/swagger.json).

### Μεταβλητές περιβάλλοντος (`.env`)
| Όνομα | Περιγραφή | Default |
|---|---|---|
| `PORT` | Θύρα του server | `5000` |
| `MONGO_URI` | Προαιρετικό. Αν μείνει κενό, ο server δουλεύει με τα mock δεδομένα | κενό |

> Τα δεδομένα ζουν στη μνήμη: κάθε restart του server τα επαναφέρει στην αρχική τους κατάσταση.

## Tests

[AVA](https://github.com/avajs/ava) για τα tests, [c8](https://github.com/bcoe/c8) για το coverage
και [got](https://github.com/sindresorhus/got) για τα HTTP requests (όπως στο Εργαστήριο 6).

```bash
npm test        # τρέχει όλα τα tests/**/*.test.js και τυπώνει πίνακα coverage
```

Η αναλυτική αναφορά coverage γράφεται στο `coverage/index.html` (δεν ανεβαίνει στο git).
Στόχος του 2ου παραδοτέου: **% Lines (All files) ≥ 80%**.

Για νέο αρχείο test, χρησιμοποιήστε τα κοινά hooks του `tests/setup.js`:

```js
import test from 'ava';
import { startServer, stopServer } from './setup.js';

test.before(startServer);
test.after.always(stopServer);

test('GET /api/v1/rides/search returns 200', async (t) => {
  const { statusCode, body } = await t.context.got('api/v1/rides/search');
  t.is(statusCode, 200);
  t.true(body.success);
});
```

- Το `t.context.got` δεν πετάει exception σε 4xx/5xx, οπότε ελέγχετε κατευθείαν το `statusCode`.
- Κάθε αρχείο test τρέχει σε δικό του process, με φρέσκα mock δεδομένα.
- Μέσα στο ίδιο αρχείο τα tests τρέχουν παράλληλα: για tests που αλλάζουν δεδομένα
  (POST/PUT/DELETE) χρησιμοποιήστε `test.serial`.
- Κάθε μέλος γράφει σε δικό του αρχείο (π.χ. `tests/rides.test.js`, `tests/users.test.js`)
  για να αποφεύγονται τα conflicts.

## Αυθεντικοποίηση (mock AUTH SSO – R-23)

Δεν υπάρχει πραγματικό login. Ο χρήστης ορίζεται ανά request με έναν από τους τρόπους:

1. Header `x-user-id: <userId>` (χρησιμοποιείται από το frontend)
2. Header `Authorization: Bearer mock-auth-sso-token-<userId>` (για τους χρήστες 1–3)
3. Χωρίς header → χρήστης **1**

| userId | Όνομα | Ρόλος | Χρήσιμο για |
|---|---|---|---|
| 1 | Georgios Papadopoulos | οδηγός & επιβάτης | οδηγός των διαδρομών 101 και 103 |
| 2 | Maria Papadaki | οδηγός & επιβάτης | οδηγός της διαδρομής 102 (women only) |
| 3 | Nikos Karagiannis | επιβάτης | αποδεκτός επιβάτης στις 101 και 103 (103 = ολοκληρωμένη) |
| 4 | Elena Dimitriou | επιβάτης | εκκρεμές αίτημα στη 102 |

`Authorization: Bearer invalid` επιστρέφει **401** (για δοκιμή).

## Μορφή απαντήσεων

Όλα τα endpoints επιστρέφουν το ίδιο envelope:

```json
{ "success": true,  "data": { "...": "..." }, "error": null, "message": "..." }
{ "success": false, "data": null, "error": { "code": "VALIDATION_ERROR", "details": null }, "message": "..." }
```

Κωδικοί σφαλμάτων: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`,
`409 CONFLICT`, `422 UNPROCESSABLE_ENTITY` (σχόλιο που παραβιάζει τους κανόνες κοινότητας).

## Endpoints

| Μέθοδος | Endpoint | Περιγραφή |
|---|---|---|
| GET | `/health` | Κατάσταση του server |
| GET | `/rides/search` | Αναζήτηση (`origin`, `date`, `arrivalTime`, `womenOnly`) |
| GET | `/rides/cost-estimate` | Προτεινόμενο κόστος ανά επιβάτη (`origin`, `destination`, `passengers`) |
| POST | `/rides` | Δημοσίευση διαδρομής (ο τρέχων χρήστης γίνεται οδηγός) |
| GET | `/rides/{rideId}` | Λεπτομέρειες διαδρομής |
| PUT | `/rides/{rideId}` | Ενημέρωση διαδρομής (μόνο ο οδηγός) |
| DELETE | `/rides/{rideId}` | Ακύρωση διαδρομής (μόνο ο οδηγός) |
| POST | `/rides/{rideId}/join-requests` | Αίτημα συμμετοχής (`PENDING`) |
| GET | `/rides/{rideId}/join-requests` | Αιτήματα μιας διαδρομής (μόνο ο οδηγός) |
| PUT | `/join-requests/{requestId}` | Αποδοχή/απόρριψη από τον οδηγό (`{ "decision": "ACCEPT" \| "REJECT" }`) |
| DELETE | `/join-requests/{requestId}` | Ακύρωση αιτήματος από τον επιβάτη |
| POST | `/ratings` | Αξιολόγηση συμμετέχοντα ολοκληρωμένης διαδρομής |
| GET | `/users/me` | Προφίλ τρέχοντος χρήστη |
| PUT | `/users/me` | Ενημέρωση προφίλ (π.χ. τηλέφωνο) |
| GET | `/users/{userId}` | Δημόσιο προφίλ – τηλέφωνο/email μόνο μετά από αποδεκτή κράτηση (GDPR, R-27) |
| GET | `/users/{userId}/ratings` | Αξιολογήσεις χρήστη (paginated: `page`, `pageSize`) |
| GET | `/users/me/notifications` | Ειδοποιήσεις (paginated, `unreadOnly`) |
| GET | `/users/me/favourite-routes` | Αγαπημένες διαδρομές |
| POST | `/users/me/favourite-routes` | Προσθήκη αγαπημένης διαδρομής |
| DELETE | `/users/me/favourite-routes/{favouriteRouteId}` | Διαγραφή αγαπημένης διαδρομής |

Όλα τα paths είναι σχετικά με το `/api/v1`. Πλήρη σχήματα αιτημάτων/απαντήσεων στο Swagger UI.

### Παράδειγμα
```bash
curl "http://localhost:5000/api/v1/rides/search?origin=Kamara&date=2026-11-25&arrivalTime=2026-11-25T09:00:00.000Z"
curl -X POST http://localhost:5000/api/v1/rides/101/join-requests -H "x-user-id: 4" -H "Content-Type: application/json" -d "{}"
```

## Δομή

```
config/        σταθερές (constants.js), σύνδεση βάσης (database.js)
controllers/   χειρισμός HTTP request/response
docs/          swagger.json (OpenAPI 3)
middleware/    auth (mock SSO), centralized error handler, logger
models/        mock δεδομένα
routes/        Express routers (όλα συνδέονται στο routes/index.js)
services/      επιχειρησιακή λογική (rides, users, bookings/ratings)
utils/         απαντήσεις (envelope), validators, helpers (pagination)
app.js         ρύθμιση Express & middleware
server.js      εκκίνηση του server
```

## Performance Testing (k6)

Οι έλεγχοι απόδοσης (Dynamic Testing) υλοποιούνται με το **k6** στον φάκελο `tests/k6/` και τρέχουν στο CI/CD pipeline (`.github/workflows/ci-cd.yml`, job `performance`). Στοχεύουν **αποκλειστικά** το Backend API που σηκώνεται στον GitHub runner (`http://127.0.0.1:5000`) και **ποτέ** το deployment στο Render, λόγω των ορίων bandwidth του free plan.

### Επιλεγμένα Routes

Επιλέχθηκαν δύο read-only (`GET`) endpoints με πραγματική λογική (τα επαναλαμβανόμενα requests δεν αλλοιώνουν τα mock δεδομένα στη μνήμη και εκτελούνται με τον default mock user χωρίς auth headers):

| Ρόλος | Endpoint (σχετικό με `/api/v1`) | Είδος Tests | Σχέση με ΜΛΑ | Υπεύθυνος / Task |
|---|---|---|---|---|
| **Route A** | `GET /rides/search?origin=Kalamaria` | Load & Spike | **R-24** (αναζήτηση/φιλτράρισμα), **R-25** | `AthThanos` (7.3) |
| **Route B** | `GET /rides/101` | Load & Spike | **R-25** (αξιοπιστία υπό φορτίο) | `MitsosMav` (7.4) |

> Το `tests/k6/smoke.js` (`GET /api/v1/health`) χρησιμοποιείται για τον αρχικό έλεγχο λειτουργίας του k6 job στο CI (Task 7.1).

### Μη-Λειτουργικές Απαιτήσεις (ΜΛΑ) & k6 Thresholds

Με βάση τις καταγεγραμμένες ΜΛΑ του project (`R-23`–`R-27`):

| ΜΛΑ / Πηγή | Στόχος | Threshold στο k6 | Σημείωση |
|---|---|---|---|
| **R-24** – Χρόνος απόκρισης (Load) | Το 95% των αποκρίσεων σε `< 500 ms` | `http_req_duration: ['p(95)<500']` | Αφήνει περιθώριο για δίκτυο & frontend ώστε το σύνολο να μένει κάτω από 1 s |
| **R-24** – Χρόνος απόκρισης (Spike) | Το 95% των αποκρίσεων σε `< 1000 ms` | `http_req_duration: ['p(95)<1000']` | Καλύπτει το όριο του 1 s υπό απότομη αιχμή |
| **R-25** – Ποσοστό σφαλμάτων | `< 1%` αποτυχημένα HTTP αιτήματα | `http_req_failed: ['rate<0.01']` | Προσέγγιση της διαθεσιμότητας 99% σε συνθήκες αιχμής |
| **R-25** – Ορθότητα απόκρισης | `> 99%` αποκρίσεις με HTTP `200` και `success: true` | `checks: ['rate>0.99']` | Έλεγχος του κοινού response envelope του API |
| **Ταυτόχρονοι χρήστες (VUs)** | Σταθερό φορτίο (Load) & αιχμή (Spike) κάτω από το όριο του runner | `stages` / `vus` στο **~80%** του μετρημένου ορίου | Η ακριβής τιμή VUs προκύπτει από τις μετρήσεις των Tasks 7.3 & 7.4 |

Οι υπόλοιπες ΜΛΑ (`R-23` AUTH SSO, `R-26` responsive UI, `R-27` GDPR) δεν αφορούν performance testing του backend και καλύπτονται από το auth middleware, το frontend και τα AVA tests αντίστοιχα. Σε περίπτωση που κάποιο threshold δεν ικανοποιείται στον runner, μειώνεται ο αριθμός VUs αντί να τροποποιηθεί ο κώδικας της εφαρμογής.

### Τοπική εκτέλεση

1. Ξεκίνα το backend: `npm start`
2. Σε δεύτερο τερματικό, τρέξε το script (π.χ. `k6 run tests/k6/smoke.js`).

### Μετρήσεις Ορίου Αντοχής – Route B (`GET /api/v1/rides/101`, Task 7.4)

Οι μετρήσεις εκτελέστηκαν στον GitHub Actions runner (`ubuntu-latest`) με στόχο το τοπικό backend (`http://127.0.0.1:5000`), χρησιμοποιώντας εκθετική αύξηση VUs και πιο λεπτομερή αναζήτηση κοντά στο όριο αντοχής.

#### Load Test (`tests/k6/ride-details-load.js` – thresholds: `p(95) < 500 ms`, `http_req_failed < 1%`, `checks > 99%`)

| VUs | p(95) | Σφάλματα (`http_req_failed`) | Checks | Έσπασε; |
|---|---|---|---|---|
| 10 | 1.10 ms | 0.00% | 100.00% | Όχι |
| 100 | 0.88 ms | 0.00% | 100.00% | Όχι |
| 1.000 | 1.25 ms | 0.00% | 100.00% | Όχι |
| 2.000 | 4.53 ms | 0.00% | 100.00% | Όχι |
| 4.000 | 5.45 ms | 0.00% | 100.00% | Όχι |
| 6.000 | 107.78 ms | 0.00% | 100.00% | Όχι |
| 8.000 | 222.38 ms / 3.84 s* | 0.00% / 0.72% | 100.00% / 99.27% | **Ασταθές** (`p(95) >= 500 ms` σε επαναληπτικό run) |
| 10.000 | 310.34 ms | 0.22% | 99.77% | Οριακό (εμφάνιση σφαλμάτων) |
| 11.000 | 13.20 s | 0.92% | 99.07% | **Ναι** (`p(95) >= 500 ms`) |

* **Σταθερό όριο Load:** **6.000 VUs** (παρότι σε μεμονωμένο run έφτασε έως 10.000 VUs, στην επαλήθευση στα 8.000 VUs το `p(95)` ανέβηκε στα `3.84 s` λόγω διακύμανσης CPU του shared GitHub runner).
* **Τελική ρύθμιση CI (~80%):** **4.800 VUs** (`5s` ramp-up, `10s` hold, `5s` ramp-down), μειώνοντας τα VUs σύμφωνα με τις οδηγίες του project ώστε το CI να περνάει σταθερά.

#### Spike Test (`tests/k6/ride-details-spike.js` – thresholds: `p(95) < 1000 ms`, `http_req_failed < 1%`, `checks > 99%`)

| Spike VUs | p(95) | Σφάλματα (`http_req_failed`) | Checks | Έσπασε; |
|---|---|---|---|---|
| 6.000 | 157.74 ms | 0.00% | 100.00% | Όχι |
| 8.000 | 11.00 s | 0.78% | 99.21% | **Ναι** (`p(95) >= 1000 ms`) |

* **Μέγιστο όριο Spike:** 6.000 VUs (έσπασε στα 8.000 VUs λόγω της απότομης ανόδου μέσα σε 3 s).
* **Τελική ρύθμιση CI (~80%):** **4.800 VUs** (`5s` baseline στα 5 VUs, `3s` άνοδος, `10s` αιχμή, `3s` πτώση, `5s` ανάκαμψη).