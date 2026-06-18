import type { Property } from "@/types";
import type { UnitFormState } from "./AgentDashboardView";

type Props = {
  unitForm: UnitFormState;
  properties: Property[];
  formError: string;
  formLoading: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
  setUnitForm: (value: UnitFormState) => void;
};

export default function UnitModal({
  unitForm,
  properties,
  formError,
  formLoading,
  onSubmit,
  onClose,
  setUnitForm,
}: Props) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold">New Unit</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">
            &times;
          </button>
        </div>
        <form onSubmit={onSubmit} className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Creation Mode</label>
            <select
              value={unitForm.mode}
              onChange={(e) =>
                setUnitForm({
                  ...unitForm,
                  mode: e.target.value as "single" | "range",
                  unitNumber: "",
                  unitPrefix: "",
                  rangeStart: "",
                  rangeEnd: "",
                  numberPadding: "0",
                })
              }
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="single">Single Unit</option>
              <option value="range">Unit Range (Bulk)</option>
            </select>
          </div>

          {unitForm.mode === "single" ? (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Unit Number</label>
              <input
                required
                value={unitForm.unitNumber}
                onChange={(e) => setUnitForm({ ...unitForm, unitNumber: e.target.value })}
                placeholder="A-101"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          ) : (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Unit Prefix (optional)</label>
                <input
                  value={unitForm.unitPrefix}
                  onChange={(e) => setUnitForm({ ...unitForm, unitPrefix: e.target.value })}
                  placeholder="A"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Range Start</label>
                  <input
                    required
                    type="number"
                    min="0"
                    value={unitForm.rangeStart}
                    onChange={(e) => setUnitForm({ ...unitForm, rangeStart: e.target.value })}
                    placeholder="1"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Range End</label>
                  <input
                    required
                    type="number"
                    min="0"
                    value={unitForm.rangeEnd}
                    onChange={(e) => setUnitForm({ ...unitForm, rangeEnd: e.target.value })}
                    placeholder="20"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Number Padding</label>
                  <input
                    type="number"
                    min="0"
                    value={unitForm.numberPadding}
                    onChange={(e) => setUnitForm({ ...unitForm, numberPadding: e.target.value })}
                    placeholder="0"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <p className="text-xs text-slate-500">
                Example: prefix &quot;A&quot;, start 1, end 3, padding 3 creates A001, A002, A003.
              </p>
            </>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Rent Amount (KES)</label>
            <input
              required
              type="number"
              min="0"
              step="0.01"
              value={unitForm.rentAmount}
              onChange={(e) => setUnitForm({ ...unitForm, rentAmount: e.target.value })}
              placeholder="25000"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Garbage Price (KES)</label>
              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={unitForm.garbagePrice}
                onChange={(e) => setUnitForm({ ...unitForm, garbagePrice: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Water Rate / Unit (KES)</label>
              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={unitForm.waterUnitRate}
                onChange={(e) => setUnitForm({ ...unitForm, waterUnitRate: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Property</label>
            <select
              required
              value={unitForm.propertyId}
              onChange={(e) => setUnitForm({ ...unitForm, propertyId: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select property</option>
              {properties.map((property) => (
                <option key={property.id} value={property.id}>
                  {property.name} (ID {property.id})
                </option>
              ))}
            </select>
          </div>

          {formError && <p className="text-red-500 text-sm">{formError}</p>}
          <button
            type="submit"
            disabled={formLoading}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg py-2 transition disabled:opacity-60"
          >
            {formLoading ? "Creating..." : unitForm.mode === "range" ? "Create Units" : "Create Unit"}
          </button>
        </form>
      </div>
    </div>
  );
}
