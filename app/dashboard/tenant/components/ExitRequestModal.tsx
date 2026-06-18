"use client";

type Props = {
  exitReason: string;
  exitDate: string;
  exitError: string;
  loading: boolean;
  onSetReason: (v: string) => void;
  onSetDate: (v: string) => void;
  onSubmit: () => void;
  onClose: () => void;
};

export default function ExitRequestModal({
  exitReason,
  exitDate,
  exitError,
  loading,
  onSetReason,
  onSetDate,
  onSubmit,
  onClose,
}: Props) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
        <h3 className="text-lg font-bold mb-4">Request to Exit</h3>

        <label className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
        <textarea
          rows={4}
          value={exitReason}
          onChange={(e) => onSetReason(e.target.value)}
          placeholder="Why are you requesting to exit?"
          className="w-full border border-gray-300 rounded-lg px-3 py-2 mb-4 focus:outline-none focus:ring-2 focus:ring-red-500 resize-none"
        />

        <label className="block text-sm font-medium text-gray-700 mb-1">Preferred Exit Date</label>
        <input
          type="date"
          value={exitDate}
          onChange={(e) => onSetDate(e.target.value)}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 mb-4 focus:outline-none focus:ring-2 focus:ring-red-500"
        />

        {exitError && (
          <p className="text-red-500 text-sm mb-3 bg-red-50 rounded-lg px-3 py-2">{exitError}</p>
        )}

        <div className="flex gap-3">
          <button
            onClick={onSubmit}
            disabled={loading || !exitReason.trim() || !exitDate.trim()}
            className="flex-1 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-lg py-2 transition disabled:opacity-60"
          >
            {loading ? "Submitting…" : "Submit Request"}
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
