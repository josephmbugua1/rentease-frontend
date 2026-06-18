"use client";

import Badge from "@/components/ui/Badge";
import type { Invoice, InvoiceStatus } from "@/types";

const badgeVariant = (status: InvoiceStatus) => {
  if (status === "PAID") return "green";
  if (status === "OVERDUE") return "red";
  return "yellow";
};

const KES = (v: number) =>
  `KES ${v.toLocaleString("en-KE", { minimumFractionDigits: 2 })}`;

const money = (value: unknown): number => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
};

type Props = {
  loading: boolean;
  invoices: Invoice[];
  onViewBreakdown: (inv: Invoice) => void;
  onPay: (inv: Invoice) => void;
};

export default function InvoiceTable({ loading, invoices, onViewBreakdown, onPay }: Props) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100">
      <div className="px-6 py-4 border-b border-gray-100 font-semibold text-gray-700">My Invoices</div>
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
                        onClick={() => onViewBreakdown(inv)}
                        className="text-indigo-600 hover:underline text-xs font-medium text-left"
                      >
                        View Breakdown
                      </button>
                      {inv.status !== "PAID" && (
                        <button
                          onClick={() => onPay(inv)}
                          className="text-blue-600 hover:underline text-xs font-medium text-left"
                        >
                          Pay Now
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
