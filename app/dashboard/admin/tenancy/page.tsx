"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Badge from "@/components/ui/Badge";
import { useAuth } from "@/context/AuthContext";
import { billingApi, leaseApi, propertyApi, userApi } from "@/lib/services";
import type { Invoice, InvoiceStatus, Payment, Property, TenantAssignmentSummary, Unit, User } from "@/types";
import AssignTenantModal from "./AssignTenantModal";

const KES = (v: number) =>
  `KES ${v.toLocaleString("en-KE", { minimumFractionDigits: 2 })}`;

const invoiceBadge = (status: InvoiceStatus) => {
  if (status === "PAID") return "green";
  if (status === "OVERDUE") return "red";
  return "yellow";
};

type UnitWithPayment = {
  unit: Unit;
  latestInvoice: Invoice | null;
  latestPayment: Payment | null;
  remaining: number;
};

export default function AdminTenancyOccupancyPage() {
  const { user, isReady } = useAuth();
  const router = useRouter();

  const [properties, setProperties] = useState<Property[]>([]);
  const [unitsByProperty, setUnitsByProperty] = useState<Record<number, Unit[]>>({});
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [tenants, setTenants] = useState<User[]>([]);
  const [agents, setAgents] = useState<User[]>([]);
  const [tenantAssignments, setTenantAssignments] = useState<TenantAssignmentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedPropertyIds, setExpandedPropertyIds] = useState<Set<number>>(new Set());

  const toggleProperty = (id: number) => {
    setExpandedPropertyIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignForm, setAssignForm] = useState({ tenantId: "", unitId: "", startDate: "", endDate: "" });
  const [assignLoading, setAssignLoading] = useState(false);
  const [assignError, setAssignError] = useState("");

  const [assignAgentPropertyId, setAssignAgentPropertyId] = useState<number | null>(null);
  const [selectedAgentId, setSelectedAgentId] = useState("");
  const [assignAgentLoading, setAssignAgentLoading] = useState(false);
  const [assignAgentError, setAssignAgentError] = useState("");

  useEffect(() => {
    if (isReady && user && user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
      router.replace("/auth/login");
    }
  }, [isReady, user, router]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    const adminId = (user?.role === "ADMIN" || user?.role === "SUPER_ADMIN") ? user.id : undefined;
    try {
      const [propRes, invoiceRes, paymentRes] = await Promise.all([
        propertyApi.list(adminId),
        billingApi.listInvoices(adminId),
        billingApi.listPayments(adminId),
      ]);

      const [tenantsRes, assignmentsRes, agentsRes] = await Promise.all([
        userApi.listByRole("TENANT", 0, 500),
        leaseApi.tenantAssignments(adminId),
        userApi.listByRole("AGENT", 0, 500),
      ]);

      const loadedProperties = propRes.success ? propRes.data : [];
      setProperties(loadedProperties);
      if (invoiceRes.success) setInvoices(Array.isArray(invoiceRes.data) ? invoiceRes.data : (invoiceRes.data.content ?? []));
      if (paymentRes.success) setPayments(Array.isArray(paymentRes.data) ? paymentRes.data : (paymentRes.data.content ?? []));
      if (tenantsRes.success) setTenants(Array.isArray(tenantsRes.data) ? tenantsRes.data : (tenantsRes.data.content ?? []));
      if (agentsRes.success) setAgents(Array.isArray(agentsRes.data) ? agentsRes.data : (agentsRes.data.content ?? []));
      if (assignmentsRes.success) setTenantAssignments(assignmentsRes.data);

      const unitResponses = await Promise.all(
        loadedProperties.map((p) => propertyApi.listUnits(p.id)),
      );
      const next: Record<number, Unit[]> = {};
      loadedProperties.forEach((p, idx) => {
        next[p.id] = unitResponses[idx].success ? unitResponses[idx].data : [];
      });
      setUnitsByProperty(next);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const stats = useMemo(() => {
    const allUnits = Object.values(unitsByProperty).flat();
    const occupied = allUnits.filter((u) => u.status === "OCCUPIED").length;
    const vacant = allUnits.filter((u) => u.status === "VACANT").length;
    const pendingOrOverdue = invoices.filter((i) => i.status === "PENDING" || i.status === "OVERDUE").length;

    return {
      properties: properties.length,
      units: allUnits.length,
      occupied,
      vacant,
      pendingOrOverdue,
    };
  }, [properties, unitsByProperty, invoices]);

  const paymentStatusText = (u: UnitWithPayment) => {
    if (u.unit.status === "VACANT") return "N/A (Vacant Unit)";
    if (!u.latestInvoice) return "No Invoice";
    if (u.latestInvoice.status === "PAID") return "Paid";
    if (u.latestInvoice.status === "OVERDUE") return `Overdue (${KES(u.remaining)})`;
    return `Pending (${KES(u.remaining)})`;
  };

  const paymentStatusClass = (u: UnitWithPayment) => {
    if (u.unit.status === "VACANT") return "bg-gray-100 text-gray-600";
    if (!u.latestInvoice) return "bg-slate-100 text-slate-700";
    if (u.latestInvoice.status === "PAID") return "bg-emerald-100 text-emerald-700";
    if (u.latestInvoice.status === "OVERDUE") return "bg-rose-100 text-rose-700";
    return "bg-amber-100 text-amber-700";
  };

  const unitsWithPaymentData = (propertyId: number): UnitWithPayment[] => {
    const units = unitsByProperty[propertyId] ?? [];
    return units.map((unit) => {
      const unitInvoices = invoices
        .filter((inv) => inv.lease?.unit?.id === unit.id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      const latestInvoice = unitInvoices[0] ?? null;

      const latestPayment = payments
        .filter((p) => p.invoice?.id === latestInvoice?.id)
        .sort((a, b) => new Date(b.paidAt ?? b.createdAt).getTime() - new Date(a.paidAt ?? a.createdAt).getTime())[0] ?? null;

      const remaining = latestInvoice
        ? Math.max(0, Number(latestInvoice.amount) - Number(latestInvoice.paidAmount ?? 0))
        : 0;

      return { unit, latestInvoice, latestPayment, remaining };
    });
  };

  const openAssignModal = (unitId: number) => {
    setAssignError("");
    setAssignForm({ tenantId: "", unitId: String(unitId), startDate: "", endDate: "" });
    setShowAssignModal(true);
  };

  const handleAssignAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignAgentPropertyId || !selectedAgentId) return;
    setAssignAgentError("");
    setAssignAgentLoading(true);
    try {
      await propertyApi.assignAgent(assignAgentPropertyId, Number(selectedAgentId));
      setAssignAgentPropertyId(null);
      setSelectedAgentId("");
      await fetchData();
    } catch {
      setAssignAgentError("Failed to assign agent. Please try again.");
    } finally {
      setAssignAgentLoading(false);
    }
  };

  const handleAssignTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    setAssignError("");
    setAssignLoading(true);
    try {
      await leaseApi.create({
        tenantId: Number(assignForm.tenantId),
        unitId: Number(assignForm.unitId),
        startDate: assignForm.startDate,
        endDate: assignForm.endDate,
      });
      setShowAssignModal(false);
      setAssignForm({ tenantId: "", unitId: "", startDate: "", endDate: "" });
      await fetchData();
    } catch {
      setAssignError("Failed to assign tenant. Check unit availability and dates.");
    } finally {
      setAssignLoading(false);
    }
  };

  if (!isReady || !user) return null;

  return (
    <div className="flex flex-col flex-1 overflow-y-auto">
      <Navbar title="Tenancy / Occupancy" />
      <main className="flex-1 p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          <div className="rounded-xl border bg-indigo-50 border-indigo-100 p-4 shadow-sm">
            <p className="text-xs uppercase tracking-wide text-indigo-500 mb-1">Properties</p>
            <p className="text-xl font-bold text-indigo-700">{loading ? "..." : stats.properties}</p>
          </div>
          <div className="rounded-xl border bg-sky-50 border-sky-100 p-4 shadow-sm">
            <p className="text-xs uppercase tracking-wide text-sky-500 mb-1">Units</p>
            <p className="text-xl font-bold text-sky-700">{loading ? "..." : stats.units}</p>
          </div>
          <div className="rounded-xl border bg-emerald-50 border-emerald-100 p-4 shadow-sm">
            <p className="text-xs uppercase tracking-wide text-emerald-500 mb-1">Occupied</p>
            <p className="text-xl font-bold text-emerald-700">{loading ? "..." : stats.occupied}</p>
          </div>
          <div className="rounded-xl border bg-slate-50 border-slate-100 p-4 shadow-sm">
            <p className="text-xs uppercase tracking-wide text-slate-500 mb-1">Vacant</p>
            <p className="text-xl font-bold text-slate-700">{loading ? "..." : stats.vacant}</p>
          </div>
          <div className="rounded-xl border bg-amber-50 border-amber-100 p-4 shadow-sm">
            <p className="text-xs uppercase tracking-wide text-amber-500 mb-1">Pending/Overdue Invoices</p>
            <p className="text-xl font-bold text-amber-700">{loading ? "..." : stats.pendingOrOverdue}</p>
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-gray-500">Loading tenancy data...</p>
        ) : properties.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-100 p-6 text-sm text-gray-500 shadow-sm">
            No properties found.
          </div>
        ) : (
          <div className="space-y-6">
            {properties.map((property) => {
              const rows = unitsWithPaymentData(property.id);
              const occupied = rows.filter((r) => r.unit.status === "OCCUPIED").length;
              const totalUnits = rows.length;
              const occupancy = totalUnits === 0 ? 0 : Math.round((occupied / totalUnits) * 100);

              return (
                <section key={property.id} className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                  <div
                    className="px-6 py-4 border-b border-gray-100 cursor-pointer hover:bg-gray-50 transition select-none"
                    onClick={() => toggleProperty(property.id)}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                          {property.name}
                          <span className="text-gray-400 text-base">{expandedPropertyIds.has(property.id) ? "▲" : "▼"}</span>
                        </h3>
                        <p className="text-sm text-gray-500">{property.location}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="inline-flex rounded-full px-2.5 py-1 bg-indigo-100 text-indigo-700 font-medium">
                          Owner: {property.owner?.fullName ?? "-"}
                        </span>
                        {property.agent ? (
                          <span className="inline-flex rounded-full px-2.5 py-1 bg-cyan-100 text-cyan-700 font-medium">
                            Agent: {property.agent.fullName}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); setAssignAgentPropertyId(property.id); setSelectedAgentId(""); setAssignAgentError(""); }}
                            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 bg-orange-100 text-orange-700 font-medium hover:bg-orange-200 transition border border-orange-200"
                          >
                            Agent: Unassigned · <span className="underline">Assign</span>
                          </button>
                        )}
                        <span className="inline-flex rounded-full px-2.5 py-1 bg-emerald-100 text-emerald-700 font-medium">
                          Occupancy: {occupied}/{totalUnits} ({occupancy}%)
                        </span>
                      </div>
                    </div>
                  </div>

                  {expandedPropertyIds.has(property.id) && (rows.length === 0 ? (
                    <p className="p-6 text-sm text-gray-500">No units added to this property yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                          <tr>
                            <th className="px-5 py-3 text-left">Unit</th>
                            <th className="px-5 py-3 text-left">Occupancy Status</th>
                            <th className="px-5 py-3 text-left">Tenant</th>
                            <th className="px-5 py-3 text-left">Tenant Phone</th>
                            <th className="px-5 py-3 text-left">Payment Status</th>
                            <th className="px-5 py-3 text-left">Invoice</th>
                            <th className="px-5 py-3 text-left">Latest Payment</th>
                            <th className="px-5 py-3 text-left">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {rows.map((row) => {
                            const invoiceTenant = row.latestInvoice?.lease?.tenant;
                            const assignment = tenantAssignments.find((a) => a.unitId === row.unit.id && a.assignmentStatus === "ASSIGNED");
                            const assignedTenant = assignment ? tenants.find((t) => t.id === assignment.tenantId) : undefined;
                            const tenantName = invoiceTenant?.fullName ?? assignedTenant?.fullName ?? null;
                            const tenantPhone = invoiceTenant?.phoneNumber ?? assignedTenant?.phoneNumber ?? null;
                            return (
                              <tr key={row.unit.id} className="hover:bg-gray-50 transition">
                                <td className="px-5 py-3">
                                  <p className="font-medium text-gray-800">{row.unit.unitNumber}</p>
                                  <p className="text-xs text-gray-500">Rent: {KES(Number(row.unit.rentAmount))}</p>
                                </td>
                                <td className="px-5 py-3">
                                  <span
                                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                                      row.unit.status === "OCCUPIED"
                                        ? "bg-emerald-100 text-emerald-700"
                                        : "bg-slate-100 text-slate-700"
                                    }`}
                                  >
                                    {row.unit.status}
                                  </span>
                                </td>
                                <td className="px-5 py-3 text-gray-700">
                                  {tenantName ?? "-"}
                                </td>
                                <td className="px-5 py-3 text-gray-700">
                                  {tenantPhone ?? "-"}
                                </td>
                                <td className="px-5 py-3">
                                  <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${paymentStatusClass(row)}`}>
                                    {paymentStatusText(row)}
                                  </span>
                                </td>
                                <td className="px-5 py-3">
                                  {row.latestInvoice ? (
                                    <div className="space-y-1">
                                      <p className="text-xs text-gray-600">INV-{row.latestInvoice.id}</p>
                                      <Badge label={row.latestInvoice.status} variant={invoiceBadge(row.latestInvoice.status)} />
                                      <p className="text-xs text-gray-500">Due: {new Date(row.latestInvoice.dueDate).toLocaleDateString()}</p>
                                    </div>
                                  ) : (
                                    <span className="text-xs text-gray-500">No invoice</span>
                                  )}
                                </td>
                                <td className="px-5 py-3 text-xs text-gray-600">
                                  {row.latestPayment ? (
                                    <div>
                                      <p>{KES(Number(row.latestPayment.amount))}</p>
                                      <p>{row.latestPayment.method}</p>
                                      <p>{new Date(row.latestPayment.paidAt ?? row.latestPayment.createdAt).toLocaleDateString()}</p>
                                    </div>
                                  ) : (
                                    "-"
                                  )}
                                </td>
                                <td className="px-5 py-3">
                                  {row.unit.status === "VACANT" ? (
                                    <button
                                      onClick={() => openAssignModal(row.unit.id)}
                                      className="text-xs text-blue-600 hover:underline font-medium"
                                    >
                                      Assign Tenant
                                    </button>
                                  ) : (
                                    <span className="text-xs text-slate-400">Already occupied</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ))}
                </section>
              );
            })}
          </div>
        )}
      </main>

      {showAssignModal && (
        <AssignTenantModal
          tenants={tenants}
          form={assignForm}
          loading={assignLoading}
          error={assignError}
          onFormChange={(field, value) => setAssignForm((prev) => ({ ...prev, [field]: value }))}
          onSubmit={handleAssignTenant}
          onClose={() => setShowAssignModal(false)}
        />
      )}

      {assignAgentPropertyId !== null && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">Assign Agent</h3>
              <button onClick={() => setAssignAgentPropertyId(null)} className="text-gray-400 hover:text-gray-600 text-xl leading-none">&times;</button>
            </div>
            <p className="text-sm text-gray-500 mb-4">
              Select an agent to manage <span className="font-medium text-gray-700">{properties.find((p) => p.id === assignAgentPropertyId)?.name}</span>.
            </p>
            <form onSubmit={handleAssignAgent} className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Agent</label>
                <select
                  required
                  value={selectedAgentId}
                  onChange={(e) => setSelectedAgentId(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select agent...</option>
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>{a.fullName} ({a.email})</option>
                  ))}
                </select>
              </div>
              {assignAgentError && <p className="text-red-500 text-sm">{assignAgentError}</p>}
              <button
                type="submit"
                disabled={assignAgentLoading}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg py-2 transition disabled:opacity-60"
              >
                {assignAgentLoading ? "Assigning..." : "Assign Agent"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
