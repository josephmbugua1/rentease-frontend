"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Sidebar from "@/components/layout/Sidebar";
import type { Role } from "@/types";

const roleToDashboard: Record<Role, string> = {
  TENANT: "/dashboard/tenant",
  AGENT: "/dashboard/agent",
  OWNER: "/dashboard/owner",
  ADMIN: "/dashboard/admin",
  SUPER_ADMIN: "/dashboard/admin",
};

const sectionToRole: Record<string, Role | null> = {
  tenant: "TENANT",
  agent: "AGENT",
  owner: "OWNER",
  admin: "ADMIN",
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, isReady } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isReady) return;

    if (!user) {
      router.replace("/auth/login");
      return;
    }

    const dashboardSection = pathname.split("/")[2];
    const requiredRole = sectionToRole[dashboardSection] ?? null;
    const isSuperAdmin = user.role === "SUPER_ADMIN";

    const adminLikeCanAccessSection =
      (user.role === "ADMIN" || user.role === "SUPER_ADMIN") && requiredRole === "AGENT";

    // Strict role isolation, with explicit ADMIN access to agent operations.
    if (requiredRole && user.role !== requiredRole && !adminLikeCanAccessSection && !isSuperAdmin) {
      router.replace("/auth/login");
      return;
    }

    if (user.role === "ADMIN" || user.role === "SUPER_ADMIN") {
      return;
    }

    const expectedRoot = roleToDashboard[user.role];
    if (!pathname.startsWith(expectedRoot)) {
      router.replace(expectedRoot);
    }
  }, [isReady, user, pathname, router]);

  if (!isReady) return null;
  if (!user) return null;

  return (
    <div className="flex min-h-screen">
      <Sidebar role={user.role} />
      <div className="flex-1 flex flex-col overflow-hidden">{children}</div>
    </div>
  );
}
