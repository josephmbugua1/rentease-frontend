"use client";

import type { Invoice } from "@/types";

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
  invoice: Invoice;
  onClose: () => void;
  onPay: (inv: Invoice) => void;
};

export default function InvoiceBreakdownModal({ invoice, onClose, onPay }: Props) {
  const rent = money(invoice.baseRentAmount) || money(invoice.lease?.rentAmount);
  const garbage = money(invoice.garbageCharge);
  const water = money(invoice.waterCharge);
  const internet = money(invoice.internetCharge);
  const service = money(invoice.serviceCharge);
  const deposit = money(invoice.deposit);
  const total = money(invoice.amount);
  const paid = money(invoice.paidAmount);
  const remaining = Math.max(0, total - paid);
  const overpaid = Math.max(0, paid - total);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
        <h3 className="text-lg font-bold mb-1">Invoice Breakdown INV-{invoice.id}</h3>
        <p className="text-sm text-gray-500 mb-4">Due date: {invoice.dueDate}</p>

        <div className="rounded-lg border border-gray-200 divide-y divide-gray-100">
          {[
            ["Rent", rent],
            ["Garbage", garbage],
            ["Water", water],
            ["Internet", internet],
            ["Service Charge", service],
            ["Deposit", deposit],
          ].map(([label, value]) => (
            <div key={label as string} className="flex items-center justify-between px-4 py-2 text-sm">
              <span className="text-gray-600">{label as string}</span>
              <span className="font-medium text-gray-900">{KES(value as number)}</span>
            </div>
          ))}
        </div>

        <div className="mt-4 rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1 text-sm">
          {[
            ["Total Invoice", total, "text-gray-900"],
            ["Paid", paid, "text-emerald-700"],
            ["Remaining", remaining, "text-yellow-700"],
            ["Overpayment Credit", overpaid, "text-emerald-700"],
          ].map(([label, value, cls]) => (
            <div key={label as string} className="flex items-center justify-between">
              <span className="text-gray-600">{label as string}</span>
              <span className={`font-semibold ${cls as string}`}>{KES(value as number)}</span>
            </div>
          ))}
        </div>

        <div className="mt-5 flex gap-3">
          {invoice.status !== "PAID" && (
            <button
              onClick={() => {
                onPay(invoice);
                onClose();
              }}
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg py-2 transition"
            >
              Pay This Invoice
            </button>
          )}
          <button
            onClick={onClose}
            className="flex-1 border border-gray-300 rounded-lg py-2 text-gray-600 hover:bg-gray-50 transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
