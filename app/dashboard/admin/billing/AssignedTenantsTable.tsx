"use client";

import type { TenantAssignmentSummary } from "@/types";

interface Props {
  assignedTenants: TenantAssignmentSummary[];
  onViewPayments: (assignment: TenantAssignmentSummary) => void;
}

const KES = (v: number) =>
  `KES ${v.toLocaleString("en-KE", { minimumFractionDigits: 2 })}`;

export default function AssignedTenantsTable({ assignedTenants, onViewPayments }: Props) {
  if (assignedTenants.length === 0) {
    return <p className="p-6 text-gray-400">No assigned tenants available for billing.</p>;
  }

  return (
    <table className="w-full text-sm">
      <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
        <tr>
          <th className="px-6 py-3 text-left">Tenant</th>
          <th className="px-6 py-3 text-left">Property</th>
          <th className="px-6 py-3 text-left">Unit</th>
          <th className="px-6 py-3 text-left">Default Rent</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-50">
        {assignedTenants.map((assignment) => (
          <tr key={assignment.tenantId} className="hover:bg-gray-50 transition">
            <td className="px-6 py-3 font-medium">
              <button
                type="button"
                onClick={() => onViewPayments(assignment)}
                className="text-blue-600 hover:underline font-medium text-left"
              >
                {assignment.tenantName}
              </button>
            </td>
            <td className="px-6 py-3 text-gray-700">{assignment.propertyName ?? "-"}</td>
            <td className="px-6 py-3 text-gray-700">{assignment.unitNumber ?? "-"}</td>
            <td className="px-6 py-3 text-gray-700">
              {assignment.rentAmount != null ? KES(Number(assignment.rentAmount)) : "-"}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
