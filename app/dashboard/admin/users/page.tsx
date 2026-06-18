"use client";

import { useCallback, useEffect, useState } from "react";
import Navbar from "@/components/layout/Navbar";
import Pagination from "@/components/ui/Pagination";
import { propertyApi, userApi } from "@/lib/services";
import { useAuth } from "@/context/AuthContext";
import type { Property, Role, User } from "@/types";
import axios from "axios";

const BASE_MANAGED_ROLES: Array<{ value: Role; label: string }> = [
  { value: "AGENT", label: "Agent" },
  { value: "OWNER", label: "Owner" },
  { value: "TENANT", label: "Tenant" },
];

const extractApiError = (error: unknown, fallback: string) => {
  if (axios.isAxiosError(error)) {
    return (
      (error.response?.data as { message?: string } | undefined)?.message ??
      fallback
    );
  }
  return fallback;
};

export default function AdminManageUsersPage() {
  const { user } = useAuth();
  const [agents, setAgents] = useState<User[]>([]);
  const [owners, setOwners] = useState<User[]>([]);
  const [admins, setAdmins] = useState<User[]>([]);
  const [tenants, setTenants] = useState<User[]>([]);
  const [sessionPasswords, setSessionPasswords] = useState<Record<number, string>>({});
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRoleView, setSelectedRoleView] = useState<"AGENT" | "OWNER" | "ADMIN" | "TENANT">("AGENT");

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    role: "AGENT" as Role,
    propertyId: "",
    phoneNumber: "",
  });
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");
  const [deleteAdminId, setDeleteAdminId] = useState<number | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const getPasswordStorageKey = useCallback(() => {
    if (!user) return null;
    return `adminPasswords_${user.id}`;
  }, [user]);

  useEffect(() => {
    const key = getPasswordStorageKey();
    if (!key) return;
    try {
      const stored = localStorage.getItem(key);
      if (stored) {
        setSessionPasswords(JSON.parse(stored));
      }
    } catch {
      // ignore
    }
  }, [getPasswordStorageKey]);

  const refreshData = useCallback(async () => {
    setLoading(true);
    const adminId = (user?.role === "ADMIN" || user?.role === "SUPER_ADMIN") ? user.id : undefined;
    try {
      const [agentsRes, ownersRes, adminsRes, tenantsRes, propertiesRes] = await Promise.all([
        userApi.listByRole("AGENT", 0, 500),
        userApi.listByRole("OWNER", 0, 500),
        userApi.listByRole("ADMIN", 0, 500),
        userApi.listByRole("TENANT", 0, 500),
        propertyApi.list(adminId),
      ]);

      if (agentsRes.success) setAgents(Array.isArray(agentsRes.data) ? agentsRes.data : (agentsRes.data.content ?? []));
      if (ownersRes.success) setOwners(Array.isArray(ownersRes.data) ? ownersRes.data : (ownersRes.data.content ?? []));
      if (adminsRes.success) setAdmins(Array.isArray(adminsRes.data) ? adminsRes.data : (adminsRes.data.content ?? []));
      if (tenantsRes.success) setTenants(Array.isArray(tenantsRes.data) ? tenantsRes.data : (tenantsRes.data.content ?? []));
      if (propertiesRes.success) setProperties(propertiesRes.data);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setFormSuccess("");
    setFormLoading(true);
    const canCreateAdmins = user?.role === "SUPER_ADMIN";

    try {
      if (!user || (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN")) {
        throw new Error("Only admin or super admin can create user accounts.");
      }

      if (user.role === "ADMIN" && form.role === "ADMIN") {
        throw new Error("Only super admin can create admin accounts.");
      }

      if (form.role !== "AGENT" && form.role !== "OWNER" && form.role !== "ADMIN" && form.role !== "TENANT") {
        throw new Error("Only Agent, Owner, Tenant, or Admin accounts can be created from this page.");
      }

      const res = await userApi.adminCreate({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
        propertyId: form.propertyId ? Number(form.propertyId) : undefined,
        phoneNumber: form.phoneNumber.trim(),
      });

      if (!res.success) {
        setFormError(res.message || "Failed to create user.");
        return;
      }

      setSessionPasswords((prev) => {
        const updated = { ...prev, [res.data.id]: form.password };
        const key = user ? `adminPasswords_${user.id}` : null;
        if (key) {
          try { localStorage.setItem(key, JSON.stringify(updated)); } catch { /* ignore */ }
        }
        return updated;
      });

      const roleLabel = form.role === "AGENT" ? "Agent" : form.role === "OWNER" ? "Owner" : form.role === "TENANT" ? "Tenant" : "Admin";
      setFormSuccess(`${roleLabel} account created successfully.`);
      setForm({ fullName: "", email: "", password: "", role: "AGENT", propertyId: "", phoneNumber: "" });
      await refreshData();
    } catch (error) {
      setFormError(extractApiError(error, "Failed to create user."));
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteAdmin = async () => {
    if (!deleteAdminId) return;
    setDeleteLoading(true);
    setDeleteError("");
    try {
      const res = await userApi.deleteAdmin(deleteAdminId);
      if (!res.success) {
        setDeleteError(res.message || "Failed to delete admin.");
        return;
      }
      setDeleteAdminId(null);
      await refreshData();
    } catch (error) {
      setDeleteError(extractApiError(error, "Failed to delete admin."));
    } finally {
      setDeleteLoading(false);
    }
  };

  const canCreateAdmins = user?.role === "SUPER_ADMIN";
  const managedRoles = canCreateAdmins
    ? [...BASE_MANAGED_ROLES, { value: "ADMIN" as Role, label: "Admin" }]
    : BASE_MANAGED_ROLES;

  const [usersPage, setUsersPage] = useState(0);
  const PAGE_SIZE = 20;

  const displayedUsers =
    selectedRoleView === "AGENT"
      ? agents
      : selectedRoleView === "OWNER"
        ? owners
        : selectedRoleView === "TENANT"
          ? tenants
          : admins;

  const totalPages = Math.ceil(displayedUsers.length / PAGE_SIZE);
  const pagedUsers = displayedUsers.slice(usersPage * PAGE_SIZE, (usersPage + 1) * PAGE_SIZE);

  const handleRoleViewChange = (role: "AGENT" | "OWNER" | "ADMIN" | "TENANT") => {
    setSelectedRoleView(role);
    setUsersPage(0);
  };

  return (
    <div className="flex flex-col flex-1 overflow-y-auto">
      <Navbar title="Manage Users" />
      <main className="flex-1 p-6 space-y-6">
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <section className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-1">Create User Account</h3>
            <p className="text-sm text-gray-500 mb-4">Admins can create Agent, Owner, and Tenant accounts. Super admins can also create Admin accounts.</p>

            <form onSubmit={handleCreateUser} className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value as Role, propertyId: "" })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {managedRoles.map((role) => (
                    <option key={role.value} value={role.value}>
                      {role.label}
                    </option>
                  ))}
                </select>
              </div>

              {form.role !== "TENANT" && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Assign to Property
                  </label>
                  <select
                    value={form.propertyId}
                    onChange={(e) => setForm({ ...form, propertyId: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select property (optional)</option>
                    {properties.map((property) => (
                      <option key={property.id} value={property.id}>
                        {property.name} - {property.location}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-gray-500 mt-1">
                    The new {form.role === "AGENT" ? "agent" : form.role === "OWNER" ? "owner" : "admin"} will be assigned to this property.
                  </p>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                <input
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="Jane Doe"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="name@example.com"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                <input
                  required
                  minLength={6}
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Minimum 6 characters"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
                <input
                  required
                  type="tel"
                  value={form.phoneNumber}
                  onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
                  placeholder="0712345678"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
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
                {formLoading
                  ? "Creating user..."
                  : `Create ${form.role === "AGENT" ? "Agent" : form.role === "OWNER" ? "Owner" : form.role === "TENANT" ? "Tenant" : "Admin"}`}
              </button>
            </form>
          </section>

          <section className="bg-white rounded-xl shadow-sm border border-gray-100">
            <div className="px-6 py-4 border-b border-gray-100">
              <h3 className="text-lg font-semibold text-gray-800">User Accounts</h3>
              <p className="text-xs text-gray-500 mt-1">
                Passwords are only visible for accounts created in this session.
              </p>
              <div className="mt-3 inline-flex rounded-lg border border-gray-200 bg-gray-50 p-1 gap-1">
                <button
                  type="button"
                  onClick={() => handleRoleViewChange("AGENT")}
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
                  onClick={() => handleRoleViewChange("OWNER")}
                  className={`px-3 py-1.5 rounded-md text-sm font-medium transition ${
                    selectedRoleView === "OWNER"
                      ? "bg-blue-600 text-white"
                      : "text-gray-600 hover:text-gray-800"
                  }`}
                >
                  Owners ({owners.length})
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleViewChange("ADMIN")}
                  className={`px-3 py-1.5 rounded-md text-sm font-medium transition ${
                    selectedRoleView === "ADMIN"
                      ? "bg-blue-600 text-white"
                      : "text-gray-600 hover:text-gray-800"
                  }`}
                >
                  Admins ({admins.length})
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleViewChange("TENANT")}
                  className={`px-3 py-1.5 rounded-md text-sm font-medium transition ${
                    selectedRoleView === "TENANT"
                      ? "bg-blue-600 text-white"
                      : "text-gray-600 hover:text-gray-800"
                  }`}
                >
                  Tenants ({tenants.length})
                </button>
              </div>
            </div>

            {loading ? (
              <p className="p-6 text-sm text-gray-500">Loading users...</p>
            ) : displayedUsers.length === 0 ? (
              <p className="p-6 text-sm text-gray-500">
                No {selectedRoleView === "AGENT" ? "agents" : selectedRoleView === "OWNER" ? "owners" : selectedRoleView === "TENANT" ? "tenants" : "admins"} found.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                    <tr>
                      <th className="px-6 py-3 text-left">Role</th>
                      <th className="px-6 py-3 text-left">Name</th>
                      <th className="px-6 py-3 text-left">Email</th>
                      <th className="px-6 py-3 text-left">Password</th>
                      {user?.role === "SUPER_ADMIN" && selectedRoleView === "ADMIN" && (
                        <th className="px-6 py-3 text-left">Actions</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {pagedUsers.map((account) => (
                      <tr key={account.id}>
                        <td className="px-6 py-3 text-gray-600">{account.role}</td>
                        <td className="px-6 py-3 text-gray-800 font-medium">{account.fullName}</td>
                        <td className="px-6 py-3 text-gray-600">{account.email}</td>
                        <td className="px-6 py-3 text-gray-600">
                          {sessionPasswords[account.id] ? (
                            <span className="font-mono text-xs">{sessionPasswords[account.id]}</span>
                          ) : (
                            <span className="text-gray-400">Unavailable</span>
                          )}
                        </td>
                        {user?.role === "SUPER_ADMIN" && selectedRoleView === "ADMIN" && (
                          <td className="px-6 py-3">
                            <button
                              onClick={() => { setDeleteAdminId(account.id); setDeleteError(""); }}
                              className="text-red-600 hover:text-red-800 text-xs font-medium px-2 py-1 rounded hover:bg-red-50 transition"
                            >
                              Delete
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <Pagination
                  page={usersPage}
                  totalPages={totalPages}
                  totalElements={displayedUsers.length}
                  size={PAGE_SIZE}
                  onPageChange={setUsersPage}
                />
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Delete Admin Confirm Dialog */}
      {deleteAdminId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm mx-4">
            <div className="flex items-center gap-3 mb-3">
              <div className="flex-shrink-0 w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                <svg className="w-5 h-5 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                </svg>
              </div>
              <div>
                <h3 className="text-base font-semibold text-gray-900">Delete Admin</h3>
                <p className="text-sm text-gray-500">This will disable the admin account.</p>
              </div>
            </div>

            <p className="text-sm text-gray-700 mb-4">
              Are you sure you want to delete <span className="font-semibold">{admins.find(a => a.id === deleteAdminId)?.fullName}</span>? This action cannot be undone.
            </p>

            {deleteError && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2 mb-3">
                {deleteError}
              </p>
            )}

            <div className="flex gap-3 justify-end">
              <button
                onClick={() => { setDeleteAdminId(null); setDeleteError(""); }}
                disabled={deleteLoading}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteAdmin}
                disabled={deleteLoading}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition disabled:opacity-60 flex items-center gap-1.5"
              >
                {deleteLoading ? "Deleting..." : "Delete Admin"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
