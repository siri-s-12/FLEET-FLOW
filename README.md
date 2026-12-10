# FleetFlow

FleetFlow is the existing fleet and transport management prototype, updated to route application data through an authenticated Express API backed by Cloud Firestore.

## Features and implementation status

| Module | Current implementation |
|---|---|
| Authentication | Registration and login, bcrypt password hashes, eight-hour signed bearer tokens, session-scoped browser login |
| Vehicles | Tenant-scoped list and create/update/delete; duplicate ID and status validation |
| Drivers | Tenant-scoped list and create/update/delete; license details and derived performance metrics |
| Trips | Tenant-scoped list and create/update/delete; vehicle/driver allocation, status and trip-number assignment |
| Maintenance | Tenant-scoped list and create/update/delete; vehicle relationship and status validation |
| Expenses | Tenant-scoped list and create/update/delete; trip relationship and amount validation |
| Dashboard and analytics | Calculated from saved trips, vehicles, maintenance and expenses |
| Customer, shipment, delivery and cargo records | Not implemented in this repository; no such API or data model is provided |

The UI has no search/filter controls or report-export workflow. Analytics are displayed in the application and are not downloadable reports.

## Technology stack

- Frontend: React 18, React Router 6, Vite 5, Tailwind CSS 3, Axios
- Backend: Node.js, Express 4, Firebase Admin SDK, Cloud Firestore, bcrypt, jsonwebtoken
- Database: Cloud Firestore. The application does not include a local database or Docker configuration.

The browser no longer connects directly to Firestore. It sends API requests to `/api`; the backend authenticates the user, applies role checks and scopes records using the business key in the signed token.

## Repository layout

```text
src/
  components/       Shared layout, navigation and UI
  context/          Browser authentication state
  lib/              API client and API resource loading hook
  pages/             Login, dashboard, vehicle, trip, maintenance,
                     expense, driver performance and analytics screens
backend/
  middleware/        JWT authentication and role authorization
  routes/            Authentication, user lookup and fleet CRUD endpoints
  test/              Backend validation tests
  firebase-admin.js  Firestore Admin SDK initialization
  seed.js            Optional Firestore demo data
```

## Requirements and setup

- Node.js 22 or newer and npm (the current Firebase Admin SDK requires Node 22)
- A Firebase project with Cloud Firestore enabled
- A Firebase service account with permission to access that Firestore database

The service account credentials are server-only. Do not put them in the frontend or commit them.

1. Install frontend and backend dependencies from their respective directories:

   ```sh
   npm install
   cd backend
   npm install
   ```

2. Create `backend/.env` from the example:

   ```sh
   cp backend/.env.example backend/.env
   ```

   Set `FIREBASE_SERVICE_ACCOUNT_PATH` to a private service-account JSON file in `backend/`, or configure `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY`. Remove the unused credential options from `.env`. Application Default Credentials can also be used with `FIREBASE_PROJECT_ID`.

   The helper `npm run setup-firebase` detects a service-account JSON file and prints only its local file path, never its private key.

   Generate a unique token-signing secret and put the result in `JWT_SECRET`:

   ```sh
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

   Set `VALID_BUSINESS_KEYS` to the comma-separated registration keys you intend to use. For the seeded demo account, include `BK-DEMO-999`. These shared registration keys are not account passwords; replace them for any non-demo deployment.

3. Start the backend in one terminal:

   ```sh
   cd backend
   npm run dev
   ```

4. Start the frontend in a second terminal from the repository root:

   ```sh
   npm run dev
   ```

5. Open **http://localhost:5173**. The backend health endpoint is **http://localhost:5000/api/health**. Vite proxies `/api` requests to `http://localhost:5000`. If port 5000 is already in use, set `PORT=5001` in `backend/.env` and `VITE_API_PROXY_TARGET=http://localhost:5001` in the root `.env`.

If the backend reports missing or invalid Firebase configuration, the API process may still serve its health endpoint, but database-backed login and CRUD operations will not work until valid Firestore credentials are configured. The project has no offline/mock database mode.

## Demo data and account

After configuring Firestore credentials, run:

```sh
cd backend
npm run seed
```

The seed script replaces records for the `BK-DEMO-999` business key in its demo collections, so only run it against a database where replacing that demo tenant's data is acceptable. Demo accounts use password `demo1234`:

| User ID | Role |
|---|---|
| `alice-mgr` | Fleet Manager |
| `bob-dispatch` | Dispatcher |
| `carol-safety` | Safety Officer |
| `dave-finance` | Finance Analyst |

The demo data is stored in Firestore and remains after browser refreshes and server restarts.

## API

All fleet resource endpoints require `Authorization: Bearer <token>`. Resource reads are limited to the token's business key; writes additionally require the module's role. See [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) for request and response examples.

| Endpoint | Methods |
|---|---|
| `/api/health` | GET |
| `/api/auth/register` | POST |
| `/api/auth/login` | POST |
| `/api/auth/validate-key` | POST |
| `/api/users/check-userid` | GET |
| `/api/vehicles` | GET, POST; `/api/vehicles/:id` | PUT, DELETE |
| `/api/drivers` | GET, POST; `/api/drivers/:id` | PUT, DELETE |
| `/api/trips` | GET, POST; `/api/trips/:id` | PUT, DELETE |
| `/api/maintenance` | GET, POST; `/api/maintenance/:id` | PUT, DELETE |
| `/api/expenses` | GET, POST; `/api/expenses/:id` | PUT, DELETE |

## Testing

From the repository root:

```sh
npm run build
```

From `backend/`:

```sh
npm test
npm run test-firebase
```

`npm test` runs the backend's local resource-validation tests. `npm run test-firebase` accesses Firestore and is meaningful only after configuring real credentials; it performs a temporary write/read/delete check.

## Known limitations and audit notes

- Firestore is an external dependency. Valid project credentials and an enabled database are required; neither is included in the repository.
- Customer management, shipment/delivery tracking, cargo records, and a standalone transport-order model are absent. Existing trips serve as the dispatch/order records.
- Reports are on-screen aggregates only. There is no export, search or filtering feature in the current UI.
- Existing UI route guards and API role checks cover distinct layers; only backend checks are security boundaries.
- Role selection during registration is protected by possession of a configured shared business key. Use private keys and provision registration codes carefully.
- JWTs expire after eight hours. Browser auth state is scoped to the current tab session.
- No Docker setup or pre-existing automated Firestore integration suite is included.
