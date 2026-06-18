"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Navbar from "@/components/layout/Navbar";
import Badge from "@/components/ui/Badge";
import StatCard from "@/components/ui/StatCard";
import { billingApi, leaseApi, maintenanceApi, exitRequestApi } from "@/lib/services";
import type {
  ExitRequest,
  ExitRequestStatus,
  Invoice,
  InvoiceStatus,
  MaintenanceRequest,
  Payment,
  TenantAssignmentSummary,
} from "@/types";

const KES = (amount: number) =>
  `KES ${amount.toLocaleString("en-KE", { minimumFractionDigits: 2 })}`;

const money = (v: unknown): number => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") { const n = Number(v); return Number.isFinite(n) ? n : 0; }
  return 0;
};

const invoiceBadge = (s: InvoiceStatus) =>
  s === "PAID" ? "green" : s === "OVERDUE" ? "red" : "yellow";

const exitBadge = (s: ExitRequestStatus) =>
  s === "APPROVED" ? "green" : s === "REJECTED" ? "red" : "yellow";

const maintBadge = (s: string) =>
  s === "RESOLVED" ? "green" : s === "IN_PROGRESS" ? "yellow" : "red";

export default function AgentTenantAccountPage() {
  const { user, isReady } = useAuth();
  const router = useRouter();
  const params = useParams();
  const tenantId = Number(params.tenantId);

  const [tenantName, setTenantName] = useState("");
  const [assignments, setAssignments] = useState<TenantAssignmentSummary[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [maintenance, setMaintenance] = useState<MaintenanceRequest[]>([]);
  const [exitRequests, setExitRequests] = useState<ExitRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [viewingBreakdown, setViewingBreakdown] = useState<Invoice | null>(null);

  useEffect(() => {
    if (isReady && user && user.role !== "AGENT" && user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
      router.replace("/auth/login");
    }
  }, [isReady, user, router]);

  const fetchData = useCallback(async () => {
    if (!tenantId) return;
    setLoading(true);
    setError("");
    try {
      const [assignRes, invoiceRes, paymentRes, maintRes, exitRes] = await Promise.allSettled([
        leaseApi.tenantAssignments(undefined, undefined),
        billingApi.tenantInvoices(tenantId),
        billingApi.tenantPayments(tenantId),
        maintenanceApi.listForTenant(tenantId),
        exitRequestApi.listForTenant(tenantId),
      ]);

      if (assignRes.status === "fulfilled" && assignRes.value.success) {
        const filtered = assignRes.value.data.filter(
          (a) => a.tenantId === tenantId && a.assignmentStatus === "ASSIGNED" && a.leaseId !== null,
        );
        setAssignments(filtered);
        if (filtered.length > 0) setTenantName(filtered[0].tenantName);
      }

      if (invoiceRes.status === "fulfilled" && invoiceRes.value.success) {
        setInvoices(invoiceRes.value.data);
      }

      if (paymentRes.status === "fulfilled" && paymentRes.value.success) {
        setPayments(paymentRes.value.data);
      }

      if (maintRes.status === "fulfilled" && maintRes.value.success) {
        setMaintenance(maintRes.value.data);
      }

      if (exitRes.status === "fulfilled" && exitRes.value.success) {
        setExitRequests(exitRes.value.data);
      }
    } catch {
      setError("Failed to load tenant account data.");
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const pending = invoices.filter((i) => i.status === "PENDING");
  const overdue = invoices.filter((i) => i.status === "OVERDUE");
  const totalBilled = invoices.reduce((s, i) => s + money(i.amount), 0);
  const grossOwed = [...pending, ...overdue].reduce(
    (s, i) => s + Math.max(0, money(i.amount) - money(i.paidAmount)), 0,
  );
  const grossOverpaid = invoices.reduce(
    (s, i) => s + Math.max(0, money(i.paidAmount) - money(i.amount)), 0,
  );
  // Net: outstanding and overpayment credit are mutually exclusive
  const netBalance = grossOwed - grossOverpaid;
  const totalOwed = Math.max(0, netBalance);
  const totalOverpaid = Math.max(0, -netBalance);
  const totalRent = assignments.reduce((s, a) => s + money(a.rentAmount), 0);
  const latestExit = exitRequests[0] ?? null;

  return (
    <div className="flex flex-col flex-1 overflow-y-auto">
      <Navbar title={tenantName ? `${tenantName} — Dashboard` : "Tenant Dashboard"} />
      <main className="flex-1 p-6 space-y-6">

        {loading ? (
          <p className="text-gray-400">Loading tenant account…</p>
        ) : error ? (
          <p className="text-red-500">{error}</p>
        ) : (
          <>
            {/* Summary stat cards */}
            {/* ── Stat Cards ── */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard title="Total Invoices" value={invoices.length} color="blue" />
              <StatCard title="Outstanding Balance" value={KES(totalOwed)} color="yellow" />
              <StatCard title="Overpayment Credit" value={KES(totalOverpaid)} color="green" />
              <StatCard title="Overdue" value={overdue.length} color="red" />
            </div>

            {/* ── Assignment Summary ── */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
              <h2 className="font-semibold text-gray-700 mb-4">Assignment Summary</h2>
              {assignments.length === 0 ? (
                <p className="text-gray-400">No active assignments.</p>
              ) : (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm mb-4">
                    <div>
                      <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Tenant</p>
                      <p className="font-medium text-gray-800">{tenantName}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Assigned Units</p>
                      <p className="font-medium text-gray-800">{assignments.length}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Total Rent</p>
                      <p className="font-medium text-gray-800">{KES(totalRent)}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Total Billed</p>
                      <p className="font-medium text-gray-800">{KES(totalBilled)}</p>
                    </div>
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-gray-100">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                        <tr>
                          <th className="px-4 py-3 text-left">Property</th>
                          <th className="px-4 py-3 text-left">Unit</th>
                          <th className="px-4 py-3 text-left">Rent</th>
                          <th className="px-4 py-3 text-left">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {assignments.map((a) => (
                          <tr key={a.leaseId ?? `${a.tenantId}-${a.unitId}`}>
                            <td className="px-4 py-3 text-gray-700">{a.propertyName ?? "-"}</td>
                            <td className="px-4 py-3 text-gray-700">{a.unitNumber ?? "-"}</td>
                            <td className="px-4 py-3 text-gray-700">
                              {a.rentAmount != null ? KES(money(a.rentAmount)) : "-"}
                            </td>
                            <td className="px-4 py-3">
                              <Badge
                                label={a.assignmentStatus}
                                variant={a.assignmentStatus === "ASSIGNED" ? "green" : "yellow"}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {latestExit && (
                    <div className="mt-4 bg-gray-50 border border-gray-200 rounded-lg p-3 flex flex-wrap items-center gap-3">
                      <p className="text-sm font-medium text-gray-700">Latest Exit Request:</p>
                      <Badge label={latestExit.status} variant={exitBadge(latestExit.status)} />
                      <span className="text-xs text-gray-500">Exit date: {latestExit.exitDate}</span>
                      <span className="text-xs text-gray-500">Reason: {latestExit.reason}</span>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* ── Invoices ── */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100">
              <div className="px-6 py-4 border-b border-gray-100 font-semibold text-gray-700">Invoices</div>
              {invoices.length === 0 ? (
                <p className="p-6 text-gray-400">No invoices found.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                      <tr>
                        <th className="px-6 py-3 text-left">#</th>
                        <th className="px-6 py-3 text-left">Property</th>
                        <th className="px-6 py-3 text-left">Unit</th>
                        <th className="px-6 py-3 text-left">Due Date</th>
                        <th className="px-6 py-3 text-left">Rent</th>
                        <th className="px-6 py-3 text-left">Garbage</th>
                        <th className="px-6 py-3 text-left">Water</th>
                        <th className="px-6 py-3 text-left">Internet</th>
                        <th className="px-6 py-3 text-left">Total</th>
                        <th className="px-6 py-3 text-left">Paid</th>
                        <th className="px-6 py-3 text-left">Remaining</th>
                        <th className="px-6 py-3 text-left">Overpaid</th>
                        <th className="px-6 py-3 text-left">Status</th>
                        <th className="px-6 py-3 text-left">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {invoices.map((inv) => {
                        const rent = money(inv.baseRentAmount) || money(inv.lease?.rentAmount);
                        const garbage = money(inv.garbageCharge);
                        const water = money(inv.waterCharge);
                        const internet = money(inv.internetCharge);
                        const total = money(inv.amount);
                        const paid = money(inv.paidAmount);
                        const remaining = Math.max(0, total - paid);
                        const overpaid = Math.max(0, paid - total);
                        return (
                          <tr key={inv.id} className="hover:bg-gray-50 transition">
                            <td className="px-6 py-3 text-gray-500">INV-{inv.id}</td>
                            <td className="px-6 py-3 text-gray-700">{inv.lease?.unit?.property?.name ?? "-"}</td>
                            <td className="px-6 py-3 text-gray-700">{inv.lease?.unit?.unitNumber ?? "-"}</td>
                            <td className="px-6 py-3 text-gray-500">{inv.dueDate}</td>
                            <td className="px-6 py-3">{KES(rent)}</td>
                            <td className="px-6 py-3">{KES(garbage)}</td>
                            <td className="px-6 py-3">{KES(water)}</td>
                            <td className="px-6 py-3">{KES(internet)}</td>
                            <td className="px-6 py-3 font-medium">{KES(total)}</td>
                            <td className="px-6 py-3 text-green-700">{KES(paid)}</td>
                            <td className="px-6 py-3 font-semibold text-yellow-700">{KES(remaining)}</td>
                            <td className="px-6 py-3 font-semibold text-emerald-700">{overpaid > 0 ? KES(overpaid) : "-"}</td>
                            <td className="px-6 py-3">
                              <Badge label={inv.status} variant={invoiceBadge(inv.status)} />
                            </td>
                            <td className="px-6 py-3">
                              <button
                                onClick={() => setViewingBreakdown(inv)}
                                className="text-indigo-600 hover:underline text-xs font-medium"
                              >
                                Breakdown
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* ── Payment History ── */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100">
              <div className="px-6 py-4 border-b border-gray-100 font-semibold text-gray-700">Payment History</div>
              {payments.length === 0 ? (
                <p className="p-6 text-gray-400">No payments recorded.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                      <tr>
                        <th className="px-6 py-3 text-left">Reference</th>
                        <th className="px-6 py-3 text-left">Invoice #</th>
                        <th className="px-6 py-3 text-left">Amount</th>
                        <th className="px-6 py-3 text-left">Method</th>
                        <th className="px-6 py-3 text-left">Status</th>
                        <th className="px-6 py-3 text-left">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {payments.map((p) => (
                        <tr key={p.id} className="hover:bg-gray-50">
                          <td className="px-6 py-3 text-gray-500 font-mono text-xs">{p.reference}</td>
                          <td className="px-6 py-3 text-gray-500">INV-{p.invoice?.id ?? "-"}</td>
                          <td className="px-6 py-3 text-gray-700">{KES(money(p.amount))}</td>
                          <td className="px-6 py-3 text-gray-600">{p.method}</td>
                          <td className="px-6 py-3">
                            <Badge
                              label={p.status}
                              variant={p.status === "SUCCESS" ? "green" : p.status === "FAILED" ? "red" : "yellow"}
                            />
                          </td>
                          <td className="px-6 py-3 text-gray-500">
                            {new Date(p.createdAt).toLocaleDateString("en-KE")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* ── Maintenance Requests ── */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100">
              <div className="px-6 py-4 border-b border-gray-100 font-semibold text-gray-700">Maintenance Requests</div>
              {maintenance.length === 0 ? (
                <p className="p-6 text-gray-400">No maintenance requests.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                      <tr>
                        <th className="px-6 py-3 text-left">Unit</th>
                        <th className="px-6 py-3 text-left">Issue</th>
                        <th className="px-6 py-3 text-left">Status</th>
                        <th className="px-6 py-3 text-left">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {maintenance.map((m) => (
                        <tr key={m.id} className="hover:bg-gray-50">
                          <td className="px-6 py-3 text-gray-700">{m.unit?.unitNumber ?? "-"}</td>
                          <td className="px-6 py-3 text-gray-700">{m.issue}</td>
                          <td className="px-6 py-3">
                            <Badge label={m.status} variant={maintBadge(m.status)} />
                          </td>
                          <td className="px-6 py-3 text-gray-500">
                            {new Date(m.createdAt).toLocaleDateString("en-KE")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* ── Exit Requests ── */}
            {exitRequests.length > 0 && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-100">
                <div className="px-6 py-4 border-b border-gray-100 font-semibold text-gray-700">Exit Requests</div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                      <tr>
                        <th className="px-6 py-3 text-left">Unit</th>
                        <th className="px-6 py-3 text-left">Reason</th>
                        <th className="px-6 py-3 text-left">Exit Date</th>
                        <th className="px-6 py-3 text-left">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {exitRequests.map((e) => (
                        <tr key={e.id} className="hover:bg-gray-50">
                          <td className="px-6 py-3 text-gray-700">{e.unitNumber ?? "-"}</td>
                          <td className="px-6 py-3 text-gray-700">{e.reason}</td>
                          <td className="px-6 py-3 text-gray-500">{e.exitDate}</td>
                          <td className="px-6 py-3">
                            <Badge label={e.status} variant={exitBadge(e.status)} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* ── Invoice Breakdown Modal ── */}
      {viewingBreakdown && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
            {(() => {
              const rent = money(viewingBreakdown.baseRentAmount) || money(viewingBreakdown.lease?.rentAmount);
              const garbage = money(viewingBreakdown.garbageCharge);
              const water = money(viewingBreakdown.waterCharge);
              const internet = money(viewingBreakdown.internetCharge);
              const service = money(viewingBreakdown.serviceCharge);
              const deposit = money(viewingBreakdown.deposit);
              const total = money(viewingBreakdown.amount);
              const paid = money(viewingBreakdown.paidAmount);
              const remaining = Math.max(0, total - paid);
              const overpaid = Math.max(0, paid - total);
              return (
                <>
                  <h3 className="text-lg font-bold mb-1">Invoice Breakdown — INV-{viewingBreakdown.id}</h3>
                  <p className="text-sm text-gray-500 mb-4">
                    Unit: {viewingBreakdown.lease?.unit?.unitNumber ?? "-"} · Due: {viewingBreakdown.dueDate}
                  </p>
                  <div className="rounded-lg border border-gray-200 divide-y divide-gray-100">
                    {([["Rent", rent], ["Garbage", garbage], ["Water", water], ["Internet", internet], ["Service Charge", service], ["Deposit", deposit]] as [string, number][]).map(([label, val]) => (
                      <div key={label} className="flex items-center justify-between px-4 py-2 text-sm">
                        <span className="text-gray-600">{label}</span>
                        <span className="font-medium text-gray-900">{KES(val)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1 text-sm">
                    <div className="flex justify-between"><span className="text-gray-600">Total Invoice</span><span className="font-semibold">{KES(total)}</span></div>
                    <div className="flex justify-between"><span className="text-gray-600">Paid</span><span className="font-semibold text-emerald-700">{KES(paid)}</span></div>
                    <div className="flex justify-between"><span className="text-gray-600">Remaining</span><span className="font-semibold text-yellow-700">{KES(remaining)}</span></div>
                    {overpaid > 0 && <div className="flex justify-between"><span className="text-gray-600">Overpayment Credit</span><span className="font-semibold text-emerald-700">{KES(overpaid)}</span></div>}
                  </div>
                  <button
                    onClick={() => setViewingBreakdown(null)}
                    className="mt-5 w-full border border-gray-300 rounded-lg py-2 text-gray-600 hover:bg-gray-50 transition"
                  >
                    Close
                  </button>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
