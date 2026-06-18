"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import {
  Building2,
  LayoutDashboard,
  FileText,
  FileUp,
  CreditCard,
  Wrench,
  Users,
  BarChart2,
  Home,
  ClipboardList,
  FolderOpen,
} from "lucide-react";
import type { Role } from "@/types";

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
}

const ADMIN_NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard/admin", icon: LayoutDashboard },
  { label: "Manage Users", href: "/dashboard/admin/users", icon: Users },
  { label: "Tenant Documents", href: "/dashboard/admin/documents", icon: FolderOpen },
  { label: "Properties", href: "/dashboard/admin/properties", icon: Building2 },
  { label: "Tenancy/Occupancy", href: "/dashboard/admin/tenancy", icon: Home },
  { label: "Billing", href: "/dashboard/admin/billing", icon: CreditCard },
  { label: "Expenses", href: "/dashboard/admin/expenses", icon: FileText },
  { label: "Maintenance", href: "/dashboard/admin/maintenance", icon: Wrench },
  { label: "Reports", href: "/dashboard/admin/reports", icon: BarChart2 },
  { label: "Operations View", href: "/dashboard/agent", icon: Building2 },
];

const NAV_ITEMS: Record<Role, NavItem[]> = {
  TENANT: [
    { label: "Dashboard", href: "/dashboard/tenant", icon: LayoutDashboard },
    { label: "Invoices", href: "/dashboard/tenant/invoices", icon: FileText },
    { label: "Payments", href: "/dashboard/tenant/payments", icon: CreditCard },
    { label: "Maintenance", href: "/dashboard/tenant/maintenance", icon: Wrench },
    { label: "Upload Documents", href: "/dashboard/tenant/documents", icon: FileUp },
  ],
  AGENT: [
    { label: "Dashboard", href: "/dashboard/agent", icon: LayoutDashboard },
    { label: "Properties", href: "/dashboard/agent/properties", icon: Building2 },
    { label: "Units", href: "/dashboard/agent/units", icon: Home },
    { label: "Tenants", href: "/dashboard/agent/tenants", icon: Users },
    { label: "Billing", href: "/dashboard/agent/billing", icon: CreditCard },
    { label: "Payments", href: "/dashboard/agent/payments", icon: FileText },
    { label: "Maintenance", href: "/dashboard/agent/maintenance", icon: Wrench },
    { label: "View Exit Requests", href: "/dashboard/agent/exits", icon: ClipboardList },
  ],
  OWNER: [
    { label: "Dashboard", href: "/dashboard/owner", icon: LayoutDashboard },
    { label: "Properties", href: "/dashboard/owner/properties", icon: Building2 },
    { label: "Billing", href: "/dashboard/owner/billing", icon: FileText },
    { label: "Expenses", href: "/dashboard/owner/expenses", icon: CreditCard },
    { label: "Maintenance", href: "/dashboard/owner/maintenance", icon: Wrench },
    { label: "Reports", href: "/dashboard/owner/reports", icon: BarChart2 },
  ],
  ADMIN: ADMIN_NAV_ITEMS,
  SUPER_ADMIN: ADMIN_NAV_ITEMS.filter((item) =>
    !["Operations View", "Tenancy/Occupancy", "Billing", "Expenses", "Maintenance", "Reports"].includes(item.label)
  ),
};

export default function Sidebar({ role }: { role: Role }) {
  const pathname = usePathname();
  const items = NAV_ITEMS[role] ?? [];

  return (
    <aside className="flex flex-col w-64 min-h-screen bg-slate-900 text-slate-100">
      <div className="px-6 py-5 border-b border-slate-700">
        <div className="inline-flex items-center justify-center bg-white rounded-xl px-3 py-2 shadow-sm">
          <Image
            src="/joetech-logo.svg"
            alt="Joetech-Hub Solutions Ltd"
            width={220}
            height={57}
            priority
            className="h-auto w-[190px]"
          />
        </div>
        <p className="text-xs text-slate-400 mt-0.5 capitalize">{role.toLowerCase()} portal</p>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {items.map(({ label, href, icon: Icon }) => (
          <Link
            key={`${role}-${href}-${label}`}
            href={href}
            className={clsx(
              "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition",
              pathname === href
                ? "bg-blue-600 text-white"
                : "text-slate-400 hover:bg-slate-800 hover:text-white"
            )}
          >
            <Icon className="w-4 h-4 shrink-0" />
            {label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}
