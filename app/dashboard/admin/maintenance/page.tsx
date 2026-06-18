"use client";

import axios from "axios";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Badge from "@/components/ui/Badge";
import { useAuth } from "@/context/AuthContext";
import { maintenanceApi } from "@/lib/services";
import type { MaintenanceRequest, MaintenanceStatus } from "@/types";

const maintBadge = (status: MaintenanceStatus) => {
  if (status === "RESOLVED") return "green";
  if (status === "IN_PROGRESS") return "blue";
  return "yellow";
};

const extractApiError = (error: unknown, fallback: string) => {
  if (axios.isAxiosError(error)) {
    return (
      (error.response?.data as { message?: string } | undefined)?.message ??
      fallback
    );
  }
  return fallback;
};

export default function AdminMaintenancePage() {
  const { user, isReady } = useAuth();
  const router = useRouter();
  const [maintenance, setMaintenance] = useState<MaintenanceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isReady && user && user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
      router.replace("/auth/login");
    }
  }, [isReady, user, router]);

  const adminId = (user?.role === "ADMIN" || user?.role === "SUPER_ADMIN") ? user.id : undefined;

  const fetchMaintenance = useCallback(async () => {
    try {
      const res = await maintenanceApi.list(adminId);
      if (res.success) {
        setMaintenance(res.data);
      }
    } catch (err) {
      setError(extractApiError(err, "Failed to load maintenance requests."));
    } finally {
      setLoading(false);
    }
  }, [adminId]);

  useEffect(() => {
    fetchMaintenance();
  }, [fetchMaintenance]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      fetchMaintenance();
    }, 5000);
    return () => window.clearInterval(intervalId);
  }, [fetchMaintenance]);

  const handleStatusUpdate = async (id: number, status: MaintenanceStatus) => {
    setError("");
    try {
      await maintenanceApi.updateStatus(id, status);
      await fetchMaintenance();
    } catch (err) {
      setError(extractApiError(err, "Failed to update maintenance status."));
    }
  };

  const openRequests = maintenance.filter((r) => r.status === "OPEN").length;

  return (
    <div className="flex flex-col flex-1 overflow-y-auto">
      <Navbar title="Maintenance" />
      <main className="flex-1 p-6 space-y-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-lg bg-gray-50 border border-gray-100 p-4">
              <p className="text-xs text-gray-400 uppercase mb-1">Total Requests</p>
              <p className="text-xl font-bold text-gray-700">{maintenance.length}</p>
            </div>
            <div className="rounded-lg bg-gray-50 border border-gray-100 p-4">
              <p className="text-xs text-gray-400 uppercase mb-1">Open</p>
              <p className="text-xl font-bold text-red-600">{openRequests}</p>
            </div>
            <div className="rounded-lg bg-gray-50 border border-gray-100 p-4">
              <p className="text-xs text-gray-400 uppercase mb-1">Resolved</p>
              <p className="text-xl font-bold text-green-600">
                {maintenance.filter((r) => r.status === "RESOLVED").length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between gap-3">
            <h2 className="font-semibold text-gray-700">Maintenance Requests From Tenants</h2>
            <button
              onClick={fetchMaintenance}
              className="text-sm px-3 py-1.5 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50"
            >
              Refresh
            </button>
          </div>

          {loading ? (
            <p className="p-6 text-gray-400">Loading...</p>
          ) : error ? (
            <p className="p-6 text-red-500">{error}</p>
          ) : maintenance.length === 0 ? (
            <p className="p-6 text-gray-400">No maintenance requests yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                <tr>
                  <th className="px-6 py-3 text-left">Tenant</th>
                  <th className="px-6 py-3 text-left">Property / Apartment</th>
                  <th className="px-6 py-3 text-left">Unit</th>
                  <th className="px-6 py-3 text-left">Issue</th>
                  <th className="px-6 py-3 text-left">Status</th>
                  <th className="px-6 py-3 text-left">Reported</th>
                  <th className="px-6 py-3 text-left">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {maintenance.map((request) => (
                  <tr key={request.id} className="hover:bg-gray-50 transition">
                    <td className="px-6 py-3 text-gray-700">{request.tenant?.fullName ?? "-"}</td>
                    <td className="px-6 py-3 text-gray-700">{request.unit?.property?.name ?? "-"}</td>
                    <td className="px-6 py-3 text-gray-700">{request.unit?.unitNumber ?? "-"}</td>
                    <td className="px-6 py-3 text-gray-600 max-w-xs truncate">{request.issue}</td>
                    <td className="px-6 py-3">
                      <Badge label={request.status} variant={maintBadge(request.status)} />
                    </td>
                    <td className="px-6 py-3 text-gray-500">
                      {request.createdAt ? new Date(request.createdAt).toLocaleString() : "-"}
                    </td>
                    <td className="px-6 py-3 flex gap-2">
                      {request.status === "OPEN" && (
                        <button
                          onClick={() => handleStatusUpdate(request.id, "IN_PROGRESS")}
                          className="text-xs text-blue-600 hover:underline"
                        >
                          Start
                        </button>
                      )}
                      {request.status === "IN_PROGRESS" && (
                        <button
                          onClick={() => handleStatusUpdate(request.id, "RESOLVED")}
                          className="text-xs text-green-600 hover:underline"
                        >
                          Resolve
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </main>
    </div>
  );
}
