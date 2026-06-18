import type { InvoiceFormState } from "./AgentDashboardView";

type Props = {
  invoiceForm: InvoiceFormState;
  formError: string;
  formLoading: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
  setInvoiceForm: (value: InvoiceFormState) => void;
};

export default function InvoiceModal({
  invoiceForm,
  formError,
  formLoading,
  onSubmit,
  onClose,
  setInvoiceForm,
}: Props) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold">Generate Invoice</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">
            &times;
          </button>
        </div>
        <form onSubmit={onSubmit} className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Lease ID</label>
            <input
              required
              value={invoiceForm.leaseId}
              onChange={(e) => setInvoiceForm({ ...invoiceForm, leaseId: e.target.value })}
              placeholder="Lease ID"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Due Date</label>
            <input
              required
              type="date"
              value={invoiceForm.dueDate}
              onChange={(e) => setInvoiceForm({ ...invoiceForm, dueDate: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Garbage Bill (KES)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={invoiceForm.garbageCharge}
              onChange={(e) => setInvoiceForm({ ...invoiceForm, garbageCharge: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Water Bill (KES)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={invoiceForm.waterCharge}
              onChange={(e) => setInvoiceForm({ ...invoiceForm, waterCharge: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Internet Bill (KES)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={invoiceForm.internetCharge}
              onChange={(e) => setInvoiceForm({ ...invoiceForm, internetCharge: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          {formError && <p className="text-red-500 text-sm">{formError}</p>}
          <button
            type="submit"
            disabled={formLoading}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg py-2 transition disabled:opacity-60"
          >
            {formLoading ? "Creating..." : "Generate Invoice"}
          </button>
        </form>
      </div>
    </div>
  );
}
