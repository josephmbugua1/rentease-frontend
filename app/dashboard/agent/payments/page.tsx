"use client";

import axios from "axios";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Badge from "@/components/ui/Badge";
import { useAuth } from "@/context/AuthContext";
import { billingApi } from "@/lib/services";
import type { Payment, PaymentStatus } from "@/types";

const KES = (v: number) =>
  `KES ${v.toLocaleString("en-KE", { minimumFractionDigits: 2 })}`;

const paymentBadge = (status: PaymentStatus) => {
  if (status === "SUCCESS") return "green";
  if (status === "FAILED") return "red";
  return "yellow";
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

export default function AgentPaymentsPage() {
  const { user, isReady } = useAuth();
  const router = useRouter();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isReady && user && user.role !== "AGENT" && user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
      router.replace(user.role === "TENANT" ? "/dashboard/tenant" : "/dashboard/owner");
    }
  }, [isReady, user, router]);
  const [error, setError] = useState("");

  const fetchPayments = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    const adminId = (user.role === "ADMIN" || user.role === "SUPER_ADMIN") ? user.id : undefined;
    const agentId = user.role === "AGENT" ? user.id : undefined;
    try {
      const res = await billingApi.listPayments(adminId, agentId);
      if (res.success) {
        const safePayments = Array.isArray(res.data)
          ? res.data
          : (res.data?.content ?? []);
        setPayments(safePayments);
      }
    } catch (err) {
      setError(extractApiError(err, "Failed to load payments."));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  return (
    <div className="flex flex-col flex-1 overflow-y-auto">
      <Navbar title="Payments" />
      <main className="flex-1 p-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between gap-3">
            <h2 className="font-semibold text-gray-700">Tenant Payments</h2>
            <button
              onClick={fetchPayments}
              className="text-sm px-3 py-1.5 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50"
            >
              Refresh
            </button>
          </div>

          {loading ? (
            <p className="p-6 text-gray-400">Loading...</p>
          ) : error ? (
            <p className="p-6 text-red-500">{error}</p>
          ) : payments.length === 0 ? (
            <p className="p-6 text-gray-400">No payments recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                  <tr>
                    <th className="px-6 py-3 text-left">Tenant</th>
                    <th className="px-6 py-3 text-left">Property / Apartment</th>
                    <th className="px-6 py-3 text-left">Unit</th>
                    <th className="px-6 py-3 text-left">Amount</th>
                    <th className="px-6 py-3 text-left">Method</th>
                    <th className="px-6 py-3 text-left">Status</th>
                    <th className="px-6 py-3 text-left">Reference</th>
                    <th className="px-6 py-3 text-left">Paid At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {payments.map((payment) => (
                    <tr key={payment.id} className="hover:bg-gray-50 transition">
                      <td className="px-6 py-3 font-medium text-gray-700">{payment.tenant?.fullName ?? "-"}</td>
                      <td className="px-6 py-3 text-gray-700">{payment.invoice?.lease?.unit?.property?.name ?? "-"}</td>
                      <td className="px-6 py-3 text-gray-700">{payment.invoice?.lease?.unit?.unitNumber ?? "-"}</td>
                      <td className="px-6 py-3 text-gray-700">{KES(Number(payment.amount))}</td>
                      <td className="px-6 py-3 text-gray-700">{payment.method}</td>
                      <td className="px-6 py-3">
                        <Badge label={payment.status} variant={paymentBadge(payment.status)} />
                      </td>
                      <td className="px-6 py-3 text-gray-500">{payment.reference}</td>
                      <td className="px-6 py-3 text-gray-500">
                        {payment.paidAt ? new Date(payment.paidAt).toLocaleString() : "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}