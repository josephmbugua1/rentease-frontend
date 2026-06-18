"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

export default function AdminPortalLayout({ children }: { children: React.ReactNode }) {
  const { user, isReady } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isReady) return;
    if (!user) {
      router.replace("/auth/login");
      return;
    }
    if (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
      router.replace("/auth/login");
    }
  }, [isReady, user, router]);

  if (!isReady || !user || (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN")) return null;

  return <>{children}</>;
}
