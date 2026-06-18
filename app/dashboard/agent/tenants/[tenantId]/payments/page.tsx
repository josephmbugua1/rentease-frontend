"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Badge from "@/components/ui/Badge";
import { useAuth } from "@/context/AuthContext";
import { billingApi } from "@/lib/services";
import type { Invoice, InvoiceStatus, Payment, PaymentStatus } from "@/types";

const KES = (v: number) => `KES ${v.toLocaleString("en-KE", { minimumFractionDigits: 2 })}`;

const paymentBadge = (s: PaymentStatus) =>
  s === "SUCCESS" ? "green" : s === "FAILED" ? "red" : "yellow";

const invoiceBadge = (s: InvoiceStatus) =>
  s === "PAID" ? "green" : s === "OVERDUE" ? "red" : "yellow";

export default function AgentViewTenantPaymentsPage() {
  const { user, isReady } = useAuth();
  const router = useRouter();
  const params = useParams();
  const tenantId = Number(params.tenantId);

  const [payments, setPayments] = useState<Payment[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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
      const [pr, ir] = await Promise.allSettled([
        billingApi.tenantPayments(tenantId),
        billingApi.tenantInvoices(tenantId),
      ]);
      if (pr.status === "fulfilled" && pr.value.success) setPayments(pr.value.data);
      if (ir.status === "fulfilled" && ir.value.success) setInvoices(ir.value.data);
      if (pr.status === "rejected" || ir.status === "rejected") setError("Some data could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const successfulPayments = useMemo(
    () => payments.filter((p) => p.status === "SUCCESS"), [payments],
  );
  const pendingInvoices = useMemo(
    () => invoices.filter((i) => i.status === "PENDING" || i.status === "OVERDUE"), [invoices],
  );
  const paidTotal = successfulPayments.reduce((s, p) => s + Number(p.amount), 0);
  const pendingTotal = pendingInvoices.reduce((s, i) =>
    s + Math.max(0, Number(i.amount) - Number(i.paidAmount ?? 0)), 0);

  return (
    <div className="flex flex-col flex-1 overflow-y-auto">
      <Navbar title="Payments" />
      <main className="flex-1 p-6 space-y-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: "Payments Made", value: successfulPayments.length, color: "text-green-700" },
            { label: "Paid Total", value: KES(paidTotal), color: "text-green-700" },
            { label: "Pending Invoices", value: pendingInvoices.length, color: "text-yellow-700" },
            { label: "Pending Total", value: KES(pendingTotal), color: "text-yellow-700" },
          ].map(({ label, value, color }) => (
            <div key={label} className="rounded-lg bg-white border border-gray-100 p-4 shadow-sm">
              <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">{label}</p>
              <p className={`text-xl font-bold ${color}`}>{value}</p>
            </div>
          ))}
        </div>

        {/* Payments Made */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="font-semibold text-gray-700">Payments Made</h2>
            <button onClick={fetchData} className="text-sm px-3 py-1.5 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50">Refresh</button>
          </div>
          {loading ? <p className="p-6 text-gray-400">Loading...</p>
            : error ? <p className="p-6 text-sm text-red-600">{error}</p>
            : successfulPayments.length === 0 ? <p className="p-6 text-gray-400">No payments made yet.</p>
            : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                    <tr>
                      <th className="px-6 py-3 text-left">Reference</th>
                      <th className="px-6 py-3 text-left">Invoice #</th>
                      <th className="px-6 py-3 text-left">Amount</th>
                      <th className="px-6 py-3 text-left">Method</th>
                      <th className="px-6 py-3 text-left">Status</th>
                      <th className="px-6 py-3 text-left">Paid At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {successfulPayments.map((p) => (
                      <tr key={p.id} className="hover:bg-gray-50">
                        <td className="px-6 py-3 text-gray-700 font-mono text-xs">{p.reference}</td>
                        <td className="px-6 py-3 text-gray-500">INV-{p.invoice?.id ?? "-"}</td>
                        <td className="px-6 py-3 text-gray-700">{KES(Number(p.amount))}</td>
                        <td className="px-6 py-3 text-gray-600">{p.method}</td>
                        <td className="px-6 py-3"><Badge label={p.status} variant={paymentBadge(p.status)} /></td>
                        <td className="px-6 py-3 text-gray-500">{p.paidAt ? new Date(p.paidAt).toLocaleString() : "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </div>

        {/* Pending Invoices */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100">
          <div className="px-6 py-4 border-b border-gray-100 font-semibold text-gray-700">Pending Invoices</div>
          {loading ? <p className="p-6 text-gray-400">Loading...</p>
            : pendingInvoices.length === 0 ? <p className="p-6 text-gray-400">No pending invoices.</p>
            : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                    <tr>
                      <th className="px-6 py-3 text-left">Invoice</th>
                      <th className="px-6 py-3 text-left">Unit</th>
                      <th className="px-6 py-3 text-left">Due Date</th>
                      <th className="px-6 py-3 text-left">Total</th>
                      <th className="px-6 py-3 text-left">Paid</th>
                      <th className="px-6 py-3 text-left">Remaining</th>
                      <th className="px-6 py-3 text-left">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {pendingInvoices.map((inv) => {
                      const total = Number(inv.amount);
                      const paid = Number(inv.paidAmount ?? 0);
                      const remaining = Math.max(0, total - paid);
                      return (
                        <tr key={inv.id} className="hover:bg-gray-50">
                          <td className="px-6 py-3 text-gray-500">INV-{inv.id}</td>
                          <td className="px-6 py-3 text-gray-700">{inv.lease?.unit?.unitNumber ?? "-"}</td>
                          <td className="px-6 py-3 text-gray-500">{inv.dueDate}</td>
                          <td className="px-6 py-3 text-gray-700">{KES(total)}</td>
                          <td className="px-6 py-3 text-green-700">{KES(paid)}</td>
                          <td className="px-6 py-3 font-semibold text-red-600">{KES(remaining)}</td>
                          <td className="px-6 py-3"><Badge label={inv.status} variant={invoiceBadge(inv.status)} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
        </div>
      </main>
    </div>
  );
}
