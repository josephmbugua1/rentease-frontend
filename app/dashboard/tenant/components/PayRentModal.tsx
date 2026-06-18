"use client";

import type { Invoice } from "@/types";

const KES = (v: number) =>
  `KES ${v.toLocaleString("en-KE", { minimumFractionDigits: 2 })}`;

type Props = {
  invoice: Invoice;
  payAmount: string;
  method: string;
  phoneNumber: string;
  payError: string;
  loading: boolean;
  onSetPayAmount: (v: string) => void;
  onSetMethod: (v: string) => void;
  onSetPhoneNumber: (v: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
};

export default function PayRentModal({
  invoice,
  payAmount,
  method,
  phoneNumber,
  payError,
  loading,
  onSetPayAmount,
  onSetMethod,
  onSetPhoneNumber,
  onConfirm,
  onCancel,
}: Props) {
  const total = Number(invoice.amount);
  const alreadyPaid = Number(invoice.paidAmount ?? 0);
  const remaining = Math.max(0, total - alreadyPaid);
  const currentPay = Number(payAmount || 0);
  const remainingAfter = Math.max(0, remaining - (Number.isFinite(currentPay) ? currentPay : 0));
  const overpayment = Math.max(0, (Number.isFinite(currentPay) ? currentPay : 0) - remaining);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
        <h3 className="text-lg font-bold mb-4">Pay Invoice INV-{invoice.id}</h3>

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
          Due: <span className="font-semibold text-gray-900">{invoice.dueDate}</span>
        </p>

        <label className="block text-sm font-medium text-gray-700 mb-1">
          Payment Amount (Partial allowed)
        </label>
        <input
          type="number"
          min="0"
          step="0.01"
          value={payAmount}
          onChange={(e) => onSetPayAmount(e.target.value)}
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

        <label className="block text-sm font-medium text-gray-700 mb-1">Payment Method</label>
        <select
          value={method}
          onChange={(e) => onSetMethod(e.target.value)}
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
              onChange={(e) => onSetPhoneNumber(e.target.value)}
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
            onClick={onConfirm}
            disabled={loading || !payAmount.trim() || (method === "MPESA" && !phoneNumber.trim())}
            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg py-2 transition disabled:opacity-60"
          >
            {loading ? "Processing…" : "Confirm Payment"}
          </button>
          <button
            onClick={onCancel}
            className="flex-1 border border-gray-300 rounded-lg py-2 text-gray-600 hover:bg-gray-50 transition"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
