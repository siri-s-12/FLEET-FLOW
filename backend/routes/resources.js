const express = require("express");
const { db, admin } = require("../firebase-admin");
const { authenticate, requireRoles } = require("../middleware/authenticate");

const router = express.Router();

const schemas = {
  vehicles: {
    writers: ["Fleet Manager"],
    fields: ["vehicleId", "make", "model", "year", "status", "lastServiceDate", "assignedDriver", "notes"],
    required: ["vehicleId", "make", "model", "year"],
    numericFields: ["year"],
    statuses: ["Active", "In Maintenance", "Retired"],
  },
  drivers: {
    writers: ["Safety Officer"],
    fields: ["name", "licenseId", "licenseExpiry", "phone", "notes"],
    required: ["name", "licenseId", "licenseExpiry"],
  },
  trips: {
    writers: ["Dispatcher"],
    fields: ["vehicle", "driver", "origin", "destination", "departureDatetime", "cargoDescription", "cargoWeight", "estimatedArrival", "status"],
    required: ["vehicle", "driver", "origin", "destination", "departureDatetime"],
    numericFields: ["cargoWeight"],
    statuses: ["on trip", "completed", "aborted"],
  },
  maintenance: {
    writers: ["Fleet Manager", "Safety Officer"],
    fields: ["vehicle", "maintenanceType", "description", "scheduledDate", "estimatedCost", "actualCost", "technician", "status", "resolvedDate"],
    required: ["vehicle", "maintenanceType", "description", "scheduledDate"],
    numericFields: ["estimatedCost", "actualCost"],
    types: ["Scheduled", "Emergency", "Routine"],
    statuses: ["Scheduled", "In Progress", "Resolved", "Overdue"],
  },
  expenses: {
    writers: ["Finance Analyst"],
    fields: ["tripId", "category", "amount", "date", "description", "receiptRef"],
    required: ["tripId", "category", "amount", "date"],
    numericFields: ["amount"],
    categories: ["Fuel", "Maintenance", "Driver Pay", "Toll", "Loading/Unloading", "Miscellaneous"],
  },
};

function validateRecord(resource, input) {
  const schema = schemas[resource];
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Request body must be an object" };
  }

  const record = {};
  for (const field of schema.fields) {
    if (input[field] !== undefined) record[field] = input[field];
  }
  for (const field of schema.required) {
    const isNumericField = schema.numericFields?.includes(field);
    const value = record[field];
    if (isNumericField ? value === undefined || value === null || value === "" : typeof value !== "string" || !value.trim()) {
      return { error: `${field} is required` };
    }
  }
  for (const field of schema.fields) {
    const value = record[field];
    if (value !== undefined && value !== null) {
      if (schema.numericFields?.includes(field)) {
        if (typeof value !== "number" && typeof value !== "string") {
          return { error: `${field} must be a number` };
        }
      } else if (typeof value !== "string") {
        return { error: `${field} must be a string` };
      }
    }
    if (value !== undefined && typeof value === "string" && value.length > 2000) {
      return { error: `${field} exceeds the maximum length` };
    }
  }

  if (resource === "vehicles") {
    const year = Number(record.year);
    if (!Number.isInteger(year) || year < 1900 || year > new Date().getFullYear() + 1) {
      return { error: "year must be a valid four-digit year" };
    }
    record.year = year;
    record.status = record.status || "Active";
  }
  if (resource === "trips") {
    record.status = record.status || "on trip";
    if (record.cargoWeight !== undefined && record.cargoWeight !== null && record.cargoWeight !== "") {
      const weight = Number(record.cargoWeight);
      if (!Number.isFinite(weight) || weight < 0) return { error: "cargoWeight must be a non-negative number" };
      record.cargoWeight = weight;
    } else {
      record.cargoWeight = null;
    }
  }
  if (resource === "maintenance") {
    record.status = record.status || "Scheduled";
    for (const field of ["estimatedCost", "actualCost"]) {
      if (record[field] !== undefined && record[field] !== null && record[field] !== "") {
        const amount = Number(record[field]);
        if (!Number.isFinite(amount) || amount < 0) return { error: `${field} must be a non-negative number` };
        record[field] = amount;
      } else {
        record[field] = null;
      }
    }
  }
  if (resource === "expenses") {
    const amount = Number(record.amount);
    if (!Number.isFinite(amount) || amount <= 0) return { error: "amount must be greater than zero" };
    record.amount = amount;
  }

  for (const field of ["status", "maintenanceType", "category"]) {
    const allowed = schema[`${field === "maintenanceType" ? "types" : field === "category" ? "categories" : "statuses"}`];
    if (record[field] !== undefined && allowed && !allowed.includes(record[field])) {
      return { error: `Invalid ${field}` };
    }
  }

  return { record };
}

function scopedCollection(resource, businessKey) {
  return db.collection(resource).where("businessKey", "==", businessKey);
}

async function getDocument(resource, id, businessKey) {
  const snapshot = await db.collection(resource).doc(id).get();
  if (!snapshot.exists || snapshot.data().businessKey !== businessKey) return null;
  return snapshot;
}

async function validateReferences(resource, record, businessKey) {
  if (resource === "trips") {
    const [vehicleSnapshot, driverSnapshot] = await Promise.all([
      scopedCollection("vehicles", businessKey).where("vehicleId", "==", record.vehicle).limit(1).get(),
      scopedCollection("drivers", businessKey).where("name", "==", record.driver).limit(1).get(),
    ]);
    if (vehicleSnapshot.empty) return "Choose a vehicle registered to this organization";
    if (record.status === "on trip" && vehicleSnapshot.docs[0].data().status !== "Active") {
      return "Choose an active vehicle for an in-progress trip";
    }
    if (driverSnapshot.empty) return "Choose a registered driver from this organization";
  }
  if (resource === "maintenance") {
    const vehicleSnapshot = await scopedCollection("vehicles", businessKey)
      .where("vehicleId", "==", record.vehicle)
      .limit(1)
      .get();
    if (vehicleSnapshot.empty) return "Choose a vehicle registered to this organization";
  }
  if (resource === "expenses") {
    const trip = await getDocument("trips", record.tripId, businessKey);
    if (!trip) return "Choose a trip from this organization";
    record.tripNumber = trip.data().tripNumber ?? null;
  }
  return null;
}

router.use(authenticate);

for (const [resource, schema] of Object.entries(schemas)) {
  const collectionRouter = express.Router();

  collectionRouter.get("/", async (req, res, next) => {
    try {
      const snapshot = await scopedCollection(resource, req.user.businessKey).get();
      return res.json({ items: snapshot.docs.map((document) => ({ id: document.id, ...document.data() })) });
    } catch (error) {
      return next(error);
    }
  });

  collectionRouter.post("/", requireRoles(...schema.writers), async (req, res, next) => {
    const { error, record } = validateRecord(resource, req.body);
    if (error) return res.status(400).json({ error });

    try {
      if (resource === "vehicles") {
        const duplicate = await scopedCollection("vehicles", req.user.businessKey)
          .where("vehicleId", "==", record.vehicleId)
          .limit(1)
          .get();
        if (!duplicate.empty) return res.status(409).json({ error: "Vehicle ID is already in use" });
      }
      const referenceError = await validateReferences(resource, record, req.user.businessKey);
      if (referenceError) return res.status(400).json({ error: referenceError });
      if (resource === "expenses") record.loggedBy = req.user.userId;

      const documentData = {
        ...record,
        businessKey: req.user.businessKey,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      };
      if (resource === "trips") {
        documentData.dispatcherId = req.user.userId;
      }

      let reference;
      if (resource === "trips") {
        const counterId = `trip-counter-${Buffer.from(req.user.businessKey).toString("base64url")}`;
        const counterRef = db.collection("_metadata").doc(counterId);
        const tripCollection = db.collection(resource);
        const tripRef = tripCollection.doc();
        await db.runTransaction(async (transaction) => {
          const [existingTrips, counter] = await Promise.all([
            transaction.get(scopedCollection("trips", req.user.businessKey)),
            transaction.get(counterRef),
          ]);
          const highestExisting = existingTrips.docs.reduce((highest, document) => {
            return Math.max(highest, Number(document.data().tripNumber) || 0);
          }, 0);
          const nextNumber = Math.max(highestExisting, Number(counter.data()?.value) || 0) + 1;
          documentData.tripNumber = String(nextNumber);
          transaction.set(counterRef, { value: nextNumber });
          transaction.create(tripRef, documentData);
        });
        reference = tripRef;
      } else {
        reference = await db.collection(resource).add(documentData);
      }
      return res.status(201).json({ item: { id: reference.id, ...documentData, createdAt: new Date().toISOString() } });
    } catch (error) {
      return next(error);
    }
  });

  collectionRouter.put("/:id", requireRoles(...schema.writers), async (req, res, next) => {
    const { error, record } = validateRecord(resource, req.body);
    if (error) return res.status(400).json({ error });

    try {
      const document = await getDocument(resource, req.params.id, req.user.businessKey);
      if (!document) return res.status(404).json({ error: "Record not found" });
      if (resource === "vehicles") {
        const duplicate = await scopedCollection("vehicles", req.user.businessKey)
          .where("vehicleId", "==", record.vehicleId)
          .limit(1)
          .get();
        if (duplicate.docs.some((candidate) => candidate.id !== document.id)) {
          return res.status(409).json({ error: "Vehicle ID is already in use" });
        }
      }
      const referenceError = await validateReferences(resource, record, req.user.businessKey);
      if (referenceError) return res.status(400).json({ error: referenceError });
      const updated = { ...record, businessKey: req.user.businessKey };
      await document.ref.update(updated);
      return res.json({ item: { id: document.id, ...document.data(), ...updated } });
    } catch (error) {
      return next(error);
    }
  });

  collectionRouter.delete("/:id", requireRoles(...schema.writers), async (req, res, next) => {
    try {
      const document = await getDocument(resource, req.params.id, req.user.businessKey);
      if (!document) return res.status(404).json({ error: "Record not found" });
      await document.ref.delete();
      return res.status(204).end();
    } catch (error) {
      return next(error);
    }
  });

  router.use(`/${resource}`, collectionRouter);
}

module.exports = { router, validateRecord };
