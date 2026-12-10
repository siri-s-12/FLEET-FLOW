const test = require("node:test");
const assert = require("node:assert/strict");
const { validateRecord } = require("../routes/resources");

test("vehicle validation normalizes year and applies the default status", () => {
  const result = validateRecord("vehicles", {
    vehicleId: "VH-006",
    make: "Tata",
    model: "Prima",
    year: "2024",
    ignoredClientField: "not persisted",
  });

  assert.deepEqual(result.record, {
    vehicleId: "VH-006",
    make: "Tata",
    model: "Prima",
    year: 2024,
    status: "Active",
  });
});

test("invalid resource data is rejected before database access", () => {
  assert.equal(validateRecord("vehicles", { vehicleId: "VH-001" }).error, "make is required");
  assert.equal(validateRecord("vehicles", {
    vehicleId: "VH-001",
    make: "Tata",
    model: "Truck",
    year: "not-a-year",
  }).error, "year must be a valid four-digit year");
  assert.equal(validateRecord("trips", {
    vehicle: "VH-001",
    driver: "Ravi",
    origin: "Mumbai",
    destination: "Delhi",
    departureDatetime: "2026-03-01T10:00",
    status: "pending",
  }).error, "Invalid status");
});

test("expense validation rejects zero, negative and non-numeric amounts", () => {
  const base = { tripId: "trip-1", category: "Fuel", date: "2026-03-01" };
  assert.equal(validateRecord("expenses", { ...base, amount: 0 }).error, "amount must be greater than zero");
  for (const amount of [-1, "bad"]) {
    assert.equal(validateRecord("expenses", { ...base, amount }).error, "amount must be greater than zero");
  }
});

test("unknown fields are not copied into persisted resource data", () => {
  const result = validateRecord("drivers", {
    name: "Ravi Kumar",
    licenseId: "DL-123",
    licenseExpiry: "2027-01-01",
    businessKey: "attacker-controlled",
    role: "Fleet Manager",
  });

  assert.deepEqual(result.record, {
    name: "Ravi Kumar",
    licenseId: "DL-123",
    licenseExpiry: "2027-01-01",
  });
});

test("resource fields reject unexpected object values", () => {
  const result = validateRecord("drivers", {
    name: "Ravi Kumar",
    licenseId: "DL-123",
    licenseExpiry: "2027-01-01",
    notes: { unexpected: "object" },
  });

  assert.equal(result.error, "notes must be a string");
});

test("maintenance records allow null optional date and cost fields", () => {
  const result = validateRecord("maintenance", {
    vehicle: "VH-001",
    maintenanceType: "Scheduled",
    description: "Oil change",
    scheduledDate: "2026-03-10",
    estimatedCost: null,
    actualCost: null,
    resolvedDate: null,
    status: "Scheduled",
  });

  assert.equal(result.error, undefined);
  assert.equal(result.record.resolvedDate, null);
  assert.equal(result.record.actualCost, null);
});
