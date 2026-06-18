"use client";

import Badge from "@/components/ui/Badge";
import type { ExitRequest, ExitRequestStatus, TenantAssignmentSummary, User } from "@/types";

const KES = (v: number) =>
  `KES ${v.toLocaleString("en-KE", { minimumFractionDigits: 2 })}`;

const exitBadgeVariant = (status: ExitRequestStatus) => {
  if (status === "APPROVED") return "green";
  if (status === "REJECTED") return "red";
  return "yellow";
};

type Props = {
  loading: boolean;
  user: User | null;
  assignments: TenantAssignmentSummary[];
  assignedRentAmount: number | null;
  totalBilled: number;
  latestExitRequest: ExitRequest | null;
  hasPendingExitRequest: boolean;
  onRequestExit: () => void;
};

export default function AssignmentSummary({
  loading,
  user,
  assignments,
  assignedRentAmount,
  totalBilled,
  latestExitRequest,
  hasPendingExitRequest,
  onRequestExit,
}: Props) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
      <h2 className="font-semibold text-gray-700 mb-4">My Assignment</h2>
      {loading ? (
        <p className="text-gray-400">Loading assignment...</p>
      ) : assignments.length > 0 ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-sm">
            <div>
              <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Tenant</p>
              <p className="font-medium text-gray-800">{user?.fullName}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Assigned Units</p>
              <p className="font-medium text-gray-800">{assignments.length}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Total Rent</p>
              <p className="font-medium text-gray-800">
                {assignedRentAmount !== null ? KES(assignedRentAmount) : "-"}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Total Billing</p>
              <p className="font-medium text-gray-800">{KES(totalBilled)}</p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-gray-100">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                <tr>
                  <th className="px-4 py-3 text-left">Property / Apartment</th>
                  <th className="px-4 py-3 text-left">Unit</th>
                  <th className="px-4 py-3 text-left">Rent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {assignments.map((a) => (
                  <tr key={a.leaseId ?? `${a.tenantId}-${a.unitId}`}>
                    <td className="px-4 py-3 text-gray-700">{a.propertyName ?? "-"}</td>
                    <td className="px-4 py-3 text-gray-700">{a.unitNumber ?? "-"}</td>
                    <td className="px-4 py-3 text-gray-700">
                      {a.rentAmount != null ? KES(Number(a.rentAmount)) : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div>
            <button
              onClick={onRequestExit}
              disabled={hasPendingExitRequest}
              className="bg-red-600 hover:bg-red-700 text-white text-sm font-semibold px-4 py-2 rounded-lg transition"
            >
              {hasPendingExitRequest ? "Exit Request Pending" : "Request Exit"}
            </button>
          </div>

          {latestExitRequest && (
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-medium text-gray-700">Latest Exit Request Status:</p>
                <Badge label={latestExitRequest.status} variant={exitBadgeVariant(latestExitRequest.status)} />
              </div>
              <p className="text-xs text-gray-500 mt-1">Requested for {latestExitRequest.exitDate}</p>
              <p className="text-xs text-gray-500 mt-1">Reason: {latestExitRequest.reason}</p>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-gray-500">You are not assigned to a unit yet.</p>
          {latestExitRequest && (
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 max-w-md">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-medium text-gray-700">Latest Exit Request Status:</p>
                <Badge label={latestExitRequest.status} variant={exitBadgeVariant(latestExitRequest.status)} />
              </div>
              <p className="text-xs text-gray-500 mt-1">Requested for {latestExitRequest.exitDate}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
