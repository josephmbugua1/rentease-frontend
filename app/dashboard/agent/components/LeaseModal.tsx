import type { Property, TenantAssignmentSummary, Unit, User } from "@/types";
import type { LeaseFormState } from "./AgentDashboardView";

type Props = {
  leaseForm: LeaseFormState;
  properties: Property[];
  tenants: User[];
  availableUnits: Unit[];
  tenantAssignments: TenantAssignmentSummary[];
  formError: string;
  formLoading: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
  setLeaseForm: (value: LeaseFormState) => void;
};

export default function LeaseModal({
  leaseForm,
  properties,
  tenants,
  availableUnits,
  tenantAssignments,
  formError,
  formLoading,
  onSubmit,
  onClose,
  setLeaseForm,
}: Props) {
  const safeTenantAssignments = Array.isArray(tenantAssignments) ? tenantAssignments : [];
  const safeTenants = Array.isArray(tenants) ? tenants : [];
  const safeAvailableUnits = Array.isArray(availableUnits) ? availableUnits : [];

  const selectableTenants = safeTenants;
  const selectableAvailableUnits = safeAvailableUnits.filter((u) => {
    if (u.status !== "VACANT") return false;
    if (!leaseForm.propertyId) return false;
    return u.property?.id === Number(leaseForm.propertyId);
  });

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold">Assign Tenant to Unit (Lease)</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">
            &times;
          </button>
        </div>
        <form onSubmit={onSubmit} className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tenant</label>
            <select
              required
              value={leaseForm.tenantId}
              onChange={(e) => setLeaseForm({ ...leaseForm, tenantId: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select tenant</option>
              {selectableTenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.fullName} (ID {t.id})
                </option>
              ))}
            </select>
            {selectableTenants.length === 0 && (
              <p className="text-xs text-amber-600 mt-1">No tenants available right now.</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Property</label>
            <select
              required
              value={leaseForm.propertyId}
              onChange={(e) => setLeaseForm({ ...leaseForm, propertyId: e.target.value, unitId: "" })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select property</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (ID {p.id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Available Unit</label>
            <select
              required
              value={leaseForm.unitId}
              onChange={(e) => setLeaseForm({ ...leaseForm, unitId: e.target.value })}
              disabled={!leaseForm.propertyId}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">
                {leaseForm.propertyId ? "Select available unit" : "Select property first"}
              </option>
              {selectableAvailableUnits.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.unitNumber} - {u.property?.name ?? "Property"} (ID {u.id})
                </option>
              ))}
            </select>
            {leaseForm.propertyId && selectableAvailableUnits.length === 0 && (
              <p className="text-xs text-amber-600 mt-1">No vacant units available right now.</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
            <input
              required
              type="date"
              value={leaseForm.startDate}
              onChange={(e) => setLeaseForm({ ...leaseForm, startDate: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">End Date (Optional)</label>
            <input
              type="date"
              value={leaseForm.endDate}
              onChange={(e) => setLeaseForm({ ...leaseForm, endDate: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {formError && <p className="text-red-500 text-sm">{formError}</p>}
          <button
            type="submit"
            disabled={formLoading}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg py-2 transition disabled:opacity-60"
          >
            {formLoading ? "Creating..." : "Create Lease"}
          </button>
        </form>
      </div>
    </div>
  );
}
