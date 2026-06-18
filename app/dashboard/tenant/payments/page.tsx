"use client";

import axios from "axios";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Badge from "@/components/ui/Badge";
import { useAuth } from "@/context/AuthContext";
import { billingApi } from "@/lib/services";
import type { Invoice, InvoiceStatus, Payment, PaymentStatus } from "@/types";

const KES = (v: number) =>
  `KES ${v.toLocaleString("en-KE", { minimumFractionDigits: 2 })}`;

const paymentBadge = (status: PaymentStatus) => {
  if (status === "SUCCESS") return "green";
  if (status === "FAILED") return "red";
  return "yellow";
};

const invoiceBadge = (status: InvoiceStatus) => {
  if (status === "PAID") return "green";
  if (status === "OVERDUE") return "red";
  return "yellow";
};

export default function TenantPaymentsPage() {
  const { user, isReady } = useAuth();
  const router = useRouter();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isReady && user && user.role !== "TENANT") {
      router.replace("/auth/login");
    }
  }, [isReady, user, router]);

  const fetchData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      const [paymentsResult, invoicesResult] = await Promise.allSettled([
        billingApi.tenantPayments(user.id),
        billingApi.tenantInvoices(user.id),
      ]);

      if (paymentsResult.status === "fulfilled") {
        if (paymentsResult.value.success) setPayments(paymentsResult.value.data);
      } else {
        if (axios.isAxiosError(paymentsResult.reason) && !paymentsResult.reason.response) {
          setError("Payments service is temporarily unreachable. Showing available invoice data.");
        } else {
          setError("Failed to load payments right now.");
        }
      }

      if (invoicesResult.status === "fulfilled") {
        if (invoicesResult.value.success) setInvoices(invoicesResult.value.data);
      } else {
        if (axios.isAxiosError(invoicesResult.reason) && !invoicesResult.reason.response) {
          setError("Billing service is temporarily unreachable. Please try again.");
        } else {
          setError((prev) => prev || "Failed to load invoices right now.");
        }
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      fetchData();
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, [fetchData]);

  const successfulPayments = useMemo(
    () => payments.filter((payment) => payment.status === "SUCCESS"),
    [payments],
  );

  const pendingInvoices = useMemo(
    () => invoices.filter((invoice) => invoice.status === "PENDING" || invoice.status === "OVERDUE"),
    [invoices],
  );

  const paidTotal = successfulPayments.reduce((sum, payment) => sum + Number(payment.amount), 0);
  const pendingTotal = pendingInvoices.reduce((sum, invoice) => {
    const remaining = Math.max(0, Number(invoice.amount) - Number(invoice.paidAmount ?? 0));
    return sum + remaining;
  }, 0);

  return (
    <div className="flex flex-col flex-1 overflow-y-auto">
      <Navbar title="Payments" />
      <main className="flex-1 p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="rounded-lg bg-white border border-gray-100 p-4 shadow-sm">
            <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Payments Made</p>
            <p className="text-xl font-bold text-green-700">{successfulPayments.length}</p>
          </div>
          <div className="rounded-lg bg-white border border-gray-100 p-4 shadow-sm">
            <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Paid Total</p>
            <p className="text-xl font-bold text-green-700">{KES(paidTotal)}</p>
          </div>
          <div className="rounded-lg bg-white border border-gray-100 p-4 shadow-sm">
            <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Pending Invoices</p>
            <p className="text-xl font-bold text-yellow-700">{pendingInvoices.length}</p>
          </div>
          <div className="rounded-lg bg-white border border-gray-100 p-4 shadow-sm">
            <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Pending Total</p>
            <p className="text-xl font-bold text-yellow-700">{KES(pendingTotal)}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between gap-3">
            <h2 className="font-semibold text-gray-700">Payments Made</h2>
            <button
              onClick={fetchData}
              className="text-sm px-3 py-1.5 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50"
            >
              Refresh
            </button>
          </div>

          {loading ? (
            <p className="p-6 text-gray-400">Loading...</p>
          ) : error ? (
            <p className="p-6 text-sm text-red-600">{error}</p>
          ) : successfulPayments.length === 0 ? (
            <p className="p-6 text-gray-400">No payments made yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                <tr>
                  <th className="px-6 py-3 text-left">Reference</th>
                  <th className="px-6 py-3 text-left">Amount</th>
                  <th className="px-6 py-3 text-left">Method</th>
                  <th className="px-6 py-3 text-left">Status</th>
                  <th className="px-6 py-3 text-left">Paid At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {successfulPayments.map((payment) => (
                  <tr key={payment.id} className="hover:bg-gray-50 transition">
                    <td className="px-6 py-3 text-gray-700">{payment.reference}</td>
                    <td className="px-6 py-3 text-gray-700">{KES(Number(payment.amount))}</td>
                    <td className="px-6 py-3 text-gray-700">{payment.method}</td>
                    <td className="px-6 py-3">
                      <Badge label={payment.status} variant={paymentBadge(payment.status)} />
                    </td>
                    <td className="px-6 py-3 text-gray-500">
                      {payment.paidAt ? new Date(payment.paidAt).toLocaleString() : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100">
          <div className="px-6 py-4 border-b border-gray-100 font-semibold text-gray-700">
            Pending Payments (Invoices)
          </div>

          {loading ? (
            <p className="p-6 text-gray-400">Loading...</p>
          ) : error ? (
            <p className="p-6 text-sm text-red-600">{error}</p>
          ) : pendingInvoices.length === 0 ? (
            <p className="p-6 text-gray-400">No pending invoices.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                <tr>
                  <th className="px-6 py-3 text-left">Invoice</th>
                  <th className="px-6 py-3 text-left">Due Date</th>
                  <th className="px-6 py-3 text-left">Total</th>
                  <th className="px-6 py-3 text-left">Paid</th>
                  <th className="px-6 py-3 text-left">Remaining</th>
                  <th className="px-6 py-3 text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {pendingInvoices.map((invoice) => (
                  (() => {
                    const total = Number(invoice.amount);
                    const paid = Number(invoice.paidAmount ?? 0);
                    const remaining = Math.max(0, total - paid);

                    return (
                  <tr key={invoice.id} className="hover:bg-gray-50 transition">
                    <td className="px-6 py-3 text-gray-700">INV-{invoice.id}</td>
                    <td className="px-6 py-3 text-gray-700">{invoice.dueDate}</td>
                    <td className="px-6 py-3 text-gray-700">{KES(total)}</td>
                    <td className="px-6 py-3 text-gray-700">{KES(paid)}</td>
                    <td className="px-6 py-3 font-semibold text-yellow-700">{KES(remaining)}</td>
                    <td className="px-6 py-3">
                      <Badge label={invoice.status} variant={invoiceBadge(invoice.status)} />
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
    </div>
  );
}
