"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Badge from "@/components/ui/Badge";
import { useAuth } from "@/context/AuthContext";
import { maintenanceApi } from "@/lib/services";
import type { MaintenanceRequest, MaintenanceStatus } from "@/types";

const maintBadge = (s: MaintenanceStatus) =>
  s === "RESOLVED" ? "green" : s === "IN_PROGRESS" ? "blue" : "yellow";

export default function AgentViewTenantMaintenancePage() {
  const { user, isReady } = useAuth();
  const router = useRouter();
  const params = useParams();
  const tenantId = Number(params.tenantId);

  const [requests, setRequests] = useState<MaintenanceRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isReady && user && user.role !== "AGENT" && user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
      router.replace("/auth/login");
    }
  }, [isReady, user, router]);

  const fetchRequests = useCallback(async () => {
    if (!tenantId) return;
    try {
      const res = await maintenanceApi.listForTenant(tenantId);
      if (res.success) setRequests(res.data);
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => { fetchRequests(); }, [fetchRequests]);

  return (
    <div className="flex flex-col flex-1 overflow-y-auto">
      <Navbar title="Maintenance Requests" />
      <main className="flex-1 p-6 space-y-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { label: "Total Requests", value: requests.length, color: "text-gray-700" },
              { label: "Open", value: requests.filter((r) => r.status === "OPEN").length, color: "text-yellow-600" },
              { label: "Resolved", value: requests.filter((r) => r.status === "RESOLVED").length, color: "text-green-600" },
            ].map(({ label, value, color }) => (
              <div key={label} className="rounded-lg bg-gray-50 border border-gray-100 p-4">
                <p className="text-xs text-gray-400 uppercase mb-1">{label}</p>
                <p className={`text-xl font-bold ${color}`}>{value}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="font-semibold text-gray-700">Maintenance Requests</h2>
            <button onClick={fetchRequests} className="text-sm px-3 py-1.5 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50">Refresh</button>
          </div>
          {loading ? <p className="p-6 text-gray-400">Loading...</p>
            : requests.length === 0 ? <p className="p-6 text-gray-400">No maintenance requests submitted yet.</p>
            : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                    <tr>
                      <th className="px-6 py-3 text-left">Property</th>
                      <th className="px-6 py-3 text-left">Unit</th>
                      <th className="px-6 py-3 text-left">Issue</th>
                      <th className="px-6 py-3 text-left">Status</th>
                      <th className="px-6 py-3 text-left">Reported</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {requests.map((r) => (
                      <tr key={r.id} className="hover:bg-gray-50">
                        <td className="px-6 py-3 text-gray-700">{r.unit?.property?.name ?? "-"}</td>
                        <td className="px-6 py-3 text-gray-700">{r.unit?.unitNumber ?? "-"}</td>
                        <td className="px-6 py-3 text-gray-600 max-w-xs truncate">{r.issue}</td>
                        <td className="px-6 py-3"><Badge label={r.status} variant={maintBadge(r.status)} /></td>
                        <td className="px-6 py-3 text-gray-500">{r.createdAt ? new Date(r.createdAt).toLocaleString() : "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </div>
      </main>
    </div>
  );
}
