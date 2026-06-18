"use client";

import type { Payment, TenantAssignmentSummary } from "@/types";

interface Props {
  tenant: TenantAssignmentSummary;
  payments: Payment[];
  loading: boolean;
  onClose: () => void;
}

const KES = (v: number) =>
  `KES ${v.toLocaleString("en-KE", { minimumFractionDigits: 2 })}`;

export default function TenantPaymentModal({ tenant, payments, loading, onClose }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <h3 className="font-semibold text-gray-800 text-lg">{tenant.tenantName}</h3>
            <p className="text-xs text-gray-500">
              {tenant.propertyName} / {tenant.unitNumber} &mdash; Payment History
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-700 text-2xl leading-none"
          >
            &times;
          </button>
        </div>
        <div className="overflow-y-auto flex-1 p-6">
          {loading ? (
            <p className="text-gray-400">Loading payments...</p>
          ) : payments.length === 0 ? (
            <p className="text-gray-400">No payments found for this tenant.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                <tr>
                  <th className="px-4 py-2 text-left">Reference</th>
                  <th className="px-4 py-2 text-left">Amount</th>
                  <th className="px-4 py-2 text-left">Method</th>
                  <th className="px-4 py-2 text-left">Status</th>
                  <th className="px-4 py-2 text-left">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="px-4 py-2 text-gray-700 font-mono">{p.reference}</td>
                    <td className="px-4 py-2 text-gray-700 font-semibold">{KES(p.amount)}</td>
                    <td className="px-4 py-2 text-gray-600">{p.method.replace(/_/g, " ")}</td>
                    <td className="px-4 py-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          p.status === "SUCCESS"
                            ? "bg-green-100 text-green-700"
                            : p.status === "PENDING"
                              ? "bg-yellow-100 text-yellow-700"
                              : "bg-red-100 text-red-700"
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-gray-500">
                      {new Date(p.paidAt ?? p.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
