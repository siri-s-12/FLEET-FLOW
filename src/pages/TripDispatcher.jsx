import { useState, useEffect } from "react";
import AppShell from "../components/AppShell";
import { useSearchParams } from "react-router-dom";
import { api, getApiError } from "../lib/api";
import { useApiResource } from "../lib/useApiResource";

const STATUS_OPTIONS = ["on trip", "completed", "aborted"];

function StatusBadge({ status }) {
  const map = {
    "on trip": "bg-blue-100 text-blue-700",
    completed: "bg-green-100 text-green-700",
    aborted: "bg-red-100 text-red-700",
  };
  return (
    <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${map[status] ?? "bg-gray-100 text-gray-600"}`}>
      {status}
    </span>
  );
}

const EMPTY_FORM = {
  vehicle: "", driver: "", origin: "", destination: "", departureDatetime: "",
  cargoDescription: "", cargoWeight: "", estimatedArrival: "", status: "on trip",
};

export default function TripDispatcher() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { items: trips, loading, error: loadError, refresh: refreshTrips } = useApiResource("trips");
  const { items: vehicles, loading: vehiclesLoading, error: vehiclesError } = useApiResource("vehicles");
  const { items: drivers, loading: driversLoading, error: driversError } = useApiResource("drivers");
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const activeVehicles = vehicles.filter((vehicle) => vehicle.status === "Active");
  const selectableVehicles = editId
    ? vehicles.filter((vehicle) => vehicle.status === "Active" || vehicle.vehicleId === form.vehicle)
    : activeVehicles;

  useEffect(() => {
    if (searchParams.get("action") === "new") {
      setEditId(null); setForm(EMPTY_FORM); setError(""); setShowModal(true);
      setSuccessMessage("");
      setSearchParams((current) => {
        const next = new URLSearchParams(current);
        next.delete("action");
        return next;
      }, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const openAdd = () => {
    setEditId(null);
    setForm(EMPTY_FORM);
    setError("");
    setSuccessMessage("");
    setShowModal(true);
  };
  const openEdit = (t) => {
    setEditId(t.id);
    setForm({
      vehicle: t.vehicle || "", driver: t.driver || "", origin: t.origin || "",
      destination: t.destination || "", departureDatetime: t.departureDatetime || "",
      cargoDescription: t.cargoDescription || "", cargoWeight: t.cargoWeight ?? "",
      estimatedArrival: t.estimatedArrival || "", status: t.status || "on trip",
    });
    setError("");
    setSuccessMessage("");
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this trip?")) return;
    setError("");
    try {
      await api.remove("trips", id);
      await refreshTrips();
      setSuccessMessage("Trip deleted successfully.");
    } catch (e) {
      setError(getApiError(e));
    }
  };

  const canSave = Boolean(
    !saving &&
    !vehiclesLoading &&
    !driversLoading &&
    !vehiclesError &&
    !driversError &&
    selectableVehicles.some((vehicle) => vehicle.vehicleId === form.vehicle) &&
    drivers.some((driver) => driver.name === form.driver) &&
    form.origin.trim() &&
    form.destination.trim() &&
    form.departureDatetime
  );

  const handleSave = async (event) => {
    event.preventDefault();
    if (!canSave) return;
    setError("");
    setSuccessMessage("");
    setSaving(true);
    try {
      const data = {
        vehicle: form.vehicle, driver: form.driver, origin: form.origin,
        destination: form.destination, departureDatetime: form.departureDatetime,
        cargoDescription: form.cargoDescription, estimatedArrival: form.estimatedArrival,
        status: form.status,
        cargoWeight: form.cargoWeight ? Number(form.cargoWeight) : null,
      };
      if (editId) {
        await api.update("trips", editId, data);
      } else {
        await api.create("trips", data);
      }
      setShowModal(false);
      await refreshTrips();
      setSuccessMessage(editId ? "Trip updated successfully." : "Trip created successfully.");
    } catch (e) {
      setError(getApiError(e));
    } finally {
      setSaving(false);
    }
  };

  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-2xl font-bold text-gray-800">Trip Dispatcher</h1>
          <button onClick={openAdd} className="btn-primary text-sm">+ New Trip</button>
        </div>

        {successMessage && (
          <p role="status" className="mb-4 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">
            {successMessage}
          </p>
        )}

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          {(error || loadError || vehiclesError || driversError) && (
            <p className="px-6 py-3 text-sm text-red-600">{error || loadError || vehiclesError || driversError}</p>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wider">
                  <th className="px-6 py-3 font-semibold">Trip #</th>
                  <th className="px-6 py-3 font-semibold">Vehicle</th>
                  <th className="px-6 py-3 font-semibold">Driver</th>
                  <th className="px-6 py-3 font-semibold">Route</th>
                  <th className="px-6 py-3 font-semibold">Departure</th>
                  <th className="px-6 py-3 font-semibold">Status</th>
                  <th className="px-6 py-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {loading ? (
                  <tr><td colSpan={7} className="px-6 py-12 text-center text-gray-400 text-sm">Loading trips…</td></tr>
                ) : trips.length === 0 ? (
                  <tr><td colSpan={7} className="px-6 py-12 text-center text-gray-400 text-sm">No trips dispatched yet.</td></tr>
                ) : trips.map((t) => (
                  <tr key={t.id} className="hover:bg-gray-50 transition-colors duration-100">
                    <td className="px-6 py-4 font-medium text-gray-800">#{t.tripNumber || t.id?.slice(0, 6)}</td>
                    <td className="px-6 py-4 text-gray-600">{t.vehicle}</td>
                    <td className="px-6 py-4 text-gray-600">{t.driver}</td>
                    <td className="px-6 py-4 text-gray-600">{t.origin} → {t.destination}</td>
                    <td className="px-6 py-4 text-gray-600">{t.departureDatetime || "—"}</td>
                    <td className="px-6 py-4"><StatusBadge status={t.status} /></td>
                    <td className="px-6 py-4 flex gap-2">
                      <button onClick={() => openEdit(t)} className="text-xs text-green-600 hover:underline cursor-pointer">Edit</button>
                      <button onClick={() => handleDelete(t.id)} className="text-xs text-red-500 hover:underline cursor-pointer">Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm">
            <form onSubmit={handleSave} className="bg-white rounded-xl shadow-xl w-full max-w-lg mx-4 p-6 max-h-[90vh] overflow-y-auto">
              <h2 id="trip-modal-title" className="text-lg font-bold text-gray-800 mb-4">{editId ? "Edit Trip" : "New Trip"}</h2>
              {error && <p className="error-msg mb-3">{error}</p>}
              {(vehiclesError || driversError) && (
                <p role="alert" className="mb-3 text-sm text-red-600">
                  {vehiclesError || driversError}
                </p>
              )}
              {!vehiclesLoading && !driversLoading && !vehiclesError && !driversError && (!selectableVehicles.length || !drivers.length) && (
                <p role="status" className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
                  {!selectableVehicles.length && !drivers.length
                    ? "No active vehicles or drivers are registered for this organization yet. Ask a Fleet Manager to add an active vehicle and a Safety Officer to add a driver."
                    : !selectableVehicles.length
                      ? "No active vehicles are available for this organization. Ask a Fleet Manager to register or reactivate a vehicle."
                      : "No drivers are registered for this organization yet. Ask a Safety Officer to add one."}
                </p>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="trip-vehicle" className="form-label">Vehicle *</label>
                  <select
                    id="trip-vehicle"
                    className="input-field w-full"
                    value={form.vehicle}
                    onChange={(e) => set("vehicle", e.target.value)}
                    disabled={vehiclesLoading || Boolean(vehiclesError) || selectableVehicles.length === 0}
                    required
                  >
                    <option value="">
                      {vehiclesLoading
                        ? "Loading vehicles…"
                        : selectableVehicles.length
                          ? "Select vehicle"
                          : vehicles.length
                            ? "No active vehicles available"
                            : "No vehicles available"}
                    </option>
                    {selectableVehicles.map((v) => <option key={v.id} value={v.vehicleId}>{v.vehicleId} — {v.make} {v.model}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="trip-driver" className="form-label">Driver *</label>
                  <select
                    id="trip-driver"
                    className="input-field w-full"
                    value={form.driver}
                    onChange={(e) => set("driver", e.target.value)}
                    disabled={driversLoading || Boolean(driversError) || drivers.length === 0}
                    required
                  >
                    <option value="">
                      {driversLoading ? "Loading drivers…" : drivers.length ? "Select driver" : "No drivers available"}
                    </option>
                    {drivers.map((driver) => <option key={driver.id} value={driver.name}>{driver.name}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="trip-origin" className="form-label">Origin *</label>
                  <input id="trip-origin" className="input-field w-full" value={form.origin} onChange={(e) => set("origin", e.target.value)} required />
                </div>
                <div>
                  <label htmlFor="trip-destination" className="form-label">Destination *</label>
                  <input id="trip-destination" className="input-field w-full" value={form.destination} onChange={(e) => set("destination", e.target.value)} required />
                </div>
                <div>
                  <label htmlFor="trip-departure" className="form-label">Departure *</label>
                  <input id="trip-departure" type="datetime-local" className="input-field w-full" value={form.departureDatetime} onChange={(e) => set("departureDatetime", e.target.value)} required />
                </div>
                <div>
                  <label htmlFor="trip-estimated-arrival" className="form-label">Estimated Arrival</label>
                  <input id="trip-estimated-arrival" type="datetime-local" className="input-field w-full" value={form.estimatedArrival} onChange={(e) => set("estimatedArrival", e.target.value)} />
                </div>
                <div>
                  <label htmlFor="trip-cargo-description" className="form-label">Cargo Description</label>
                  <input id="trip-cargo-description" className="input-field w-full" value={form.cargoDescription} onChange={(e) => set("cargoDescription", e.target.value)} />
                </div>
                <div>
                  <label htmlFor="trip-cargo-weight" className="form-label">Cargo Weight (kg)</label>
                  <input id="trip-cargo-weight" type="number" min="0" className="input-field w-full" value={form.cargoWeight} onChange={(e) => set("cargoWeight", e.target.value)} />
                </div>
                <div>
                  <label htmlFor="trip-status" className="form-label">Status</label>
                  <select id="trip-status" className="input-field w-full" value={form.status} onChange={(e) => set("status", e.target.value)}>
                    {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button type="button" onClick={() => setShowModal(false)} className="btn-outlined text-sm" disabled={saving}>Cancel</button>
                <button type="submit" disabled={!canSave} className={canSave ? "btn-primary text-sm" : "btn-disabled text-sm"}>
                  {saving ? "Saving…" : "Save"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
