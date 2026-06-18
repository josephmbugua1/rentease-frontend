import { Fragment } from "react";
import Badge from "@/components/ui/Badge";
import type { Property, PropertyUnitSummary, TenantAssignmentSummary, Unit } from "@/types";

const KES = (v: number) =>
  `KES ${v.toLocaleString("en-KE", { minimumFractionDigits: 2 })}`;

type Props = {
  loading: boolean;
  properties: Property[];
  propertySummaries: PropertyUnitSummary[];
  expandedPropId: number | null;
  units: Unit[];
  unitsLoading: boolean;
  tenantAssignments: TenantAssignmentSummary[];
  onPropertyRowClick: (id: number) => void;
  onAssignTenant: (unitId: number, propertyId?: number) => void;
};

export default function PropertyTable({
  loading,
  properties,
  propertySummaries,
  expandedPropId,
  units,
  unitsLoading,
  tenantAssignments,
  onPropertyRowClick,
  onAssignTenant,
}: Props) {
  const summaryByPropertyId = new Map(propertySummaries.map((s) => [s.propertyId, s]));
  const assignedTenantByUnitId = new Map(
    tenantAssignments
      .filter((a) => a.assignmentStatus === "ASSIGNED" && a.unitId !== null)
      .map((a) => [a.unitId as number, a.tenantName]),
  );

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100">
      <div className="px-6 py-4 border-b border-gray-100 font-semibold text-gray-700">Properties</div>
      {loading ? (
        <p className="p-6 text-gray-400">Loading...</p>
      ) : properties.length === 0 ? (
        <p className="p-6 text-gray-400">No properties yet.</p>
      ) : (
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
            <tr>
              <th className="px-6 py-3 text-left">Name</th>
              <th className="px-6 py-3 text-left">Location</th>
              <th className="px-6 py-3 text-left">Owner</th>
              <th className="px-6 py-3 text-left">Agent</th>
              <th className="px-6 py-3 text-left">Units</th>
              <th className="px-6 py-3 text-left">Vacant</th>
              <th className="px-6 py-3 text-left">Assigned</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {properties.map((p) => {
              const summary = summaryByPropertyId.get(p.id);
              return (
                <Fragment key={p.id}>
                  <tr
                    className="hover:bg-gray-50 cursor-pointer transition"
                    onClick={() => onPropertyRowClick(p.id)}
                  >
                    <td className="px-6 py-3 font-medium text-blue-600">{p.name}</td>
                    <td className="px-6 py-3 text-gray-600">{p.location}</td>
                    <td className="px-6 py-3">{p.owner?.fullName ?? "-"}</td>
                    <td className="px-6 py-3">{p.agent?.fullName ?? "-"}</td>
                    <td className="px-6 py-3">{summary?.totalUnits ?? 0}</td>
                    <td className="px-6 py-3">{summary?.vacantUnits ?? 0}</td>
                    <td className="px-6 py-3">{summary?.assignedUnits ?? 0}</td>
                  </tr>

                  {expandedPropId === p.id && (
                    <tr className="bg-slate-50">
                      <td colSpan={7} className="px-6 py-4">
                        <div className="text-xs uppercase tracking-wide text-slate-500 mb-2">
                          Units for {p.name}
                        </div>
                        {unitsLoading ? (
                          <p className="text-sm text-slate-500">Loading units...</p>
                        ) : units.length === 0 ? (
                          <p className="text-sm text-slate-500">No units found for this property.</p>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                              <thead className="text-slate-500 uppercase text-xs">
                                <tr>
                                  <th className="text-left py-2">Unit</th>
                                  <th className="text-left py-2">Rent</th>
                                  <th className="text-left py-2">Garbage</th>
                                  <th className="text-left py-2">Water/Unit</th>
                                  <th className="text-left py-2">Meter</th>
                                  <th className="text-left py-2">Status</th>
                                  <th className="text-left py-2">Tenant</th>
                                  <th className="text-left py-2">Action</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200">
                                {units.map((u) => (
                                  <tr key={u.id}>
                                    <td className="py-2 text-slate-700">{u.unitNumber}</td>
                                    <td className="py-2 text-slate-700">{KES(Number(u.rentAmount))}</td>
                                    <td className="py-2 text-slate-700">{KES(Number(u.garbagePrice ?? 0))}</td>
                                    <td className="py-2 text-slate-700">{KES(Number(u.waterUnitRate ?? 0))}</td>
                                    <td className="py-2 text-slate-700">
                                      {Number(u.currentWaterReading ?? 0).toFixed(2)}
                                    </td>
                                    <td className="py-2">
                                      <Badge
                                        label={u.status}
                                        variant={u.status === "VACANT" ? "green" : "yellow"}
                                      />
                                    </td>
                                    <td className="py-2 text-slate-700">
                                      {assignedTenantByUnitId.get(u.id) ?? "-"}
                                    </td>
                                    <td className="py-2">
                                      {u.status === "VACANT" ? (
                                        <button
                                          onClick={() => onAssignTenant(u.id, p.id)}
                                          className="text-xs text-blue-600 hover:underline font-medium"
                                        >
                                          Assign Tenant
                                        </button>
                                      ) : (
                                        <span className="text-xs text-slate-400">
                                          Assigned to {assignedTenantByUnitId.get(u.id) ?? "tenant"}
                                        </span>
                                      )}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
