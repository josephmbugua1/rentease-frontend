"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BellRing, Wrench } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { maintenanceApi } from "@/lib/services";
import type { MaintenanceRequest } from "@/types";

type MaintenancePopup = {
  id: number;
  tenantName: string;
  propertyName: string;
  unitNumber: string;
  issue: string;
};

const popupStorageKey = (userId: number) => `agentSeenMaintenance_${userId}`;

const readSeenIds = (userId: number): Set<number> => {
  try {
    const raw = localStorage.getItem(popupStorageKey(userId));
    if (!raw) return new Set<number>();
    const parsed = JSON.parse(raw) as number[];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set<number>();
  }
};

const saveSeenIds = (userId: number, ids: Set<number>) => {
  try {
    localStorage.setItem(popupStorageKey(userId), JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore localStorage issues.
  }
};

const toPopup = (request: MaintenanceRequest): MaintenancePopup => ({
  id: request.id,
  tenantName: request.tenant?.fullName ?? "Tenant",
  propertyName: request.unit?.property?.name ?? "Unknown property",
  unitNumber: request.unit?.unitNumber ?? "-",
  issue: request.issue,
});

export default function AgentPortalLayout({ children }: { children: React.ReactNode }) {
  const { user, isReady } = useAuth();
  const router = useRouter();
  const [popup, setPopup] = useState<MaintenancePopup | null>(null);
  const seenIdsRef = useRef<Set<number>>(new Set<number>());
  const initialLoadDoneRef = useRef(false);

  useEffect(() => {
    if (!isReady) return;
    if (!user) {
      router.replace("/auth/login");
      return;
    }
    if (user.role !== "AGENT" && user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
      router.replace("/auth/login");
    }
  }, [isReady, user, router]);

  const pollMaintenance = useCallback(async () => {
    if (!user) return;
    try {
      const adminId = (user.role === "ADMIN" || user.role === "SUPER_ADMIN") ? user.id : undefined;
      const agentId = user.role === "AGENT" ? user.id : undefined;
      const res = await maintenanceApi.list(adminId, agentId);
      if (!res.success) return;

      const openRequests = res.data.filter((request) => request.status === "OPEN");

    // On first fetch, establish baseline to prevent popups for old issues.
      if (!initialLoadDoneRef.current) {
        if (seenIdsRef.current.size === 0) {
          seenIdsRef.current = readSeenIds(user.id);
        }
        if (seenIdsRef.current.size === 0) {
          seenIdsRef.current = new Set(openRequests.map((request) => request.id));
          saveSeenIds(user.id, seenIdsRef.current);
        }
        initialLoadDoneRef.current = true;
        return;
      }

      const unseen = openRequests.filter((request) => !seenIdsRef.current.has(request.id));
      if (unseen.length === 0) return;

      unseen.forEach((request) => seenIdsRef.current.add(request.id));
      saveSeenIds(user.id, seenIdsRef.current);

      const newest = unseen.sort(
        (a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime()
      )[0];

      setPopup(toPopup(newest));

      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
        try {
          new Notification("New maintenance issue", {
            body: `${newest.tenant?.fullName ?? "Tenant"} - ${newest.unit?.property?.name ?? "Property"} / Unit ${newest.unit?.unitNumber ?? "-"}`,
          });
        } catch {
          // Ignore browser notification failures.
        }
      }
    } catch {
      // Keep polling resilient even if a request fails.
    }
  }, [user]);

  useEffect(() => {
    if (!isReady || !user) return;
    if (user.role !== "AGENT" && user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") return;

    // Initialize seen IDs from local storage for this user.
    seenIdsRef.current = readSeenIds(user.id);
    initialLoadDoneRef.current = false;

    void pollMaintenance();
    const intervalId = window.setInterval(() => {
      void pollMaintenance();
    }, 5000);

    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().catch(() => undefined);
    }

    return () => window.clearInterval(intervalId);
  }, [isReady, pollMaintenance, user]);

  if (!isReady || !user || (user.role !== "AGENT" && user.role !== "ADMIN" && user.role !== "SUPER_ADMIN")) return null;

  return (
    <>
      {children}

      {popup && (
        <div className="fixed top-20 right-6 z-50 w-[360px] max-w-[calc(100vw-2rem)] rounded-xl border border-orange-200 bg-white shadow-xl">
          <div className="p-4">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 rounded-full bg-orange-100 p-2 text-orange-700">
                <BellRing className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-900">New Maintenance Request</p>
                <p className="text-xs text-gray-600 mt-1">
                  {popup.tenantName} · {popup.propertyName} · Unit {popup.unitNumber}
                </p>
                <p className="text-xs text-gray-500 mt-2 truncate" title={popup.issue}>
                  {popup.issue}
                </p>
              </div>
              <Wrench className="w-4 h-4 text-orange-600 mt-1" />
            </div>

            <div className="mt-3 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPopup(null)}
                className="px-3 py-1.5 text-xs rounded-md border border-gray-200 text-gray-600 hover:bg-gray-50"
              >
                Dismiss
              </button>
              <button
                type="button"
                onClick={() => {
                  setPopup(null);
                  router.push("/dashboard/agent/maintenance");
                }}
                className="px-3 py-1.5 text-xs rounded-md bg-blue-600 text-white hover:bg-blue-700"
              >
                View
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
