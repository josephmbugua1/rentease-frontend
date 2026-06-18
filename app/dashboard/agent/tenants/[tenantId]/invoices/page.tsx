"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Badge from "@/components/ui/Badge";
import { useAuth } from "@/context/AuthContext";
import { billingApi } from "@/lib/services";
import type { Invoice, InvoiceStatus } from "@/types";

const KES = (v: number) => `KES ${v.toLocaleString("en-KE", { minimumFractionDigits: 2 })}`;
const money = (v: unknown): number => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") { const n = Number(v); return Number.isFinite(n) ? n : 0; }
  return 0;
};
const invoiceBadge = (s: InvoiceStatus) =>
  s === "PAID" ? "green" : s === "OVERDUE" ? "red" : "yellow";

export default function AgentViewTenantInvoicesPage() {
  const { user, isReady } = useAuth();
  const router = useRouter();
  const params = useParams();
  const tenantId = Number(params.tenantId);

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewingBreakdown, setViewingBreakdown] = useState<Invoice | null>(null);

  useEffect(() => {
    if (isReady && user && user.role !== "AGENT" && user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
      router.replace("/auth/login");
    }
  }, [isReady, user, router]);

  const fetchData = useCallback(async () => {
    if (!tenantId) return;
    setLoading(true);
    try {
      const res = await billingApi.tenantInvoices(tenantId);
      if (res.success) setInvoices(res.data);
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const totalBilled = invoices.reduce((s, i) => s + money(i.amount), 0);
  const totalPaid = invoices.reduce((s, i) => s + money(i.paidAmount), 0);
  const totalOwed = invoices.reduce((s, i) => s + Math.max(0, money(i.amount) - money(i.paidAmount)), 0);

  return (
    <div className="flex flex-col flex-1 overflow-y-auto">
      <Navbar title="Invoices" />
      <main className="flex-1 p-6 space-y-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: "Total Invoices", value: invoices.length, color: "text-blue-700" },
            { label: "Total Billed", value: KES(totalBilled), color: "text-gray-700" },
            { label: "Total Paid", value: KES(totalPaid), color: "text-green-700" },
            { label: "Outstanding", value: KES(totalOwed), color: "text-yellow-700" },
          ].map(({ label, value, color }) => (
            <div key={label} className="rounded-lg bg-white border border-gray-100 p-4 shadow-sm">
              <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">{label}</p>
              <p className={`text-xl font-bold ${color}`}>{value}</p>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="font-semibold text-gray-700">All Invoices</h2>
            <button onClick={fetchData} className="text-sm px-3 py-1.5 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50">Refresh</button>
          </div>
          {loading ? <p className="p-6 text-gray-400">Loading...</p>
            : invoices.length === 0 ? <p className="p-6 text-gray-400">No invoices found.</p>
            : (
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
                      <th className="px-6 py-3 text-left">Status</th>
                      <th className="px-6 py-3 text-left">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {invoices.map((inv) => {
                      const rent = money(inv.baseRentAmount) || money(inv.lease?.rentAmount);
                      const total = money(inv.amount);
                      const paid = money(inv.paidAmount);
                      const remaining = Math.max(0, total - paid);
                      return (
                        <tr key={inv.id} className="hover:bg-gray-50">
                          <td className="px-6 py-3 text-gray-500">INV-{inv.id}</td>
                          <td className="px-6 py-3 text-gray-700">{inv.lease?.unit?.property?.name ?? "-"}</td>
                          <td className="px-6 py-3 text-gray-700">{inv.lease?.unit?.unitNumber ?? "-"}</td>
                          <td className="px-6 py-3 text-gray-500">{inv.dueDate}</td>
                          <td className="px-6 py-3">{KES(rent)}</td>
                          <td className="px-6 py-3">{KES(money(inv.garbageCharge))}</td>
                          <td className="px-6 py-3">{KES(money(inv.waterCharge))}</td>
                          <td className="px-6 py-3">{KES(money(inv.internetCharge))}</td>
                          <td className="px-6 py-3 font-medium">{KES(total)}</td>
                          <td className="px-6 py-3 text-green-700">{KES(paid)}</td>
                          <td className="px-6 py-3 font-semibold text-yellow-700">{KES(remaining)}</td>
                          <td className="px-6 py-3"><Badge label={inv.status} variant={invoiceBadge(inv.status)} /></td>
                          <td className="px-6 py-3">
                            <button onClick={() => setViewingBreakdown(inv)} className="text-indigo-600 hover:underline text-xs font-medium">Breakdown</button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
        </div>
      </main>

      {viewingBreakdown && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
            {(() => {
              const rent = money(viewingBreakdown.baseRentAmount) || money(viewingBreakdown.lease?.rentAmount);
              const total = money(viewingBreakdown.amount);
              const paid = money(viewingBreakdown.paidAmount);
              const remaining = Math.max(0, total - paid);
              const overpaid = Math.max(0, paid - total);
              return (
                <>
                  <h3 className="text-lg font-bold mb-1">Invoice Breakdown — INV-{viewingBreakdown.id}</h3>
                  <p className="text-sm text-gray-500 mb-4">Unit: {viewingBreakdown.lease?.unit?.unitNumber ?? "-"} · Due: {viewingBreakdown.dueDate}</p>
                  <div className="rounded-lg border border-gray-200 divide-y divide-gray-100">
                    {([["Rent", rent], ["Garbage", money(viewingBreakdown.garbageCharge)], ["Water", money(viewingBreakdown.waterCharge)], ["Internet", money(viewingBreakdown.internetCharge)], ["Service Charge", money(viewingBreakdown.serviceCharge)], ["Deposit", money(viewingBreakdown.deposit)]] as [string, number][]).map(([label, val]) => (
                      <div key={label} className="flex justify-between px-4 py-2 text-sm">
                        <span className="text-gray-600">{label}</span>
                        <span className="font-medium">{KES(val)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1 text-sm">
                    <div className="flex justify-between"><span className="text-gray-600">Total</span><span className="font-semibold">{KES(total)}</span></div>
                    <div className="flex justify-between"><span className="text-gray-600">Paid</span><span className="font-semibold text-emerald-700">{KES(paid)}</span></div>
                    <div className="flex justify-between"><span className="text-gray-600">Remaining</span><span className="font-semibold text-yellow-700">{KES(remaining)}</span></div>
                    {overpaid > 0 && <div className="flex justify-between"><span className="text-gray-600">Overpayment Credit</span><span className="font-semibold text-emerald-700">{KES(overpaid)}</span></div>}
                  </div>
                  <button onClick={() => setViewingBreakdown(null)} className="mt-5 w-full border border-gray-300 rounded-lg py-2 text-gray-600 hover:bg-gray-50 transition">Close</button>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
