"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Navbar from "@/components/layout/Navbar";
import Badge from "@/components/ui/Badge";
import { maintenanceApi } from "@/lib/services";
import type { MaintenanceRequest, MaintenanceStatus } from "@/types";

const maintBadge = (status: MaintenanceStatus) => {
  if (status === "RESOLVED") return "green";
  if (status === "IN_PROGRESS") return "blue";
  return "yellow";
};

export default function TenantMaintenancePage() {
  const { user, isReady } = useAuth();
  const router = useRouter();
  const [requests, setRequests] = useState<MaintenanceRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isReady && user && user.role !== "TENANT") {
      router.replace("/auth/login");
    }
  }, [isReady, user, router]);

  const fetchRequests = useCallback(async () => {
    if (!user) return;
    try {
      const res = await maintenanceApi.listForTenant(user.id);
      if (res.success) {
        setRequests(res.data);
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      fetchRequests();
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, [fetchRequests]);

  return (
    <div className="flex flex-col flex-1 overflow-y-auto">
      <Navbar title="Maintenance" />
      <main className="flex-1 p-6 space-y-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-lg bg-gray-50 border border-gray-100 p-4">
              <p className="text-xs text-gray-400 uppercase mb-1">Total Requests</p>
              <p className="text-xl font-bold text-gray-700">{requests.length}</p>
            </div>
            <div className="rounded-lg bg-gray-50 border border-gray-100 p-4">
              <p className="text-xs text-gray-400 uppercase mb-1">Open</p>
              <p className="text-xl font-bold text-yellow-600">
                {requests.filter((request) => request.status === "OPEN").length}
              </p>
            </div>
            <div className="rounded-lg bg-gray-50 border border-gray-100 p-4">
              <p className="text-xs text-gray-400 uppercase mb-1">Resolved</p>
              <p className="text-xl font-bold text-green-600">
                {requests.filter((request) => request.status === "RESOLVED").length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between gap-3">
            <h2 className="font-semibold text-gray-700">My Maintenance Requests</h2>
            <button
              onClick={fetchRequests}
              className="text-sm px-3 py-1.5 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50"
            >
              Refresh
            </button>
          </div>

          {loading ? (
            <p className="p-6 text-gray-400">Loading...</p>
          ) : requests.length === 0 ? (
            <p className="p-6 text-gray-400">No maintenance requests submitted yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                <tr>
                  <th className="px-6 py-3 text-left">Property / Apartment</th>
                  <th className="px-6 py-3 text-left">Unit</th>
                  <th className="px-6 py-3 text-left">Issue</th>
                  <th className="px-6 py-3 text-left">Status</th>
                  <th className="px-6 py-3 text-left">Reported</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {requests.map((request) => (
                  <tr key={request.id} className="hover:bg-gray-50 transition">
                    <td className="px-6 py-3 text-gray-700">{request.unit?.property?.name ?? "-"}</td>
                    <td className="px-6 py-3 text-gray-700">{request.unit?.unitNumber ?? "-"}</td>
                    <td className="px-6 py-3 text-gray-600 max-w-xs truncate">{request.issue}</td>
                    <td className="px-6 py-3">
                      <Badge label={request.status} variant={maintBadge(request.status)} />
                    </td>
                    <td className="px-6 py-3 text-gray-500">
                      {request.createdAt ? new Date(request.createdAt).toLocaleString() : "-"}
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