"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import axios from "axios";
import Navbar from "@/components/layout/Navbar";
import { useAuth } from "@/context/AuthContext";
import { leaseApi, userApi } from "@/lib/services";
import type { TenantAssignmentSummary } from "@/types";

const extractApiError = (error: unknown, fallback: string) => {
	if (axios.isAxiosError(error)) {
		return (
			(error.response?.data as { message?: string } | undefined)?.message ??
			fallback
		);
	}
	return fallback;
};

export default function AgentTenantsPage() {
	const { user, isReady } = useAuth();
	const router = useRouter();
	const [tenantAssignments, setTenantAssignments] = useState<TenantAssignmentSummary[]>([]);
	const [loading, setLoading] = useState(true);
	const [actionLoading, setActionLoading] = useState<number | null>(null);
	const [error, setError] = useState("");

	useEffect(() => {
		if (isReady && user && user.role !== "AGENT" && user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
			router.replace(user.role === "TENANT" ? "/dashboard/tenant" : "/dashboard/owner");
		}
	}, [isReady, user, router]);

	const fetchTenantAssignments = useCallback(async () => {
		setLoading(true);
		setError("");
		const agentId = user?.role === "AGENT" ? user.id : undefined;
		try {
			const res = await leaseApi.tenantAssignments(undefined, agentId);
			if (res.success) {
				setTenantAssignments(res.data);
			}
		} catch (err) {
			setError(extractApiError(err, "Failed to load tenant assignments."));
		} finally {
			setLoading(false);
		}
	}, [user]);

	useEffect(() => {
		fetchTenantAssignments();
	}, [fetchTenantAssignments]);

	const handleDeleteTenant = async (tenant: TenantAssignmentSummary) => {
		if (!user) return;
		if (!confirm(`Delete tenant account for ${tenant.tenantName}? This will vacate assigned unit.`)) {
			return;
		}

		setActionLoading(tenant.tenantId);
		try {
				await userApi.removeTenant(tenant.tenantId);
			await fetchTenantAssignments();
		} catch (err) {
			alert(extractApiError(err, "Failed to delete tenant account."));
		} finally {
			setActionLoading(null);
		}
	};

	const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());

	const toggleExpanded = (key: string) => {
		setExpandedKeys((prev) => {
			const next = new Set(prev);
			if (next.has(key)) next.delete(key); else next.add(key);
			return next;
		});
	};

	// Group by property → units → tenant
	type UnitEntry = {
		unitNumber: string;
		leaseId: number | null;
		status: string;
		tenantId: number;
		tenantName: string;
		tenantPhone: string | null;
		tenantEmail: string;
	};
	type PropertyGroup = {
		propertyId: number | null;
		propertyName: string | null;
		units: UnitEntry[];
	};

	const propertyGroups: PropertyGroup[] = (() => {
		const map = new Map<string, PropertyGroup>();
		for (const a of tenantAssignments) {
			const propKey = String(a.propertyId ?? "none");
			if (!map.has(propKey)) {
				map.set(propKey, {
					propertyId: a.propertyId ?? null,
					propertyName: a.propertyName ?? null,
					units: [],
				});
			}
			if (a.unitNumber) {
				map.get(propKey)!.units.push({
					unitNumber: a.unitNumber,
					leaseId: a.leaseId ?? null,
					status: a.assignmentStatus,
					tenantId: a.tenantId,
					tenantName: a.tenantName,
					tenantPhone: a.tenantPhone ?? null,
					tenantEmail: a.tenantEmail,
				});
			}
		}
		return Array.from(map.values());
	})();

	return (
		<div className="flex flex-col flex-1 overflow-y-auto">
			<Navbar title="Tenant Assignments" />
			<main className="flex-1 p-6">
				<div className="bg-white rounded-xl shadow-sm border border-gray-100">
					<div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between gap-3">
						<h2 className="font-semibold text-gray-700">Tenant, Property and Unit Assignments</h2>
						<button
							onClick={fetchTenantAssignments}
							className="text-sm px-3 py-1.5 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50"
						>
							Refresh
						</button>
					</div>

					{loading ? (
						<p className="p-6 text-gray-400">Loading...</p>
					) : error ? (
						<p className="p-6 text-red-500">{error}</p>
					) : propertyGroups.length === 0 ? (
						<p className="p-6 text-gray-400">No tenants found.</p>
					) : (
						<div className="divide-y divide-gray-100">
							{propertyGroups.map((pg) => {
								const key = String(pg.propertyId ?? "none");
								const isOpen = expandedKeys.has(key);
								const uniqueTenants = new Set(pg.units.map((u) => u.tenantId)).size;
								return (
									<div key={key}>
										{/* Property header row */}
										<button
											onClick={() => toggleExpanded(key)}
											className="w-full flex items-center gap-3 px-6 py-4 hover:bg-gray-50 transition text-left"
										>
											<svg
												className={`w-4 h-4 text-gray-400 flex-shrink-0 transition-transform ${isOpen ? "rotate-90" : "rotate-0"}`}
												fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
											>
												<path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
											</svg>
											<span className="font-bold text-gray-800 text-base">{pg.propertyName ?? "Unassigned"}</span>
											<span className="ml-2 text-xs text-gray-400 font-normal">
												{uniqueTenants} tenant{uniqueTenants !== 1 ? "s" : ""} · {pg.units.length} unit{pg.units.length !== 1 ? "s" : ""}
											</span>
										</button>

										{/* Expanded — grouped by unit */}
										{isOpen && (
											<div className="border-t border-gray-100">
												{pg.units.map((u) => (
													<div key={u.leaseId ?? u.unitNumber} className="border-b border-gray-100 last:border-0">
														{/* Unit sub-header */}
														<div className="flex items-center gap-2 px-6 py-2 bg-gray-50 border-b border-gray-100">
															<span className={`w-2 h-2 rounded-full ${u.status === "ASSIGNED" ? "bg-green-500" : "bg-yellow-400"}`} />
															<span className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Unit {u.unitNumber}</span>
															<span className={`ml-1 text-xs px-2 py-0.5 rounded-full font-medium ${u.status === "ASSIGNED" ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"}`}>
																{u.status}
															</span>
														</div>
														{/* Tenant row */}
														<div className="flex items-center justify-between gap-4 px-6 py-3 hover:bg-gray-50/60 transition">
															<div className="grid grid-cols-3 gap-6 flex-1 text-sm">
																<div>
																	<p className="text-xs text-gray-400 mb-0.5">Tenant</p>
																	<p className="font-medium text-gray-800">{u.tenantName}</p>
																</div>
																<div>
																	<p className="text-xs text-gray-400 mb-0.5">Phone</p>
																	<p className="text-gray-600">{u.tenantPhone ?? "-"}</p>
																</div>
																<div>
																	<p className="text-xs text-gray-400 mb-0.5">Email</p>
																	<p className="text-gray-600">{u.tenantEmail}</p>
																</div>
															</div>
															<div className="flex items-center gap-2 flex-shrink-0">
																<Link
																	href={`/dashboard/agent/tenants/${u.tenantId}`}
																	className="px-3 py-1 text-xs font-medium rounded-lg bg-blue-100 text-blue-700 hover:bg-blue-200 transition"
																>
																	View Account
																</Link>
																<button
																	onClick={() => handleDeleteTenant({ ...tenantAssignments.find((a) => a.tenantId === u.tenantId)! })}
																	disabled={actionLoading === u.tenantId}
																	className="px-3 py-1 text-xs font-medium rounded-lg bg-red-100 text-red-700 hover:bg-red-200 transition disabled:opacity-60"
																>
																	{actionLoading === u.tenantId ? "Deleting..." : "Delete"}
																</button>
															</div>
														</div>
													</div>
												))}
											</div>
										)}
									</div>
								);
							})}
						</div>
					)}
				</div>
			</main>
		</div>
	);
}
