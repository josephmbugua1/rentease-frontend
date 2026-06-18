"use client";

type Props = {
  issue: string;
  loading: boolean;
  onSetIssue: (v: string) => void;
  onSubmit: () => void;
  onClose: () => void;
};

export default function MaintenanceReportModal({ issue, loading, onSetIssue, onSubmit, onClose }: Props) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
        <h3 className="text-lg font-bold mb-4">Report Maintenance Issue</h3>

        <label className="block text-sm font-medium text-gray-700 mb-1">Describe the Issue</label>
        <textarea
          rows={5}
          value={issue}
          onChange={(e) => onSetIssue(e.target.value)}
          placeholder="Describe what needs to be fixed..."
          className="w-full border border-gray-300 rounded-lg px-3 py-2 mb-4 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
        />

        <div className="flex gap-3">
          <button
            onClick={onSubmit}
            disabled={loading || !issue.trim()}
            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg py-2 transition disabled:opacity-60"
          >
            {loading ? "Submitting…" : "Submit Report"}
          </button>
          <button
            onClick={onClose}
            className="flex-1 border border-gray-300 rounded-lg py-2 text-gray-600 hover:bg-gray-50 transition"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
