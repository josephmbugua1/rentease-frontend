"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

export default function TenantPortalLayout({ children }: { children: React.ReactNode }) {
  const { user, isReady } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isReady) return;
    if (!user) {
      router.replace("/auth/login");
      return;
    }
    if (user.role !== "TENANT") {
      router.replace("/auth/login");
    }
  }, [isReady, user, router]);

  if (!isReady || !user || user.role !== "TENANT") return null;

  return <>{children}</>;
}
