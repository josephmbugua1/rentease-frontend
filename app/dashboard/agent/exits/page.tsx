"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import Navbar from "@/components/layout/Navbar";
import Badge from "@/components/ui/Badge";
import { useAuth } from "@/context/AuthContext";
import { exitRequestApi } from "@/lib/services";
import type { ExitRequest, ExitRequestStatus } from "@/types";

const statusBadge = (status: ExitRequestStatus) => {
  if (status === "APPROVED") return "green";
  if (status === "REJECTED") return "red";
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

export default function AgentExitsPage() {
  const { user, isReady } = useAuth();
  const router = useRouter();
  const [requests, setRequests] = useState<ExitRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isReady && user && user.role !== "AGENT" && user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
      router.replace(user.role === "TENANT" ? "/dashboard/tenant" : "/dashboard/owner");
    }
  }, [isReady, user, router]);

  const fetchExitRequests = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    const adminId = (user.role === "ADMIN" || user.role === "SUPER_ADMIN") ? user.id : undefined;
    const agentId = user.role === "AGENT" ? user.id : undefined;

    setLoading(true);
    setError("");
    try {
      const res = await exitRequestApi.list();
      if (res.success) {
        setRequests(res.data);
      }
    } catch (err) {
      setError(extractApiError(err, "Failed to load exit requests"));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchExitRequests();
  }, [fetchExitRequests]);

  // Poll every 5 seconds for new exit requests
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      fetchExitRequests();
    }, 5000);
    return () => window.clearInterval(intervalId);
  }, [fetchExitRequests]);

  const handleApprove = async (id: number) => {
    if (!user) return;
    setActionLoading(id);
    try {
      await exitRequestApi.approve(id);
      fetchExitRequests();
    } catch (err) {
      alert(extractApiError(err, "Failed to approve exit request"));
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (id: number) => {
    if (!confirm("Are you sure you want to reject this exit request?")) return;
    setActionLoading(id);
    try {
      await exitRequestApi.reject(id);
      fetchExitRequests();
    } catch (err) {
      alert(extractApiError(err, "Failed to reject exit request"));
    } finally {
      setActionLoading(null);
    }
  };

  const pending = requests.filter((r) => r.status === "PENDING");
  const processed = requests.filter((r) => r.status !== "PENDING");

  return (
    <div className="flex flex-col flex-1 overflow-y-auto">
      <Navbar title="Exit Requests" />
      <main className="flex-1 p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-lg bg-white border border-gray-100 p-4 shadow-sm">
            <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Total Requests</p>
            <p className="text-xl font-bold text-gray-700">{requests.length}</p>
          </div>
          <div className="rounded-lg bg-white border border-gray-100 p-4 shadow-sm">
            <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Pending</p>
            <p className="text-xl font-bold text-yellow-700">{pending.length}</p>
          </div>
          <div className="rounded-lg bg-white border border-gray-100 p-4 shadow-sm">
            <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Processed</p>
            <p className="text-xl font-bold text-green-700">{processed.length}</p>
          </div>
        </div>

        {/* Pending Requests */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100">
          <div className="px-6 py-4 border-b border-gray-100 font-semibold text-gray-700">
            Pending Exit Requests
          </div>

          {loading ? (
            <p className="p-6 text-gray-400">Loading...</p>
          ) : error ? (
            <p className="p-6 text-red-500">{error}</p>
          ) : pending.length === 0 ? (
            <p className="p-6 text-gray-400">No pending exit requests.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                <tr>
                  <th className="px-6 py-3 text-left">Tenant</th>
                  <th className="px-6 py-3 text-left">Property</th>
                  <th className="px-6 py-3 text-left">Unit</th>
                  <th className="px-6 py-3 text-left">Exit Date</th>
                  <th className="px-6 py-3 text-left">Reason</th>
                  <th className="px-6 py-3 text-left">Requested</th>
                  <th className="px-6 py-3 text-left">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {pending.map((request) => (
                  <tr key={request.id} className="hover:bg-gray-50 transition">
                    <td className="px-6 py-3 text-gray-700 font-medium">{request.tenantName}</td>
                    <td className="px-6 py-3 text-gray-700">{request.propertyName}</td>
                    <td className="px-6 py-3 text-gray-700">{request.unitNumber}</td>
                    <td className="px-6 py-3 text-gray-700">{request.exitDate}</td>
                    <td className="px-6 py-3 text-gray-600 text-xs max-w-xs truncate">{request.reason}</td>
                    <td className="px-6 py-3 text-gray-500 text-xs">
                      {new Date(request.requestedAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-3 flex gap-2">
                      <button
                        onClick={() => handleApprove(request.id)}
                        disabled={actionLoading === request.id}
                        className="px-3 py-1 text-xs font-medium rounded-lg bg-green-100 text-green-700 hover:bg-green-200 transition disabled:opacity-60"
                      >
                        {actionLoading === request.id ? "…" : "Approve"}
                      </button>
                      <button
                        onClick={() => handleReject(request.id)}
                        disabled={actionLoading === request.id}
                        className="px-3 py-1 text-xs font-medium rounded-lg bg-red-100 text-red-700 hover:bg-red-200 transition disabled:opacity-60"
                      >
                        {actionLoading === request.id ? "…" : "Reject"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Processed Requests */}
        {processed.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100">
            <div className="px-6 py-4 border-b border-gray-100 font-semibold text-gray-700">
              Processed Exit Requests
            </div>

            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                <tr>
                  <th className="px-6 py-3 text-left">Tenant</th>
                  <th className="px-6 py-3 text-left">Property</th>
                  <th className="px-6 py-3 text-left">Unit</th>
                  <th className="px-6 py-3 text-left">Exit Date</th>
                  <th className="px-6 py-3 text-left">Status</th>
                  <th className="px-6 py-3 text-left">Processed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {processed.map((request) => (
                  <tr key={request.id} className="hover:bg-gray-50 transition">
                    <td className="px-6 py-3 text-gray-700 font-medium">{request.tenantName}</td>
                    <td className="px-6 py-3 text-gray-700">{request.propertyName}</td>
                    <td className="px-6 py-3 text-gray-700">{request.unitNumber}</td>
                    <td className="px-6 py-3 text-gray-700">{request.exitDate}</td>
                    <td className="px-6 py-3">
                      <Badge label={request.status} variant={statusBadge(request.status)} />
                    </td>
                    <td className="px-6 py-3 text-gray-500 text-xs">
                      {request.approvedAt
                        ? new Date(request.approvedAt).toLocaleDateString()
                        : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
