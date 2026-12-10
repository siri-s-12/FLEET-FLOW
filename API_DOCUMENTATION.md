# FleetFlow API

Base URL in local development: `http://localhost:5000/api` (the frontend uses the Vite `/api` proxy).

JSON request bodies use `Content-Type: application/json`. Fleet resource routes require `Authorization: Bearer <token>`. Responses omit password hashes. Records are scoped to the authenticated user's `businessKey`.

## Health

### `GET /health`

Response `200`:

```json
{
  "status": "ok",
  "service": "FleetFlow API",
  "timestamp": "2026-03-01T10:00:00.000Z"
}
```

This confirms the HTTP process is running; it does not verify Firestore connectivity.

## Authentication

### `POST /auth/register`

Request:

```json
{
  "username": "Alice Manager",
  "userId": "alice-mgr",
  "role": "Fleet Manager",
  "businessKey": "BK-DEMO-999",
  "password": "a-local-demo-password"
}
```

Allowed roles: `Fleet Manager`, `Dispatcher`, `Safety Officer`, `Finance Analyst`. Passwords must contain at least eight characters. Dispatcher registration also requires `licenseId` and `licenseExpiry`.

Response `201`:

```json
{
  "success": true,
  "user": {
    "userId": "alice-mgr",
    "username": "Alice Manager",
    "role": "Fleet Manager",
    "businessKey": "BK-DEMO-999",
    "licenseId": "",
    "licenseExpiry": ""
  },
  "token": "<signed bearer token>"
}
```

Duplicate IDs return `409`; invalid input or business keys return `400`.

### `POST /auth/login`

Request:

```json
{ "userId": "alice-mgr", "password": "demo1234", "role": "Fleet Manager" }
```

Response `200` has the same `user` and `token` shape as registration. Invalid credentials return `401`.

### `POST /auth/validate-key`

Request: `{ "businessKey": "BK-DEMO-999" }`

Response: `{ "valid": true }` or `{ "valid": false }`.

### `GET /users/check-userid?userId=alice-mgr`

Response: `{ "available": true }`. Invalid user IDs return `400`.

## Fleet resources

For each resource below:

- `GET /<resource>` returns `{ "items": [...] }`.
- `POST /<resource>` creates a record and returns `201 { "item": {...} }`.
- `PUT /<resource>/:id` replaces the editable fields and returns `{ "item": {...} }`.
- `DELETE /<resource>/:id` returns `204` with no body.
- Missing/cross-organization records return `404`; invalid bodies return `400`; disallowed write roles return `403`.

The server assigns `id`, `businessKey`, and `createdAt`. Unknown client fields are discarded.

### Vehicles (`/vehicles`)

Write role: `Fleet Manager`.

```json
{
  "vehicleId": "VH-006",
  "make": "Tata",
  "model": "Prima 4928",
  "year": 2024,
  "status": "Active",
  "lastServiceDate": "2026-02-01",
  "assignedDriver": "Ravi Kumar",
  "notes": "Long-haul"
}
```

Required: `vehicleId`, `make`, `model`, `year`. Status values: `Active`, `In Maintenance`, `Retired`. Vehicle IDs are unique within a business.

### Drivers (`/drivers`)

Write role: `Safety Officer`.

```json
{
  "name": "Ravi Kumar",
  "licenseId": "DL-123",
  "licenseExpiry": "2027-03-15",
  "phone": "9876543210",
  "notes": "Long-haul driver"
}
```

Required: `name`, `licenseId`, `licenseExpiry`.

### Trips (`/trips`)

Write role: `Dispatcher`.

```json
{
  "vehicle": "VH-001",
  "driver": "Ravi Kumar",
  "origin": "Mumbai",
  "destination": "Delhi",
  "departureDatetime": "2026-03-01T06:00",
  "estimatedArrival": "2026-03-02T18:00",
  "cargoDescription": "Electronics",
  "cargoWeight": 18000,
  "status": "on trip"
}
```

Required: `vehicle`, `driver`, `origin`, `destination`, `departureDatetime`. Status values: `on trip`, `completed`, `aborted`. A trip must reference a registered driver and vehicle; vehicles assigned to an `on trip` trip must be `Active`. The API assigns the next trip number.

### Maintenance (`/maintenance`)

Write roles: `Fleet Manager`, `Safety Officer`.

```json
{
  "vehicle": "VH-001",
  "maintenanceType": "Scheduled",
  "description": "Oil change",
  "scheduledDate": "2026-03-10",
  "estimatedCost": 12000,
  "actualCost": null,
  "technician": "FleetCare",
  "status": "Scheduled",
  "resolvedDate": null
}
```

Required: `vehicle`, `maintenanceType`, `description`, `scheduledDate`. Types: `Scheduled`, `Emergency`, `Routine`. Status values: `Scheduled`, `In Progress`, `Resolved`, `Overdue`.

### Expenses (`/expenses`)

Write role: `Finance Analyst`.

```json
{
  "tripId": "<Firestore trip document ID>",
  "category": "Fuel",
  "amount": 15000,
  "date": "2026-03-01",
  "description": "Depot fill-up",
  "receiptRef": "REC-009"
}
```

Required: `tripId`, `category`, positive `amount`, `date`. The trip must belong to the same business. The API derives `tripNumber` and `loggedBy`.

## Error shape

Errors use `{ "error": "Readable explanation" }`. Authentication failures are `401`, role failures `403`, malformed JSON `400`, oversized request bodies `413`, and database operation failures `503`.
