"use client";

import type { TenantAssignmentSummary } from "@/types";

interface MeterState {
  unitCost: string;
  initialReading: string;
  currentReading: string;
}

interface FormState {
  tenantId: string;
  dueDate: string;
  rentAmount: string;
  garbageCharge: string;
  waterCharge: string;
  internetCharge: string;
  serviceCharge: string;
  deposit: string;
}

interface Props {
  assignedTenants: TenantAssignmentSummary[];
  form: FormState;
  meter: MeterState;
  meterUnits: number | null;
  meterCost: number | null;
  totalAmount: number;
  loading: boolean;
  error: string;
  success: string;
  onTenantChange: (tenantId: string) => void;
  onFormChange: (field: keyof FormState, value: string) => void;
  onMeterChange: (field: keyof MeterState, value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

const KES = (v: number) =>
  `KES ${v.toLocaleString("en-KE", { minimumFractionDigits: 2 })}`;

export default function BillAssignmentForm({
  assignedTenants,
  form,
  meter,
  meterUnits,
  meterCost,
  totalAmount,
  loading,
  error,
  success,
  onTenantChange,
  onFormChange,
  onMeterChange,
  onSubmit,
}: Props) {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Tenant</label>
        <select
          required
          value={form.tenantId}
          onChange={(e) => onTenantChange(e.target.value)}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Select assigned tenant</option>
          {assignedTenants.map((a) => (
            <option key={a.tenantId} value={a.tenantId}>
              {a.tenantName} - {a.propertyName} / {a.unitNumber}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Due Date</label>
        <input
          required
          type="date"
          value={form.dueDate}
          onChange={(e) => onFormChange("dueDate", e.target.value)}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {/* Meter Reading Calculator */}
      <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 space-y-3">
        <p className="text-sm font-semibold text-gray-700">Water / Electricity Meter Reading</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(["unitCost", "initialReading", "currentReading"] as const).map((field) => (
            <div key={field}>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                {field === "unitCost" ? "Cost per Unit (KES)" : field === "initialReading" ? "Initial Reading" : "Current Reading"}
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder={field === "unitCost" ? "e.g. 25" : field === "initialReading" ? "e.g. 1200" : "e.g. 1350"}
                value={meter[field]}
                onChange={(e) => onMeterChange(field, e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          ))}
        </div>
        {meterUnits !== null && meterUnits < 0 && (
          <p className="text-xs text-red-500">Current reading must be higher than initial reading.</p>
        )}
        {meterCost !== null && meterUnits !== null && meterUnits >= 0 && (
          <div className="flex gap-6 text-xs text-gray-600">
            <span>Units used: <strong>{meterUnits.toFixed(2)}</strong></span>
            <span>Computed cost: <strong className="text-blue-700">{KES(meterCost)}</strong> → auto-filled into Water (KES)</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {([
          ["rentAmount", "Rent (KES)", true],
          ["garbageCharge", "Garbage (KES)", false],
          ["waterCharge", "Water (KES)", false],
          ["internetCharge", "Internet (KES)", false],
          ["serviceCharge", "Service Charge (KES)", false],
          ["deposit", "Deposit (KES)", false],
        ] as [keyof FormState, string, boolean][]).map(([field, label, required]) => (
          <div key={field}>
            <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
            <input
              required={required}
              type="number"
              min="0"
              step="0.01"
              value={form[field]}
              onChange={(e) => onFormChange(field, e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-blue-100 bg-blue-50 p-3">
        <p className="text-xs uppercase tracking-wide text-blue-700 mb-1">Total</p>
        <p className="text-lg font-bold text-blue-900">{KES(totalAmount)}</p>
      </div>

      {error && <p className="text-red-500 text-sm">{error}</p>}
      {success && <p className="text-green-600 text-sm">{success}</p>}

      <button
        type="submit"
        disabled={loading || assignedTenants.length === 0}
        className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg py-2 transition disabled:opacity-60"
      >
        {loading ? "Assigning..." : "Assign Invoice"}
      </button>
    </form>
  );
}
