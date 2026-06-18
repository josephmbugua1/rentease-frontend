"use client";

import { useCallback, useEffect, useState } from "react";
import Navbar from "@/components/layout/Navbar";
import { propertyApi, userApi } from "@/lib/services";
import { useAuth } from "@/context/AuthContext";
import type { Property, User } from "@/types";
import axios from "axios";

const extractApiError = (error: unknown, fallback: string) => {
  if (axios.isAxiosError(error)) {
    return (
      (error.response?.data as { message?: string } | undefined)?.message ??
      fallback
    );
  }
  return fallback;
};

export default function AdminPropertiesPage() {
  const { user } = useAuth();
  const [properties, setProperties] = useState<Property[]>([]);
  const [owners, setOwners] = useState<User[]>([]);
  const [agents, setAgents] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    name: "",
    location: "",
    ownerId: "",
    agentId: "",
      managementFeeRate: "",
  });
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  const refreshData = useCallback(async () => {
    setLoading(true);
    const adminId = (user?.role === "ADMIN" || user?.role === "SUPER_ADMIN") ? user.id : undefined;
    try {
      const [propertiesRes, ownersRes, agentsRes] = await Promise.all([
        propertyApi.list(adminId),
        userApi.listByRole("OWNER", 0, 500),
        userApi.listByRole("AGENT", 0, 500),
      ]);

      if (propertiesRes.success) setProperties(propertiesRes.data);
      if (ownersRes.success) setOwners(Array.isArray(ownersRes.data) ? ownersRes.data : (ownersRes.data.content ?? []));
      if (agentsRes.success) setAgents(Array.isArray(agentsRes.data) ? agentsRes.data : (agentsRes.data.content ?? []));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  const handleCreateProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setFormSuccess("");
    setFormLoading(true);

    try {
      if (!user || (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN")) {
        throw new Error("Only admin or super admin can create properties.");
      }

      const response = await propertyApi.create({
        name: form.name.trim(),
        location: form.location.trim(),
        ownerId: form.ownerId ? Number(form.ownerId) : undefined,
        agentId: form.agentId ? Number(form.agentId) : undefined,
        creatorRole: user.role,
        creatorId: user.id,
          managementFeeRate: form.managementFeeRate ? Number(form.managementFeeRate) : undefined,
      });

      if (!response.success) {
        setFormError(response.message || "Failed to create property.");
        return;
      }

      setFormSuccess("Property created successfully.");
        setForm({ name: "", location: "", ownerId: "", agentId: "", managementFeeRate: "" });
      await refreshData();
    } catch (error) {
      setFormError(extractApiError(error, "Failed to create property."));
    } finally {
      setFormLoading(false);
    }
  };

  return (
    <div className="flex flex-col flex-1 overflow-y-auto">
      <Navbar title="Admin Properties" />
      <main className="flex-1 p-6 space-y-6">
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <section className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-1">Create Property</h3>
            <p className="text-sm text-gray-500 mb-4">Only admins and super admins can create properties.</p>

            <form onSubmit={handleCreateProperty} className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Property Name</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Sunrise Apartments"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
                <input
                  required
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder="Nairobi"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Owner (optional)</label>
                <select
                  value={form.ownerId}
                  onChange={(e) => setForm({ ...form, ownerId: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Unassigned</option>
                  {owners.map((owner) => (
                    <option key={owner.id} value={owner.id}>
                      {owner.fullName} ({owner.email})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Agent (optional)</label>
                <select
                  value={form.agentId}
                  onChange={(e) => setForm({ ...form, agentId: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Unassigned</option>
                  {agents.map((agent) => (
                    <option key={agent.id} value={agent.id}>
                      {agent.fullName} ({agent.email})
                    </option>
                  ))}
                </select>
              </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Management Fee Rate (%)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      value={form.managementFeeRate}
                      onChange={(e) => setForm({ ...form, managementFeeRate: e.target.value })}
                      placeholder="e.g. 10"
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">%</span>
                  </div>
                  <p className="text-xs text-gray-400 mt-1">The percentage of collected revenue charged as the management fee for this property.</p>
                </div>

              {formError && (
                <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {formError}
                </p>
              )}
              {formSuccess && (
                <p className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                  {formSuccess}
                </p>
              )}

              <button
                type="submit"
                disabled={formLoading}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg py-2.5 transition disabled:opacity-60"
              >
                {formLoading ? "Creating property..." : "Create Property"}
              </button>
            </form>
          </section>

          <section className="bg-white rounded-xl shadow-sm border border-gray-100">
            <div className="px-6 py-4 border-b border-gray-100">
              <h3 className="text-lg font-semibold text-gray-800">Properties</h3>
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
                      <th className="px-6 py-3 text-left">Name</th>
                      <th className="px-6 py-3 text-left">Location</th>
                      <th className="px-6 py-3 text-left">Owner</th>
                      <th className="px-6 py-3 text-left">Agent</th>
                        <th className="px-6 py-3 text-left">Mgmt Fee</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {properties.map((property) => (
                      <tr key={property.id}>
                        <td className="px-6 py-3 text-gray-800 font-medium">{property.name}</td>
                        <td className="px-6 py-3 text-gray-600">{property.location}</td>
                        <td className="px-6 py-3 text-gray-600">{property.owner?.fullName ?? "-"}</td>
                        <td className="px-6 py-3 text-gray-600">{property.agent?.fullName ?? "Unassigned"}</td>
                          <td className="px-6 py-3 text-gray-600">
                            {property.managementFeeRate != null
                              ? <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">{property.managementFeeRate}%</span>
                              : <span className="text-xs text-gray-400">—</span>}
                          </td>
                      </tr>
                    ))}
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
