"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import StatCard from "@/components/ui/StatCard";
import Badge from "@/components/ui/Badge";
import { useAuth } from "@/context/AuthContext";
import { billingApi, maintenanceApi, propertyApi } from "@/lib/services";
import type { MaintenanceRequest, MaintenanceStatus, Payment, Property, Unit } from "@/types";

const KES = (v: number) =>
  `KES ${v.toLocaleString("en-KE", { minimumFractionDigits: 2 })}`;

const maintBadge = (s: MaintenanceStatus) => {
  if (s === "RESOLVED") return "green";
  if (s === "IN_PROGRESS") return "blue";
  return "yellow";
};

const updateBrowserMaintenanceBadge = (title: string, count: number) => {
  document.title = count > 0 ? `(${count}) ${title}` : title;

  const badgeNavigator = navigator as Navigator & {
    setAppBadge?: (count?: number) => Promise<void>;
    clearAppBadge?: () => Promise<void>;
  };

  if (count > 0) {
    badgeNavigator.setAppBadge?.(count).catch(() => undefined);
    return;
  }

  badgeNavigator.clearAppBadge?.().catch(() => undefined);
};

export default function OwnerDashboard() {
  const { user, isReady } = useAuth();
  const router = useRouter();
  const [properties, setProperties] = useState<Property[]>([]);
  const [ownerUnits, setOwnerUnits] = useState<Unit[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [maintenance, setMaintenance] = useState<MaintenanceRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isReady && user && user.role !== "OWNER") {
      router.replace(user.role === "AGENT" ? "/dashboard/agent" : "/dashboard/tenant");
    }
  }, [isReady, user, router]);

  const fetchMaintenance = useCallback(async () => {
    const res = await maintenanceApi.list();
    if (res.success) setMaintenance(res.data);
  }, []);

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const [propertyRes, maintenanceRes, paymentsRes] = await Promise.all([
        propertyApi.list(),
        maintenanceApi.list(),
        billingApi.listPayments(),
      ]);
      if (propertyRes.success) {
        setProperties(propertyRes.data);

        const ownerProps = propertyRes.data.filter((property) => property.owner?.id === user?.id);
        if (ownerProps.length > 0) {
          const unitResponses = await Promise.all(ownerProps.map((property) => propertyApi.listUnits(property.id)));
          setOwnerUnits(unitResponses.flatMap((response) => (response.success ? response.data : [])));
        } else {
          setOwnerUnits([]);
        }
      }
      if (maintenanceRes.success) setMaintenance(maintenanceRes.data);
      if (paymentsRes.success) setPayments(paymentsRes.data);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => { fetchDashboardData(); }, [fetchDashboardData]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      fetchMaintenance();
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, [fetchMaintenance]);

  const ownerProperties = useMemo(
    () => properties.filter((property) => property.owner?.id === user?.id),
    [properties, user?.id],
  );

  const ownerPropertyIds = useMemo(
    () => new Set(ownerProperties.map((property) => property.id)),
    [ownerProperties],
  );

  const ownerMaintenance = useMemo(
    () => maintenance.filter((request) => ownerPropertyIds.has(request.unit?.property?.id ?? -1)),
    [maintenance, ownerPropertyIds],
  );

  const ownerSuccessfulPayments = useMemo(
    () => payments.filter((payment) =>
      payment.status === "SUCCESS" && ownerPropertyIds.has(payment.invoice?.lease?.unit?.property?.id ?? -1)
    ),
    [payments, ownerPropertyIds],
  );

  // Derived stats (based on data available without extra endpoints)
  const totalProperties = ownerProperties.length;
  const openMaintenance = ownerMaintenance.filter((request) => request.status === "OPEN").length;
  const totalUnits = ownerUnits.length;
  const occupiedUnits = ownerUnits.filter((unit) => unit.status === "OCCUPIED").length;
  const occupancyRate = totalUnits === 0 ? 0 : Math.round((occupiedUnits / totalUnits) * 100);
  const now = new Date();
  const monthCollected = ownerSuccessfulPayments
    .filter((payment) => {
      const dateValue = payment.paidAt ?? payment.createdAt;
      if (!dateValue) return false;
      const paidDate = new Date(dateValue);
      return paidDate.getFullYear() === now.getFullYear() && paidDate.getMonth() === now.getMonth();
    })
    .reduce((sum, payment) => sum + Number(payment.amount), 0);
  const totalCollected = ownerSuccessfulPayments.reduce((sum, payment) => sum + Number(payment.amount), 0);

  useEffect(() => {
    updateBrowserMaintenanceBadge("Owner Dashboard", openMaintenance);

    return () => {
      updateBrowserMaintenanceBadge("RentEase", 0);
    };
  }, [openMaintenance]);

  return (
    <div className="flex flex-col flex-1 overflow-y-auto">
      <Navbar title="Owner Dashboard" />
      <main className="flex-1 p-6 space-y-6">

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard title="My Properties" value={totalProperties} color="blue" />
          <StatCard title="Open Maintenance" value={openMaintenance} color="red" />
          <StatCard title="Agents Assigned" value={properties.filter((p) => p.agent).length} color="yellow" />
        </div>

        {/* Read-only properties list */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100">
          <div className="px-6 py-4 border-b border-gray-100 font-semibold text-gray-700">
            My Properties (Read-only view)
          </div>
          {loading ? (
            <p className="p-6 text-gray-400">Loading…</p>
          ) : ownerProperties.length === 0 ? (
            <p className="p-6 text-gray-400">No properties registered yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                <tr>
                  <th className="px-6 py-3 text-left">Property</th>
                  <th className="px-6 py-3 text-left">Location</th>
                  <th className="px-6 py-3 text-left">Agent</th>
                  <th className="px-6 py-3 text-left">Since</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {ownerProperties.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50 transition">
                    <td className="px-6 py-3 font-medium text-gray-800">{p.name}</td>
                    <td className="px-6 py-3 text-gray-600">{p.location}</td>
                    <td className="px-6 py-3">
                      {p.agent ? (
                        <span className="text-gray-700">{p.agent.fullName}</span>
                      ) : (
                        <Badge label="No Agent" variant="yellow" />
                      )}
                    </td>
                    <td className="px-6 py-3 text-gray-500">
                      {p.createdAt ? new Date(p.createdAt).toLocaleDateString() : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100">
          <div className="px-6 py-4 border-b border-gray-100 font-semibold text-gray-700">
            Tenant Maintenance Requests
          </div>
          {loading ? (
            <p className="p-6 text-gray-400">Loading…</p>
          ) : ownerMaintenance.length === 0 ? (
            <p className="p-6 text-gray-400">No maintenance requests yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                <tr>
                  <th className="px-6 py-3 text-left">Tenant</th>
                  <th className="px-6 py-3 text-left">Property</th>
                  <th className="px-6 py-3 text-left">Unit</th>
                  <th className="px-6 py-3 text-left">Issue</th>
                  <th className="px-6 py-3 text-left">Status</th>
                  <th className="px-6 py-3 text-left">Reported</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {ownerMaintenance.map((request) => (
                  <tr key={request.id} className="hover:bg-gray-50 transition">
                    <td className="px-6 py-3 text-gray-700">{request.tenant?.fullName ?? "—"}</td>
                    <td className="px-6 py-3 text-gray-700">{request.unit?.property?.name ?? "—"}</td>
                    <td className="px-6 py-3 text-gray-700">{request.unit?.unitNumber ?? "—"}</td>
                    <td className="px-6 py-3 text-gray-600 max-w-xs truncate">{request.issue}</td>
                    <td className="px-6 py-3">
                      <Badge label={request.status} variant={maintBadge(request.status)} />
                    </td>
                    <td className="px-6 py-3 text-gray-500">
                      {request.createdAt ? new Date(request.createdAt).toLocaleString() : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Income placeholder */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h3 className="font-semibold text-gray-700 mb-4">Financial Summary</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
            <div className="rounded-lg bg-gray-50 border border-gray-100 p-4">
              <p className="text-xs text-gray-400 uppercase mb-1">Occupancy Rate</p>
              <p className="text-xl font-bold text-gray-700">{occupancyRate}%</p>
            </div>
            <div className="rounded-lg bg-gray-50 border border-gray-100 p-4">
              <p className="text-xs text-gray-400 uppercase mb-1">This Month</p>
              <p className="text-xl font-bold text-gray-700">{KES(monthCollected)}</p>
            </div>
            <div className="rounded-lg bg-gray-50 border border-gray-100 p-4">
              <p className="text-xs text-gray-400 uppercase mb-1">Total Collected</p>
              <p className="text-xl font-bold text-gray-700">{KES(totalCollected)}</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
