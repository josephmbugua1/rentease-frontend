"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard,
  FileText,
  CreditCard,
  Wrench,
  FileUp,
  ArrowLeft,
  User,
} from "lucide-react";
import clsx from "clsx";
import { useAuth } from "@/context/AuthContext";
import { leaseApi } from "@/lib/services";

const NAV_ITEMS = [
  { label: "Dashboard", href: "", icon: LayoutDashboard },
  { label: "Invoices", href: "/invoices", icon: FileText },
  { label: "Payments", href: "/payments", icon: CreditCard },
  { label: "Maintenance", href: "/maintenance", icon: Wrench },
  { label: "Documents", href: "/documents", icon: FileUp },
];

export default function TenantViewLayout({ children }: { children: React.ReactNode }) {
  const { user, isReady } = useAuth();
  const router = useRouter();
  const params = useParams();
  const pathname = usePathname();
  const tenantId = Number(params.tenantId);
  const [tenantName, setTenantName] = useState("");

  useEffect(() => {
    if (isReady && user && user.role !== "AGENT" && user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
      router.replace("/auth/login");
    }
  }, [isReady, user, router]);

  const fetchTenantName = useCallback(async () => {
    if (!tenantId) return;
    try {
      const res = await leaseApi.tenantAssignments(undefined, undefined);
      if (res.success) {
        const match = res.data.find((a) => a.tenantId === tenantId);
        if (match) setTenantName(match.tenantName);
      }
    } catch {
      // ignore
    }
  }, [tenantId]);

  useEffect(() => { fetchTenantName(); }, [fetchTenantName]);

  const base = `/dashboard/agent/tenants/${tenantId}`;

  return (
    /* Full-screen overlay covering the parent layout */
    <div className="fixed inset-0 z-40 flex bg-gray-100">
      {/* Tenant-view sidebar */}
      <aside className="flex flex-col w-64 min-h-screen bg-slate-900 text-slate-100 shrink-0">
        {/* Header banner */}
        <div className="px-4 py-4 border-b border-slate-700">
          <div className="flex items-center gap-2 mb-2">
            <div className="rounded-full bg-blue-600 p-1.5">
              <User className="w-3.5 h-3.5 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-slate-400 leading-none">Viewing account</p>
              <p className="text-sm font-semibold text-white truncate">{tenantName || "Tenant"}</p>
            </div>
          </div>
          <div className="rounded-md bg-amber-500/20 border border-amber-500/30 px-2.5 py-1 mt-1">
            <p className="text-xs text-amber-300 font-medium">Agent read-only view</p>
          </div>
        </div>

        {/* Nav items */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(({ label, href, icon: Icon }) => {
            const fullHref = `${base}${href}`;
            const isActive = href === ""
              ? pathname === base || pathname === `${base}/`
              : pathname.startsWith(fullHref);
            return (
              <Link
                key={label}
                href={fullHref}
                className={clsx(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition",
                  isActive
                    ? "bg-blue-600 text-white"
                    : "text-slate-400 hover:bg-slate-800 hover:text-white",
                )}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </Link>
            );
          })}
        </nav>

        {/* Back to tenants list */}
        <div className="px-3 py-4 border-t border-slate-700">
          <Link
            href="/dashboard/agent/tenants"
            className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-400 hover:bg-slate-800 hover:text-white transition"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            Back to Tenants
          </Link>
        </div>
      </aside>

      {/* Content area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {children}
      </div>
    </div>
  );
}
