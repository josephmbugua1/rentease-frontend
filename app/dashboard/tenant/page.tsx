"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Navbar from "@/components/layout/Navbar";
import StatCard from "@/components/ui/StatCard";
import Badge from "@/components/ui/Badge";
import { billingApi, leaseApi, maintenanceApi, exitRequestApi } from "@/lib/services";
import type { ExitRequest, ExitRequestStatus, Invoice, InvoiceStatus, TenantAssignmentSummary } from "@/types";

const badgeVariant = (status: InvoiceStatus) => {
  if (status === "PAID") return "green";
  if (status === "OVERDUE") return "red";
  return "yellow";
};

const exitBadgeVariant = (status: ExitRequestStatus) => {
  if (status === "APPROVED") return "green";
  if (status === "REJECTED") return "red";
  return "yellow";
};

const KES = (amount: number) =>
  `KES ${amount.toLocaleString("en-KE", { minimumFractionDigits: 2 })}`;

const toAmount = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const money = (value: unknown): number => toAmount(value) ?? 0;

export default function TenantDashboard() {
  const { user, isReady } = useAuth();
  const router = useRouter();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [assignments, setAssignments] = useState<TenantAssignmentSummary[]>([]);
  const [exitRequests, setExitRequests] = useState<ExitRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isReady && user && user.role !== "TENANT") {
      router.replace("/auth/login");
    }
  }, [isReady, user, router]);

  // Pay-rent modal state
  const [paying, setPaying] = useState<Invoice | null>(null);
  const [method, setMethod] = useState("MPESA");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [paying_loading, setPayingLoading] = useState(false);
  const [payError, setPayError] = useState("");

  // Invoice breakdown modal state
  const [viewingBreakdown, setViewingBreakdown] = useState<Invoice | null>(null);

  // Maintenance modal state
  const [showMaint, setShowMaint] = useState(false);
  const [issue, setIssue] = useState("");
  const [maintLoading, setMaintLoading] = useState(false);

  // Exit request modal state
  const [showExit, setShowExit] = useState(false);
  const [exitReason, setExitReason] = useState("");
  const [exitDate, setExitDate] = useState("");
  const [exitLoading, setExitLoading] = useState(false);
  const [exitError, setExitError] = useState("");

  const fetchDashboardData = async () => {
    if (!user) return;
    try {
      const [invoiceRes, assignmentRes, exitRes] = await Promise.all([
        billingApi.tenantInvoices(user.id),
        leaseApi.tenantAssignments(),
        exitRequestApi.listForTenant(user.id),
      ]);

      if (invoiceRes.success) setInvoices(invoiceRes.data);
      if (assignmentRes.success) {
        setAssignments(
          assignmentRes.data.filter(
            (a) => a.tenantId === user.id && a.assignmentStatus === "ASSIGNED" && a.leaseId !== null,
          ),
        );
      }
      if (exitRes.success) {
        setExitRequests(exitRes.data);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    if (!user) return;
    const intervalId = window.setInterval(async () => {
      const res = await exitRequestApi.listForTenant(user.id);
      if (res.success) {
        setExitRequests(res.data);
      }
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, [user?.id]);

  const pending = invoices.filter((i) => i.status === "PENDING");
  const overdue = invoices.filter((i) => i.status === "OVERDUE");
  const totalBilled = invoices.reduce((sum, inv) => sum + Number(inv.amount), 0);
  const grossOverpaid = invoices.reduce((sum, inv) => {
    const over = Math.max(0, Number(inv.paidAmount ?? 0) - Number(inv.amount));
    return sum + over;
  }, 0);
  const grossOwed = [...pending, ...overdue].reduce((s, i) => {
    const remaining = Math.max(0, Number(i.amount) - Number(i.paidAmount ?? 0));
    return s + remaining;
  }, 0);
  // Net: outstanding and overpayment credit are mutually exclusive
  const netBalance = grossOwed - grossOverpaid;
  const totalOwed = Math.max(0, netBalance);
  const totalOverpaid = Math.max(0, -netBalance);
  const totalAssignedRent = assignments.reduce((sum, assignment) => {
    const rent = toAmount(assignment.rentAmount) ?? 0;
    return sum + rent;
  }, 0);
  const assignedRentAmount =
    totalAssignedRent > 0
      ? totalAssignedRent
      : toAmount(invoices[0]?.lease?.rentAmount) ?? toAmount(invoices[0]?.amount);
  const primaryAssignment = assignments[0] ?? null;
  const latestExitRequest = exitRequests[0] ?? null;
  const hasPendingExitRequest = latestExitRequest?.status === "PENDING";

  const handlePay = async () => {
    if (!paying || !user) return;
    setPayError("");
    setPayingLoading(true);
    try {
      const enteredAmount = Number(payAmount);
      if (!Number.isFinite(enteredAmount) || enteredAmount <= 0) {
        setPayError("Enter a valid payment amount greater than 0.");
        setPayingLoading(false);
        return;
      }

      await billingApi.recordPayment({
        invoiceId: paying.id,
        tenantId: user.id,
        amount: enteredAmount,
        method,
        phoneNumber: method === "MPESA" ? phoneNumber : undefined,
      });
      setPaying(null);
      setPhoneNumber("");
      setPayAmount("");
      fetchDashboardData();
    } catch {
      setPayError("Payment request failed. Check details and try again.");
    } finally {
      setPayingLoading(false);
    }
  };

  const handleMaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setMaintLoading(true);
    try {
      // Prefer assignment unit, fallback to first invoice lease unit.
      const unitId = primaryAssignment?.unitId ?? invoices[0]?.lease?.unit?.id;
      if (!unitId) {
        throw new Error("No assigned unit available for maintenance request.");
      }
      await maintenanceApi.submit({ tenantId: user.id, unitId, issue });
      setShowMaint(false);
      setIssue("");
    } finally {
      setMaintLoading(false);
    }
  };

  const handleExitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !primaryAssignment) return;
    setExitError("");
    setExitLoading(true);
    try {
      if (!exitReason.trim()) {
        setExitError("Please provide a reason for exit.");
        setExitLoading(false);
        return;
      }
      if (!exitDate) {
        setExitError("Please select an exit date.");
        setExitLoading(false);
        return;
      }
      await exitRequestApi.submit({
        tenantId: user.id,
        leaseId: primaryAssignment.leaseId || 0,
        reason: exitReason,
        exitDate,
      });
      const latestRes = await exitRequestApi.listForTenant(user.id);
      if (latestRes.success) {
        setExitRequests(latestRes.data);
      }
      setShowExit(false);
      setExitReason("");
      setExitDate("");
      alert("Exit request submitted successfully. The agent will review it shortly.");
    } catch (err) {
      setExitError("Failed to submit exit request. Please try again.");
    } finally {
      setExitLoading(false);
    }
  };

  return (
    <div className="flex flex-col flex-1 overflow-y-auto">
      <Navbar title="Tenant Dashboard" />
      <main className="flex-1 p-6 space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <StatCard title="Total Invoices" value={invoices.length} color="blue" />
          <StatCard title="Outstanding Balance" value={KES(totalOwed)} color="yellow" />
          <StatCard title="Overpayment Credit" value={KES(totalOverpaid)} color="green" />
          <StatCard title="Overdue" value={overdue.length} color="red" />
        </div>

        {/* Assignment summary */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="font-semibold text-gray-700 mb-4">My Assignment</h2>
          {loading ? (
            <p className="text-gray-400">Loading assignment...</p>
          ) : assignments.length > 0 ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Tenant</p>
                  <p className="font-medium text-gray-800">{user?.fullName}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Assigned Units</p>
                  <p className="font-medium text-gray-800">{assignments.length}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Total Rent</p>
                  <p className="font-medium text-gray-800">{assignedRentAmount !== null ? KES(assignedRentAmount) : "-"}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Total Billing</p>
                  <p className="font-medium text-gray-800">{KES(totalBilled)}</p>
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-gray-100">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                    <tr>
                      <th className="px-4 py-3 text-left">Property / Apartment</th>
                      <th className="px-4 py-3 text-left">Unit</th>
                      <th className="px-4 py-3 text-left">Rent</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {assignments.map((tenantAssignment) => (
                      <tr key={tenantAssignment.leaseId ?? `${tenantAssignment.tenantId}-${tenantAssignment.unitId}`}>
                        <td className="px-4 py-3 text-gray-700">{tenantAssignment.propertyName ?? "-"}</td>
                        <td className="px-4 py-3 text-gray-700">{tenantAssignment.unitNumber ?? "-"}</td>
                        <td className="px-4 py-3 text-gray-700">
                          {tenantAssignment.rentAmount != null ? KES(Number(tenantAssignment.rentAmount)) : "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div>
                <button
                  onClick={() => setShowExit(true)}
                  disabled={hasPendingExitRequest}
                  className="bg-red-600 hover:bg-red-700 text-white text-sm font-semibold px-4 py-2 rounded-lg transition"
                >
                  {hasPendingExitRequest ? "Exit Request Pending" : "Request Exit"}
                </button>
              </div>
              {latestExitRequest && (
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-gray-700">Latest Exit Request Status:</p>
                    <Badge
                      label={latestExitRequest.status}
                      variant={exitBadgeVariant(latestExitRequest.status)}
                    />
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Requested for {latestExitRequest.exitDate}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    Reason: {latestExitRequest.reason}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-gray-500">You are not assigned to a unit yet.</p>
              {latestExitRequest && (
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 max-w-md">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-gray-700">Latest Exit Request Status:</p>
                    <Badge
                      label={latestExitRequest.status}
                      variant={exitBadgeVariant(latestExitRequest.status)}
                    />
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Requested for {latestExitRequest.exitDate}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Quick actions */}
        <div className="flex gap-3">
          {pending.length > 0 && (
            <button
              onClick={() => {
                const target = pending[0];
                const remaining = Math.max(0, Number(target.amount) - Number(target.paidAmount ?? 0));
                setPaying(target);
                setPayAmount(String(remaining));
              }}
              className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2 rounded-lg transition"
            >
              Pay Rent
            </button>
          )}
          <button
            onClick={() => setShowMaint(true)}
            className="bg-gray-700 hover:bg-gray-800 text-white text-sm font-semibold px-4 py-2 rounded-lg transition"
          >
            Report Maintenance Issue
          </button>
        </div>

        {/* Invoice list */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100">
          <div className="px-6 py-4 border-b border-gray-100 font-semibold text-gray-700">
            My Invoices
          </div>
          {loading ? (
            <p className="p-6 text-gray-400">Loading…</p>
          ) : invoices.length === 0 ? (
            <p className="p-6 text-gray-400">No invoices yet.</p>
          ) : (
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
                  <th className="px-6 py-3 text-left">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {invoices.map((inv) => (
                  (() => {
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
                    <td className="px-6 py-3">{inv.dueDate}</td>
                    <td className="px-6 py-3">{KES(rent)}</td>
                    <td className="px-6 py-3">{KES(garbage)}</td>
                    <td className="px-6 py-3">{KES(water)}</td>
                    <td className="px-6 py-3">{KES(internet)}</td>
                    <td className="px-6 py-3 font-medium">{KES(total)}</td>
                    <td className="px-6 py-3">{KES(paid)}</td>
                    <td className="px-6 py-3 font-semibold text-yellow-700">{KES(remaining)}</td>
                    <td className="px-6 py-3 font-semibold text-emerald-700">{KES(overpaid)}</td>
                    <td className="px-6 py-3">
                      <Badge label={inv.status} variant={badgeVariant(inv.status)} />
                    </td>
                    <td className="px-6 py-3">
                      <div className="flex flex-col gap-1">
                        <button
                          onClick={() => setViewingBreakdown(inv)}
                          className="text-indigo-600 hover:underline text-xs font-medium text-left"
                        >
                          View Breakdown
                        </button>
                        {inv.status !== "PAID" && (
                          <button
                            onClick={() => {
                              const remaining = Math.max(0, Number(inv.amount) - Number(inv.paidAmount ?? 0));
                              setPaying(inv);
                              setPayAmount(String(remaining));
                            }}
                            className="text-blue-600 hover:underline text-xs font-medium text-left"
                          >
                            Pay Now
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                    );
                  })()
                ))}
              </tbody>
            </table>
          )}
        </div>
      </main>

      {/* Invoice Breakdown Modal */}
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
                  <h3 className="text-lg font-bold mb-1">Invoice Breakdown INV-{viewingBreakdown.id}</h3>
                  <p className="text-sm text-gray-500 mb-4">Due date: {viewingBreakdown.dueDate}</p>

                  <div className="rounded-lg border border-gray-200 divide-y divide-gray-100">
                    <div className="flex items-center justify-between px-4 py-2 text-sm">
                      <span className="text-gray-600">Rent</span>
                      <span className="font-medium text-gray-900">{KES(rent)}</span>
                    </div>
                    <div className="flex items-center justify-between px-4 py-2 text-sm">
                      <span className="text-gray-600">Garbage</span>
                      <span className="font-medium text-gray-900">{KES(garbage)}</span>
                    </div>
                    <div className="flex items-center justify-between px-4 py-2 text-sm">
                      <span className="text-gray-600">Water</span>
                      <span className="font-medium text-gray-900">{KES(water)}</span>
                    </div>
                    <div className="flex items-center justify-between px-4 py-2 text-sm">
                      <span className="text-gray-600">Internet</span>
                      <span className="font-medium text-gray-900">{KES(internet)}</span>
                    </div>
                    <div className="flex items-center justify-between px-4 py-2 text-sm">
                      <span className="text-gray-600">Service Charge</span>
                      <span className="font-medium text-gray-900">{KES(service)}</span>
                    </div>
                    <div className="flex items-center justify-between px-4 py-2 text-sm">
                      <span className="text-gray-600">Deposit</span>
                      <span className="font-medium text-gray-900">{KES(deposit)}</span>
                    </div>
                  </div>

                  <div className="mt-4 rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-gray-600">Total Invoice</span>
                      <span className="font-semibold text-gray-900">{KES(total)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-gray-600">Paid</span>
                      <span className="font-semibold text-emerald-700">{KES(paid)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-gray-600">Remaining</span>
                      <span className="font-semibold text-yellow-700">{KES(remaining)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-gray-600">Overpayment Credit</span>
                      <span className="font-semibold text-emerald-700">{KES(overpaid)}</span>
                    </div>
                  </div>

                  <div className="mt-5 flex gap-3">
                    {viewingBreakdown.status !== "PAID" && (
                      <button
                        onClick={() => {
                          const rem = Math.max(0, Number(viewingBreakdown.amount) - Number(viewingBreakdown.paidAmount ?? 0));
                          setPaying(viewingBreakdown);
                          setPayAmount(String(rem));
                          setViewingBreakdown(null);
                        }}
                        className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg py-2 transition"
                      >
                        Pay This Invoice
                      </button>
                    )}
                    <button
                      onClick={() => setViewingBreakdown(null)}
                      className="flex-1 border border-gray-300 rounded-lg py-2 text-gray-600 hover:bg-gray-50 transition"
                    >
                      Close
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Pay Modal */}
      {paying && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
            <h3 className="text-lg font-bold mb-4">Pay Invoice INV-{paying.id}</h3>
            {(() => {
              const total = Number(paying.amount);
              const alreadyPaid = Number(paying.paidAmount ?? 0);
              const remaining = Math.max(0, total - alreadyPaid);
              const currentPay = Number(payAmount || 0);
              const remainingAfter = Math.max(0, remaining - (Number.isFinite(currentPay) ? currentPay : 0));
              const overpayment = Math.max(0, (Number.isFinite(currentPay) ? currentPay : 0) - remaining);

              return (
                <>
            <p className="text-gray-600 mb-1">
              Total: <span className="font-semibold text-gray-900">{KES(total)}</span>
            </p>
            <p className="text-gray-600 mb-1">
              Paid: <span className="font-semibold text-gray-900">{KES(alreadyPaid)}</span>
            </p>
            <p className="text-gray-600 mb-1">
              Remaining: <span className="font-semibold text-yellow-700">{KES(remaining)}</span>
            </p>
            <p className="text-gray-600 mb-4">
              Due: <span className="font-semibold text-gray-900">{paying.dueDate}</span>
            </p>

            <label className="block text-sm font-medium text-gray-700 mb-1">
              Payment Amount (Partial allowed)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              placeholder="Enter amount to pay"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 mb-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-xs text-gray-500 mb-4">
              Remaining after this payment: <span className="font-semibold">{KES(remainingAfter)}</span>
            </p>
            {overpayment > 0 && (
              <p className="text-xs text-amber-700 mb-4">
                Overpayment on this invoice: <span className="font-semibold">{KES(overpayment)}</span>
              </p>
            )}
                </>
              );
            })()}

            <label className="block text-sm font-medium text-gray-700 mb-1">
              Payment Method
            </label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 mb-4 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="MPESA">M-Pesa</option>
              <option value="CARD">Card</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="CASH">Cash</option>
            </select>

            {method === "MPESA" && (
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">M-Pesa Phone Number</label>
                <input
                  required
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="07XXXXXXXX or 2547XXXXXXXX"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            )}

            {payError && (
              <p className="text-red-500 text-sm mb-3 bg-red-50 rounded-lg px-3 py-2">{payError}</p>
            )}

            <div className="flex gap-3">
              <button
                onClick={handlePay}
                disabled={paying_loading || !payAmount.trim() || (method === "MPESA" && !phoneNumber.trim())}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg py-2 transition disabled:opacity-60"
              >
                {paying_loading ? "Processing…" : "Confirm Payment"}
              </button>
              <button
                onClick={() => {
                  setPaying(null);
                  setPhoneNumber("");
                  setPayAmount("");
                }}
                className="flex-1 border border-gray-300 rounded-lg py-2 text-gray-600 hover:bg-gray-50 transition"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exit Request Modal */}
      {showExit && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
            <h3 className="text-lg font-bold mb-4">Request Unit Exit</h3>
            <form onSubmit={handleExitRequest} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Reason for Exit
                </label>
                <textarea
                  required
                  rows={3}
                  maxLength={500}
                  value={exitReason}
                  onChange={(e) => setExitReason(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-red-500"
                  placeholder="e.g. Job relocation, moving closer to family…"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Proposed Exit Date
                </label>
                <input
                  type="date"
                  required
                  value={exitDate}
                  onChange={(e) => setExitDate(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>
              {exitError && (
                <p className="text-red-500 text-sm bg-red-50 rounded-lg px-3 py-2">{exitError}</p>
              )}
              <div className="flex gap-3">
                <button
                  type="submit"
                  disabled={exitLoading}
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-lg py-2 transition disabled:opacity-60"
                >
                  {exitLoading ? "Submitting…" : "Submit Request"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowExit(false);
                    setExitReason("");
                    setExitDate("");
                    setExitError("");
                  }}
                  className="flex-1 border border-gray-300 rounded-lg py-2 text-gray-600 hover:bg-gray-50 transition"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Maintenance Modal */}
      {showMaint && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
            <h3 className="text-lg font-bold mb-4">Report Maintenance Issue</h3>
            <form onSubmit={handleMaint} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Describe the issue
                </label>
                <textarea
                  required
                  rows={4}
                  maxLength={500}
                  value={issue}
                  onChange={(e) => setIssue(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="e.g. Leaking pipe in bathroom…"
                />
              </div>
              <div className="flex gap-3">
                <button
                  type="submit"
                  disabled={maintLoading}
                  className="flex-1 bg-gray-700 hover:bg-gray-800 text-white font-semibold rounded-lg py-2 transition disabled:opacity-60"
                >
                  {maintLoading ? "Submitting…" : "Submit"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowMaint(false)}
                  className="flex-1 border border-gray-300 rounded-lg py-2 text-gray-600 hover:bg-gray-50 transition"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
