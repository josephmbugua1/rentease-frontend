"use client";

import { useCallback, useEffect, useState } from "react";
import Navbar from "@/components/layout/Navbar";
import StatCard from "@/components/ui/StatCard";
import { useAuth } from "@/context/AuthContext";
import { propertyApi, userApi } from "@/lib/services";
import type { Property, PropertyUnitSummary, User } from "@/types";

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const [agents, setAgents] = useState<User[]>([]);
  const [owners, setOwners] = useState<User[]>([]);
  const [tenants, setTenants] = useState<User[]>([]);
  const [admins, setAdmins] = useState<User[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [propertySummaries, setPropertySummaries] = useState<PropertyUnitSummary[]>([]);
  const [propertiesCount, setPropertiesCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedRoleView, setSelectedRoleView] = useState<"AGENT" | "OWNER" | "ADMIN">("AGENT");

  const refreshData = useCallback(async () => {
    setLoading(true);
    setError("");
    const adminId = (user?.role === "ADMIN" || user?.role === "SUPER_ADMIN") ? user.id : undefined;
    try {
      const [agentsRes, ownersRes, tenantsRes, adminsRes, propertiesRes, summariesRes] = await Promise.all([
        userApi.listByRole("AGENT", 0, 500),
        userApi.listByRole("OWNER", 0, 500),
        userApi.listByRole("TENANT", 0, 500),
        userApi.listByRole("ADMIN", 0, 500),
        propertyApi.list(adminId),
        propertyApi.summary(adminId),
      ]);

      if (agentsRes.success) setAgents(Array.isArray(agentsRes.data) ? agentsRes.data : (agentsRes.data.content ?? []));
      if (ownersRes.success) setOwners(Array.isArray(ownersRes.data) ? ownersRes.data : (ownersRes.data.content ?? []));
      if (tenantsRes.success) setTenants(Array.isArray(tenantsRes.data) ? tenantsRes.data : (tenantsRes.data.content ?? []));
      if (adminsRes.success) setAdmins(Array.isArray(adminsRes.data) ? adminsRes.data : (adminsRes.data.content ?? []));
      if (propertiesRes.success) {
        setProperties(propertiesRes.data);
        setPropertiesCount(propertiesRes.data.length);
      }
      if (summariesRes.success) setPropertySummaries(summariesRes.data);
    } catch (err) {
      const message =
        typeof err === "object" && err !== null && "message" in err
          ? String((err as { message: unknown }).message)
          : "Failed to load dashboard data.";
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  const displayedUsers =
    selectedRoleView === "AGENT" ? agents
    : selectedRoleView === "OWNER" ? owners
    : admins;
  const summaryByPropertyId = new Map(
    propertySummaries.map((summary) => [summary.propertyId, summary]),
  );

  return (
    <div className="flex flex-col flex-1 overflow-y-auto">
      <Navbar title="Admin Dashboard" />
      <main className="flex-1 p-6 space-y-6">
        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Agents" value={loading ? "..." : agents.length} color="blue" />
          <StatCard title="Owners" value={loading ? "..." : owners.length} color="green" />
          <StatCard title="Tenants" value={loading ? "..." : tenants.length} color="yellow" />
          <StatCard title="Properties" value={loading ? "..." : propertiesCount} color="red" />
          {user?.role === "SUPER_ADMIN" && (
            <StatCard title="Admins" value={loading ? "..." : admins.length} color="blue" />
          )}
        </div>

        <div className="grid grid-cols-1 gap-6">
          <section className="bg-white rounded-xl shadow-sm border border-gray-100">
            <div className="px-6 py-4 border-b border-gray-100">
              <h3 className="text-lg font-semibold text-gray-800">User Accounts</h3>
              <div className="mt-3 inline-flex rounded-lg border border-gray-200 bg-gray-50 p-1 gap-1">
                <button
                  type="button"
                  onClick={() => setSelectedRoleView("AGENT")}
                  className={`px-3 py-1.5 rounded-md text-sm font-medium transition ${
                    selectedRoleView === "AGENT"
                      ? "bg-blue-600 text-white"
                      : "text-gray-600 hover:text-gray-800"
                  }`}
                >
                  Agents ({agents.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedRoleView("OWNER")}
                  className={`px-3 py-1.5 rounded-md text-sm font-medium transition ${
                    selectedRoleView === "OWNER"
                      ? "bg-blue-600 text-white"
                      : "text-gray-600 hover:text-gray-800"
                  }`}
                >
                  Owners ({owners.length})
                </button>
                {user?.role === "SUPER_ADMIN" && (
                  <button
                    type="button"
                    onClick={() => setSelectedRoleView("ADMIN")}
                    className={`px-3 py-1.5 rounded-md text-sm font-medium transition ${
                      selectedRoleView === "ADMIN"
                        ? "bg-blue-600 text-white"
                        : "text-gray-600 hover:text-gray-800"
                    }`}
                  >
                    Admins ({admins.length})
                  </button>
                )}
              </div>
            </div>

            {loading ? (
              <p className="p-6 text-sm text-gray-500">Loading users...</p>
            ) : displayedUsers.length === 0 ? (
              <p className="p-6 text-sm text-gray-500">
                No {selectedRoleView === "AGENT" ? "agents" : selectedRoleView === "OWNER" ? "owners" : "admins"} found.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                    <tr>
                      <th className="px-6 py-3 text-left">Name</th>
                      <th className="px-6 py-3 text-left">Email</th>
                      <th className="px-6 py-3 text-left">Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {displayedUsers.map((user) => (
                      <tr key={user.id}>
                        <td className="px-6 py-3 text-gray-800 font-medium">{user.fullName}</td>
                        <td className="px-6 py-3 text-gray-600">{user.email}</td>
                        <td className="px-6 py-3 text-gray-600">{user.role}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="bg-white rounded-xl shadow-sm border border-gray-100">
            <div className="px-6 py-4 border-b border-gray-100">
              <h3 className="text-lg font-semibold text-gray-800">Properties Occupancy</h3>
              <p className="text-sm text-gray-500 mt-1">
                View all properties and unit occupation status per property.
              </p>
            </div>

            {loading ? (
              <p className="p-6 text-sm text-gray-500">Loading properties...</p>
            ) : properties.length === 0 ? (
              <p className="p-6 text-sm text-gray-500">No properties found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                    <tr>
                      <th className="px-6 py-3 text-left">Property</th>
                      <th className="px-6 py-3 text-left">Owner</th>
                      <th className="px-6 py-3 text-left">Agent</th>
                      <th className="px-6 py-3 text-left">Total Units</th>
                      <th className="px-6 py-3 text-left">Occupied</th>
                      <th className="px-6 py-3 text-left">Vacant</th>
                      <th className="px-6 py-3 text-left">Occupancy Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {properties.map((property) => {
                      const summary = summaryByPropertyId.get(property.id);
                      const totalUnits = summary?.totalUnits ?? 0;
                      const occupiedUnits = summary?.assignedUnits ?? 0;
                      const vacantUnits = summary?.vacantUnits ?? 0;

                      const status = totalUnits === 0
                        ? "No Units"
                        : occupiedUnits === 0
                          ? "Fully Vacant"
                          : vacantUnits === 0
                            ? "Fully Occupied"
                            : "Partially Occupied";

                      return (
                        <tr key={property.id}>
                          <td className="px-6 py-3 text-gray-800 font-medium">
                            <div>{property.name}</div>
                            <div className="text-xs text-gray-500">{property.location}</div>
                          </td>
                          <td className="px-6 py-3 text-gray-600">{property.owner?.fullName ?? "-"}</td>
                          <td className="px-6 py-3 text-gray-600">{property.agent?.fullName ?? "Unassigned"}</td>
                          <td className="px-6 py-3 text-gray-700">{totalUnits}</td>
                          <td className="px-6 py-3 text-gray-700">{occupiedUnits}</td>
                          <td className="px-6 py-3 text-gray-700">{vacantUnits}</td>
                          <td className="px-6 py-3">
                            <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium bg-gray-100 text-gray-700">
                              {status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
