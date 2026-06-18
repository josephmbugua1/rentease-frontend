"use client";

import axios from "axios";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import { useAuth } from "@/context/AuthContext";
import { billingApi, leaseApi, propertyApi } from "@/lib/services";
import type { Property, TenantAssignmentSummary, Unit, WaterMeterRecord } from "@/types";

const KES = (v: number) =>
  `KES ${v.toLocaleString("en-KE", { minimumFractionDigits: 2 })}`;

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString("en-KE", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

const parseAmount = (value: string) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
};

const extractApiError = (error: unknown, fallback: string) => {
  if (axios.isAxiosError(error)) {
    return (
      (error.response?.data as { message?: string } | undefined)?.message ??
      fallback
    );
  }
  return fallback;
};

export default function AgentBillingPage() {
  const { user, isReady } = useAuth();
  const router = useRouter();

  const [properties, setProperties] = useState<Property[]>([]);
  const [unitsByProperty, setUnitsByProperty] = useState<Record<number, Unit[]>>({});
  const [assignments, setAssignments] = useState<TenantAssignmentSummary[]>([]);
  const [selectedPropertyId, setSelectedPropertyId] = useState<number | null>(null);
  const [selectedUnitId, setSelectedUnitId] = useState<number | null>(null);
  const [initialReadingByUnitId, setInitialReadingByUnitId] = useState<Record<number, string>>({});
  const [currentReadingByUnitId, setCurrentReadingByUnitId] = useState<Record<number, string>>({});
  const [meterRecordsByUnitId, setMeterRecordsByUnitId] = useState<Record<number, WaterMeterRecord[]>>({});

  const [loading, setLoading] = useState(true);
  const [formLoading, setFormLoading] = useState(false);
  const [vacateLoading, setVacateLoading] = useState(false);
  const [vacateConfirm, setVacateConfirm] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({
    dueDate: "",
    rentAmount: "0",
    garbageCharge: "0",
    waterCharge: "0",
    internetCharge: "0",
    serviceCharge: "0",
    deposit: "0",
  });

  useEffect(() => {
    if (
      isReady &&
      user &&
      user.role !== "AGENT" &&
      user.role !== "ADMIN" &&
      user.role !== "SUPER_ADMIN"
    ) {
      router.replace(user.role === "TENANT" ? "/dashboard/tenant" : "/dashboard/owner");
    }
  }, [isReady, user, router]);

  const assignedTenants = useMemo(
    () => assignments.filter((a) => a.assignmentStatus === "ASSIGNED" && a.leaseId !== null),
    [assignments],
  );

  const assignmentByUnitId = useMemo(
    () =>
      new Map(
        assignedTenants
          .filter((assignment) => assignment.unitId != null)
          .map((assignment) => [assignment.unitId as number, assignment]),
      ),
    [assignedTenants],
  );

  const apartments = useMemo(() => {
    return properties
      .map((property) => ({
        property,
        units: (unitsByProperty[property.id] ?? [])
          .slice()
          .sort((a, b) => a.unitNumber.localeCompare(b.unitNumber, undefined, { numeric: true })),
      }))
      .sort((a, b) => a.property.name.localeCompare(b.property.name));
  }, [properties, unitsByProperty]);

  const selectedApartment = useMemo(
    () => apartments.find((apartment) => apartment.property.id === selectedPropertyId) ?? null,
    [apartments, selectedPropertyId],
  );

  const selectedUnit = useMemo(
    () => selectedApartment?.units.find((unit) => unit.id === selectedUnitId) ?? null,
    [selectedApartment, selectedUnitId],
  );

  const selectedAssignment = useMemo(() => {
    if (!selectedUnit) return null;
    return assignmentByUnitId.get(selectedUnit.id) ?? null;
  }, [assignmentByUnitId, selectedUnit]);

  const selectedUnitRecords = useMemo(() => {
    if (!selectedUnit) return [];
    return meterRecordsByUnitId[selectedUnit.id] ?? [];
  }, [meterRecordsByUnitId, selectedUnit]);

  const fetchUnitMeterRecords = useCallback(async (unitId: number) => {
    try {
      const response = await propertyApi.listUnitMeterReadingRecords(unitId);
      if (response.success) {
        setMeterRecordsByUnitId((prev) => ({
          ...prev,
          [unitId]: response.data,
        }));
      }
    } catch {
      // Keep billing workflow usable even when history fetch fails.
    }
  }, []);

  const getInitialReadingForUnit = useCallback(
    (unit: Unit) => {
      const value = initialReadingByUnitId[unit.id];
      if (value != null && value !== "") return Number(value);
      return Number(unit.currentWaterReading ?? 0);
    },
    [initialReadingByUnitId],
  );

  const getCurrentReadingForUnit = useCallback(
    (unit: Unit) => {
      const value = currentReadingByUnitId[unit.id];
      if (value != null && value !== "") return Number(value);
      return Number(unit.currentWaterReading ?? 0);
    },
    [currentReadingByUnitId],
  );

  const getWaterChargeForUnit = useCallback(
    (unit: Unit) => {
      const initial = getInitialReadingForUnit(unit);
      const current = getCurrentReadingForUnit(unit);
      const rate = Number(unit.waterUnitRate ?? 0);
      return Math.max(0, current - initial) * rate;
    },
    [getCurrentReadingForUnit, getInitialReadingForUnit],
  );

  const totalAmount =
    parseAmount(form.rentAmount) +
    parseAmount(form.garbageCharge) +
    parseAmount(form.waterCharge) +
    parseAmount(form.internetCharge) +
    parseAmount(form.serviceCharge) +
    parseAmount(form.deposit);

  const fetchData = useCallback(async () => {
    if (!user) return;

    setLoading(true);
    setError("");

    const adminId = user.role === "ADMIN" || user.role === "SUPER_ADMIN" ? user.id : undefined;
    const agentId = user.role === "AGENT" ? user.id : undefined;

    try {
      const [assignmentsRes, propertiesRes] = await Promise.all([
        leaseApi.tenantAssignments(adminId, agentId),
        agentId != null ? propertyApi.listByAgent(agentId) : propertyApi.list(adminId),
      ]);

      if (assignmentsRes.success) {
        setAssignments(assignmentsRes.data);
      }

      if (propertiesRes.success) {
        setProperties(propertiesRes.data);

        const unitsRes = await Promise.all(
          propertiesRes.data.map((property) => propertyApi.listUnits(property.id)),
        );

        const next: Record<number, Unit[]> = {};
        propertiesRes.data.forEach((property, i) => {
          next[property.id] = unitsRes[i].success ? unitsRes[i].data : [];
        });
        setUnitsByProperty(next);
      }
    } catch (err) {
      setError(extractApiError(err, "Failed to load apartment billing data."));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (apartments.length === 0) {
      setSelectedPropertyId(null);
      setSelectedUnitId(null);
      return;
    }

    if (selectedPropertyId == null) {
      setSelectedUnitId(null);
      return;
    }

    if (!apartments.some((apartment) => apartment.property.id === selectedPropertyId)) {
      setSelectedPropertyId(null);
      setSelectedUnitId(null);
      return;
    }

    const currentApartment = apartments.find((apartment) => apartment.property.id === selectedPropertyId);
    if (!currentApartment?.units.some((unit) => unit.id === selectedUnitId)) {
      setSelectedUnitId(currentApartment?.units[0]?.id ?? null);
    }
  }, [apartments, selectedPropertyId, selectedUnitId]);

  useEffect(() => {
    if (!selectedUnit) return;

    setForm((prev) => ({
      ...prev,
      rentAmount:
        selectedAssignment?.rentAmount != null
          ? String(selectedAssignment.rentAmount)
          : String(selectedUnit.rentAmount),
      garbageCharge: String(selectedUnit.garbagePrice ?? 0),
      waterCharge: String(getWaterChargeForUnit(selectedUnit)),
    }));
  }, [selectedAssignment, selectedUnit, getWaterChargeForUnit]);

  const handleSelectUnit = (unit: Unit) => {
    setSelectedUnitId(unit.id);
    fetchUnitMeterRecords(unit.id);
    const assignment = assignmentByUnitId.get(unit.id) ?? null;
    setForm((prev) => ({
      ...prev,
      rentAmount: assignment?.rentAmount != null ? String(assignment.rentAmount) : String(unit.rentAmount),
      garbageCharge: String(unit.garbagePrice ?? 0),
      waterCharge: String(getWaterChargeForUnit(unit)),
    }));
  };

  const handleReadingChange = (unitId: number, value: string) => {
    setCurrentReadingByUnitId((prev) => ({ ...prev, [unitId]: value }));

    if (selectedUnitId === unitId && selectedUnit) {
      const initialTyped = initialReadingByUnitId[unitId];
      const initial = initialTyped != null && initialTyped !== ""
        ? Number(initialTyped)
        : Number(selectedUnit.currentWaterReading ?? 0);
      const current = Number(value || (selectedUnit.currentWaterReading ?? 0));
      const rate = Number(selectedUnit.waterUnitRate ?? 0);
      setForm((prev) => ({
        ...prev,
        waterCharge: String(Math.max(0, current - initial) * rate),
      }));
    }
  };

  const handleInitialReadingChange = (unitId: number, value: string) => {
    setInitialReadingByUnitId((prev) => ({ ...prev, [unitId]: value }));

    if (selectedUnitId === unitId && selectedUnit) {
      const initial = Number(value || (selectedUnit.currentWaterReading ?? 0));
      const current = Number(currentReadingByUnitId[unitId] || (selectedUnit.currentWaterReading ?? 0));
      const rate = Number(selectedUnit.waterUnitRate ?? 0);
      setForm((prev) => ({
        ...prev,
        waterCharge: String(Math.max(0, current - initial) * rate),
      }));
    }
  };

  useEffect(() => {
    if (!selectedUnit) return;
    const initialValue = initialReadingByUnitId[selectedUnit.id];
    const currentValue = currentReadingByUnitId[selectedUnit.id];
    if (initialValue == null || initialValue === "") {
      setInitialReadingByUnitId((prev) => ({
        ...prev,
        [selectedUnit.id]: String(selectedUnit.currentWaterReading ?? 0),
      }));
    }
    if (currentValue == null || currentValue === "") {
      setCurrentReadingByUnitId((prev) => ({
        ...prev,
        [selectedUnit.id]: String(selectedUnit.currentWaterReading ?? 0),
      }));
    }
  }, [currentReadingByUnitId, initialReadingByUnitId, selectedUnit]);

  useEffect(() => {
    if (!selectedUnit) return;
    if ((meterRecordsByUnitId[selectedUnit.id] ?? []).length > 0) return;
    fetchUnitMeterRecords(selectedUnit.id);
  }, [fetchUnitMeterRecords, meterRecordsByUnitId, selectedUnit]);

  const handleVacateUnit = async () => {
    if (!selectedAssignment?.leaseId) return;
    setVacateLoading(true);
    setError("");
    setSuccess("");
    try {
      await leaseApi.vacate(selectedAssignment.leaseId);
      setSuccess(`Unit ${selectedAssignment.unitNumber ?? ""} has been vacated.`);
      setSelectedUnitId(null);
      setVacateConfirm(false);
      await fetchData();
    } catch (err) {
      setError(extractApiError(err, "Failed to vacate unit."));
      setVacateConfirm(false);
    } finally {
      setVacateLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccess("");
    setError("");

    if (!selectedAssignment?.leaseId || !selectedUnit) {
      setError("Please select an occupied unit to bill.");
      return;
    }

    const initialReading = getInitialReadingForUnit(selectedUnit);
    const currentReading = getCurrentReadingForUnit(selectedUnit);
    if (currentReading < initialReading) {
      setError("Current reading cannot be lower than initial reading.");
      return;
    }

    setFormLoading(true);
    try {
      await billingApi.createInvoice({
        leaseId: selectedAssignment.leaseId,
        dueDate: form.dueDate,
        rentAmount: parseAmount(form.rentAmount),
        garbageCharge: parseAmount(form.garbageCharge),
        waterCharge: getWaterChargeForUnit(selectedUnit),
        internetCharge: parseAmount(form.internetCharge),
        serviceCharge: parseAmount(form.serviceCharge),
        deposit: parseAmount(form.deposit),
      });

      await propertyApi.updateUnitMeterReading(selectedUnit.id, {
        previousWaterReading: initialReading,
        currentWaterReading: currentReading,
      });

      await fetchUnitMeterRecords(selectedUnit.id);

      setSuccess("Invoice assigned successfully.");
      setForm((prev) => ({
        ...prev,
        dueDate: "",
        internetCharge: "0",
        serviceCharge: "0",
        deposit: "0",
      }));

      await fetchData();
    } catch (err) {
      setError(extractApiError(err, "Failed to assign invoice."));
    } finally {
      setFormLoading(false);
    }
  };

  return (
    <div className="flex flex-col flex-1 overflow-y-auto">
      <Navbar title="Billing" />
      <main className="flex-1 p-6 space-y-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
          <div>
            <h2 className="font-semibold text-gray-700">Apartments</h2>
            <p className="text-sm text-gray-500">
              All apartments are listed first. Open one and bill units with meter readings and default garbage pricing.
            </p>
          </div>

          {loading ? (
            <p className="text-gray-400">Loading apartments...</p>
          ) : apartments.length === 0 ? (
            <p className="text-gray-400">No apartments found.</p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {apartments.map((apartment) => {
                  const selected = apartment.property.id === selectedPropertyId;
                  return (
                    <button
                      key={apartment.property.id}
                      onClick={() => setSelectedPropertyId(apartment.property.id)}
                      className={`text-left rounded-lg border px-4 py-3 transition ${
                        selected
                          ? "border-blue-300 bg-blue-50"
                          : "border-gray-200 hover:border-blue-200 hover:bg-blue-50/40"
                      }`}
                    >
                      <p className={`font-medium ${selected ? "text-blue-900" : "text-gray-800"}`}>
                        {apartment.property.name}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">{apartment.units.length} total unit(s)</p>
                    </button>
                  );
                })}
              </div>

              <div className="overflow-x-auto rounded-lg border border-gray-100">
                {!selectedApartment ? (
                  <div className="px-4 py-8 text-sm text-gray-500">
                    Click an apartment above to view unit billing.
                  </div>
                ) : (
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                      <tr>
                        <th className="px-4 py-3 text-left">Unit</th>
                        <th className="px-4 py-3 text-left">Tenant</th>
                        <th className="px-4 py-3 text-left">Status</th>
                        <th className="px-4 py-3 text-left">Default Rent</th>
                        <th className="px-4 py-3 text-left">Garbage</th>
                        <th className="px-4 py-3 text-left">Water/Unit</th>
                        <th className="px-4 py-3 text-left">Initial Read</th>
                        <th className="px-4 py-3 text-left">Current Read</th>
                        <th className="px-4 py-3 text-left">Water Bill</th>
                        <th className="px-4 py-3 text-left">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {selectedApartment.units.map((unit) => {
                        const assignment = assignmentByUnitId.get(unit.id) ?? null;
                        const selected = unit.id === selectedUnitId;
                        const initialReading = getInitialReadingForUnit(unit);
                        const currentReading = currentReadingByUnitId[unit.id] ?? "";
                        const waterCharge = getWaterChargeForUnit(unit);

                        return (
                          <tr key={unit.id} className={selected ? "bg-blue-50" : "hover:bg-gray-50 transition"}>
                            <td className="px-4 py-3 text-gray-700 font-medium">{unit.unitNumber}</td>
                            <td className="px-4 py-3 text-gray-700">{assignment?.tenantName ?? "-"}</td>
                            <td className="px-4 py-3 text-gray-700">{unit.status}</td>
                            <td className="px-4 py-3 text-gray-700">
                              {assignment?.rentAmount != null ? KES(Number(assignment.rentAmount)) : KES(Number(unit.rentAmount))}
                            </td>
                            <td className="px-4 py-3 text-gray-700">{KES(Number(unit.garbagePrice ?? 0))}</td>
                            <td className="px-4 py-3 text-gray-700">{KES(Number(unit.waterUnitRate ?? 0))}</td>
                            <td className="px-4 py-3">
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={initialReadingByUnitId[unit.id] ?? ""}
                                onChange={(e) => handleInitialReadingChange(unit.id, e.target.value)}
                                className="w-28 border border-gray-300 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                              />
                            </td>
                            <td className="px-4 py-3">
                              <input
                                type="number"
                                min={String(initialReading)}
                                step="0.01"
                                value={currentReadingByUnitId[unit.id] ?? ""}
                                onChange={(e) => handleReadingChange(unit.id, e.target.value)}
                                className="w-28 border border-gray-300 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                              />
                            </td>
                            <td className="px-4 py-3 text-gray-700">{KES(waterCharge)}</td>
                            <td className="px-4 py-3">
                              <button
                                onClick={() => handleSelectUnit(unit)}
                                disabled={!assignment}
                                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                                  selected
                                    ? "bg-blue-600 text-white"
                                    : "bg-blue-100 text-blue-700 hover:bg-blue-200 disabled:bg-gray-100 disabled:text-gray-400"
                                }`}
                              >
                                {selected ? "Selected" : assignment ? "Bill Unit" : "Vacant"}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
          <h2 className="font-semibold text-gray-700 mb-3">Bill Selected Unit</h2>

          {loading ? (
            <p className="text-gray-400">Loading...</p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-2">
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-gray-800">
                      {selectedAssignment && selectedUnit
                        ? `${selectedAssignment.propertyName ?? selectedUnit.property?.name ?? "-"} / Unit ${selectedUnit.unitNumber}`
                        : "No unit selected"}
                    </p>
                    <p className="text-gray-600 mt-1">
                      {selectedAssignment
                        ? `Tenant: ${selectedAssignment.tenantName}`
                        : "Choose an apartment and click Bill Unit on one occupied unit."}
                    </p>
                  </div>

                  {/* Vacate Unit button */}
                  {selectedAssignment && (
                    <div className="flex-shrink-0">
                      {vacateConfirm ? (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={handleVacateUnit}
                            disabled={vacateLoading}
                            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-60 transition"
                          >
                            {vacateLoading ? "Vacating..." : "Confirm Vacate"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setVacateConfirm(false)}
                            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-100 transition"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setVacateConfirm(true)}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-100 text-red-700 hover:bg-red-200 border border-red-200 transition"
                        >
                          Vacate Unit
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-0.5">Due Date <span className="text-gray-400 font-normal">(optional)</span></label>
                <input
                  type="date"
                  value={form.dueDate}
                  onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 space-y-2">
                <p className="text-sm font-semibold text-gray-700">Water Meter Reading</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Initial Reading</label>
                    <input
                      required={!!selectedUnit}
                      type="number"
                      min="0"
                      step="0.01"
                      value={selectedUnit ? (initialReadingByUnitId[selectedUnit.id] ?? "") : ""}
                      onChange={(e) => selectedUnit && handleInitialReadingChange(selectedUnit.id, e.target.value)}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Current Reading</label>
                    <input
                      required={!!selectedUnit}
                      type="number"
                      min={selectedUnit ? String(getInitialReadingForUnit(selectedUnit)) : "0"}
                      step="0.01"
                      value={selectedUnit ? (currentReadingByUnitId[selectedUnit.id] ?? "") : ""}
                      onChange={(e) => selectedUnit && handleReadingChange(selectedUnit.id, e.target.value)}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
                {selectedUnit && (() => {
                  const init = getInitialReadingForUnit(selectedUnit);
                  const curr = getCurrentReadingForUnit(selectedUnit);
                  const consumed = Math.max(0, curr - init);
                  const rate = Number(selectedUnit.waterUnitRate ?? 0);
                  return (
                    <div className="flex items-center justify-between rounded-md bg-blue-50 border border-blue-100 px-3 py-1.5 text-xs">
                      <span className="text-gray-600">Consumed: <span className="font-semibold text-gray-800">{consumed.toFixed(2)} units</span></span>
                      <span className="text-gray-600">Rate: <span className="font-semibold text-gray-800">KES {rate.toFixed(2)}/unit</span></span>
                      <span className="text-blue-700 font-bold">Charge: KES {(consumed * rate).toFixed(2)}</span>
                    </div>
                  );
                })()}
                <p className="text-xs text-gray-500">
                  Water charge is auto-calculated from readings and the unit water rate.
                </p>

                <div className="rounded-lg border border-gray-200 bg-white p-3">
                  <p className="text-xs uppercase tracking-wide text-gray-500 mb-2">Saved Water Records</p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="text-gray-500 bg-gray-50">
                        <tr>
                          <th className="px-2 py-2 text-left">Recorded At</th>
                          <th className="px-2 py-2 text-left">Previous</th>
                          <th className="px-2 py-2 text-left">Current</th>
                          <th className="px-2 py-2 text-left">Consumed</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {selectedUnit && (() => {
                          const init = getInitialReadingForUnit(selectedUnit);
                          const curr = getCurrentReadingForUnit(selectedUnit);
                          const consumed = Math.max(0, curr - init);
                          return (
                            <tr className="bg-amber-50">
                              <td className="px-2 py-2 text-amber-600 font-medium italic">Pending (current)</td>
                              <td className="px-2 py-2 text-gray-700">{init.toFixed(2)}</td>
                              <td className="px-2 py-2 text-gray-700">{curr.toFixed(2)}</td>
                              <td className="px-2 py-2 font-semibold text-amber-700">{consumed.toFixed(2)}</td>
                            </tr>
                          );
                        })()}
                        {selectedUnitRecords.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="px-2 py-2 text-gray-400">No water reading records yet for this unit.</td>
                          </tr>
                        ) : (
                          selectedUnitRecords.slice(0, 5).map((record) => (
                            <tr key={record.id}>
                              <td className="px-2 py-2 text-gray-700">{formatDateTime(record.recordedAt)}</td>
                              <td className="px-2 py-2 text-gray-700">{Number(record.previousReading).toFixed(2)}</td>
                              <td className="px-2 py-2 text-gray-700">{Number(record.currentReading).toFixed(2)}</td>
                              <td className="px-2 py-2 font-semibold text-blue-700">{Number(record.consumption).toFixed(2)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>


              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-0.5">Rent (KES)</label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.rentAmount}
                    onChange={(e) => setForm({ ...form, rentAmount: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-0.5">Garbage (KES)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.garbageCharge}
                    onChange={(e) => setForm({ ...form, garbageCharge: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-0.5">Water (KES)</label>
                  <input
                    readOnly
                    value={form.waterCharge}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-gray-100 text-gray-600"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-0.5">Internet (KES)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.internetCharge}
                    onChange={(e) => setForm({ ...form, internetCharge: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-0.5">Service Charge (KES)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.serviceCharge}
                    onChange={(e) => setForm({ ...form, serviceCharge: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-0.5">Deposit (KES)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.deposit}
                    onChange={(e) => setForm({ ...form, deposit: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-blue-100 bg-blue-50 p-2">
                <p className="text-xs uppercase tracking-wide text-blue-700 mb-1">Total</p>
                <p className="text-lg font-bold text-blue-900">{KES(totalAmount)}</p>
              </div>

              {error && <p className="text-red-500 text-sm">{error}</p>}
              {success && <p className="text-green-600 text-sm">{success}</p>}

              <button
                type="submit"
                disabled={formLoading || !selectedAssignment}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg py-2 transition disabled:opacity-60"
              >
                {formLoading ? "Assigning..." : "Assign Invoice To Unit"}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
