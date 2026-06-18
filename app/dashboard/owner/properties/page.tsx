"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import { useAuth } from "@/context/AuthContext";
import { billingApi, propertyApi } from "@/lib/services";
import type { Invoice, Payment, Property, Unit } from "@/types";

const KES = (v: number) =>
	`KES ${v.toLocaleString("en-KE", { minimumFractionDigits: 2 })}`;

export default function OwnerPropertiesPage() {
	const { user, isReady } = useAuth();
	const router = useRouter();

	const [properties, setProperties] = useState<Property[]>([]);
	const [unitsByProperty, setUnitsByProperty] = useState<Record<number, Unit[]>>({});
	const [invoices, setInvoices] = useState<Invoice[]>([]);
	const [payments, setPayments] = useState<Payment[]>([]);
	const [loading, setLoading] = useState(true);
	const [selectedPropertyId, setSelectedPropertyId] = useState<number | null>(null);

	useEffect(() => {
		if (isReady && user && user.role !== "OWNER") {
			router.replace("/auth/login");
		}
	}, [isReady, user, router]);

	const fetchData = useCallback(async () => {
		if (!user) return;
		setLoading(true);
		try {
			const [propRes, invoiceRes, payRes] = await Promise.all([
				propertyApi.list(),
				billingApi.listInvoices(),
				billingApi.listPayments(),
			]);

			const ownerProps = propRes.success
				? propRes.data.filter((p) => p.owner?.id === user.id)
				: [];
			setProperties(ownerProps);

			if (invoiceRes.success) setInvoices(invoiceRes.data);
			if (payRes.success) setPayments(payRes.data);

			// Fetch units for all owner properties in parallel
			if (ownerProps.length > 0) {
				const unitResults = await Promise.all(
					ownerProps.map((p) => propertyApi.listUnits(p.id))
				);
				const map: Record<number, Unit[]> = {};
				ownerProps.forEach((p, i) => {
					map[p.id] = unitResults[i].success ? unitResults[i].data : [];
				});
				setUnitsByProperty(map);

				// Auto-select first property
				setSelectedPropertyId((prev) => prev ?? ownerProps[0]?.id ?? null);
			}
		} finally {
			setLoading(false);
		}
	}, [user]);

	useEffect(() => {
		fetchData();
	}, [fetchData]);

	const selectedProperty = useMemo(
		() => properties.find((p) => p.id === selectedPropertyId) ?? null,
		[properties, selectedPropertyId]
	);

	const units = useMemo(
		() => (selectedPropertyId ? (unitsByProperty[selectedPropertyId] ?? []) : []),
		[unitsByProperty, selectedPropertyId]
	);

	const occupiedUnits = units.filter((u) => u.status === "OCCUPIED");
	const vacantUnits = units.filter((u) => u.status === "VACANT");
	const occupancyRate = units.length > 0 ? Math.round((occupiedUnits.length / units.length) * 100) : 0;

	// Invoices for this property's units
	const propertyInvoices = useMemo(() => {
		if (!selectedPropertyId) return [];
		return invoices.filter(
			(inv) => inv.lease?.unit?.property?.id === selectedPropertyId
		);
	}, [invoices, selectedPropertyId]);

	// Payments for this property
	const propertyPayments = useMemo(() => {
		if (!selectedPropertyId) return [];
		return payments.filter(
			(p) => p.invoice?.lease?.unit?.property?.id === selectedPropertyId
		);
	}, [payments, selectedPropertyId]);

	const totalRevenue = propertyPayments
		.filter((p) => p.status === "SUCCESS")
		.reduce((sum, p) => sum + Number(p.amount), 0);

	const pendingInvoices = propertyInvoices.filter((inv) => inv.status === "PENDING");
	const overdueInvoices = propertyInvoices.filter((inv) => inv.status === "OVERDUE");
	const paidInvoices = propertyInvoices.filter((inv) => inv.status === "PAID");

	const pendingAmount = pendingInvoices.reduce((sum, inv) => sum + (Number(inv.amount) - Number(inv.paidAmount ?? 0)), 0);
	const overdueAmount = overdueInvoices.reduce((sum, inv) => sum + (Number(inv.amount) - Number(inv.paidAmount ?? 0)), 0);

	// Summary across all owner properties (for header cards)
	const allUnits = useMemo(() => Object.values(unitsByProperty).flat(), [unitsByProperty]);
	const totalOccupied = allUnits.filter((u) => u.status === "OCCUPIED").length;
	const totalRevAll = payments
		.filter((p) => p.status === "SUCCESS" && properties.some((pr) => pr.id === p.invoice?.lease?.unit?.property?.id))
		.reduce((sum, p) => sum + Number(p.amount), 0);

	if (!isReady || !user) return null;

	return (
		<div className="flex flex-col flex-1 overflow-y-auto">
			<Navbar title="My Properties" />
			<main className="flex-1 p-6 space-y-6">

				{/* ── Portfolio summary cards ── */}
				<div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
					<div className="rounded-xl border bg-indigo-50 border-indigo-100 p-5 shadow-sm">
						<p className="text-xs uppercase tracking-wide text-indigo-500 mb-1">Properties</p>
						<p className="text-2xl font-bold text-indigo-700">{loading ? "…" : properties.length}</p>
					</div>
					<div className="rounded-xl border bg-emerald-50 border-emerald-100 p-5 shadow-sm">
						<p className="text-xs uppercase tracking-wide text-emerald-500 mb-1">Occupied Units</p>
						<p className="text-2xl font-bold text-emerald-700">{loading ? "…" : `${totalOccupied} / ${allUnits.length}`}</p>
					</div>
					<div className="rounded-xl border bg-amber-50 border-amber-100 p-5 shadow-sm">
						<p className="text-xs uppercase tracking-wide text-amber-500 mb-1">Total Revenue</p>
						<p className="text-2xl font-bold text-amber-700">{loading ? "…" : KES(totalRevAll)}</p>
					</div>
					<div className="rounded-xl border bg-rose-50 border-rose-100 p-5 shadow-sm">
						<p className="text-xs uppercase tracking-wide text-rose-500 mb-1">Overdue Invoices</p>
						<p className="text-2xl font-bold text-rose-700">
							{loading ? "…" : invoices.filter((inv) => inv.status === "OVERDUE" && properties.some((p) => p.id === inv.lease?.unit?.property?.id)).length}
						</p>
					</div>
				</div>

				{loading ? (
					<p className="text-gray-400">Loading properties…</p>
				) : properties.length === 0 ? (
					<p className="text-gray-400">No properties assigned to your account.</p>
				) : (
					<div className="flex gap-6">
						{/* ── Property selector sidebar ── */}
						<aside className="w-60 shrink-0 space-y-2">
							{properties.map((p) => {
								const pUnits = unitsByProperty[p.id] ?? [];
								const occ = pUnits.filter((u) => u.status === "OCCUPIED").length;
								const isSelected = p.id === selectedPropertyId;
								return (
									<button
										key={p.id}
										onClick={() => setSelectedPropertyId(p.id)}
										className={`w-full text-left rounded-xl border p-4 transition shadow-sm ${
											isSelected
												? "bg-indigo-50 border-indigo-300 shadow-indigo-100"
												: "bg-white border-gray-100 hover:border-indigo-200"
										}`}
									>
										<p className={`font-semibold text-sm truncate ${isSelected ? "text-indigo-700" : "text-gray-700"}`}>
											{p.name}
										</p>
										<p className="text-xs text-gray-400 truncate mt-0.5">{p.location}</p>
										<div className="flex items-center gap-1 mt-2">
											<span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
												pUnits.length === 0
													? "bg-gray-100 text-gray-500"
													: occ === pUnits.length
													? "bg-emerald-100 text-emerald-700"
													: occ === 0
													? "bg-red-100 text-red-600"
													: "bg-amber-100 text-amber-700"
											}`}>
												{pUnits.length === 0 ? "No units" : `${occ}/${pUnits.length} occupied`}
											</span>
										</div>
									</button>
								);
							})}
						</aside>

						{/* ── Property detail panel ── */}
						{selectedProperty && (
							<div className="flex-1 space-y-6">

								{/* Property info header */}
								<div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
									<div className="flex flex-wrap items-start justify-between gap-4">
										<div>
											<h2 className="text-xl font-bold text-gray-800">{selectedProperty.name}</h2>
											<p className="text-sm text-gray-500 mt-0.5">{selectedProperty.location}</p>
											{selectedProperty.agent && (
												<p className="text-xs text-gray-400 mt-1">
													Agent: <span className="font-medium text-gray-600">{selectedProperty.agent.fullName}</span>
												</p>
											)}
										</div>
										{selectedProperty.managementFeeRate != null && Number(selectedProperty.managementFeeRate) > 0 && (
											<span className="text-xs bg-indigo-100 text-indigo-700 font-semibold px-3 py-1 rounded-full">
												{Number(selectedProperty.managementFeeRate)}% management fee
											</span>
										)}
									</div>

									{/* Occupancy + payment stat row */}
									<div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-5">
										<div className="rounded-lg bg-gray-50 p-4">
											<p className="text-xs text-gray-500 mb-1">Total Units</p>
											<p className="text-xl font-bold text-gray-700">{units.length}</p>
										</div>
										<div className="rounded-lg bg-emerald-50 p-4">
											<p className="text-xs text-emerald-600 mb-1">Occupied</p>
											<p className="text-xl font-bold text-emerald-700">{occupiedUnits.length}</p>
										</div>
										<div className="rounded-lg bg-red-50 p-4">
											<p className="text-xs text-red-500 mb-1">Vacant</p>
											<p className="text-xl font-bold text-red-600">{vacantUnits.length}</p>
										</div>
										<div className="rounded-lg bg-indigo-50 p-4">
											<p className="text-xs text-indigo-500 mb-1">Occupancy Rate</p>
											<p className="text-xl font-bold text-indigo-700">{occupancyRate}%</p>
										</div>
									</div>

									{/* Occupancy bar */}
									{units.length > 0 && (
										<div className="mt-4">
											<div className="h-2 rounded-full bg-gray-100 overflow-hidden">
												<div
													className="h-full bg-emerald-400 rounded-full transition-all duration-500"
													style={{ width: `${occupancyRate}%` }}
												/>
											</div>
											<p className="text-xs text-gray-400 mt-1">{occupancyRate}% occupancy</p>
										</div>
									)}
								</div>

								{/* Payment status cards */}
								<div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
									<div className="rounded-xl border bg-emerald-50 border-emerald-100 p-5 shadow-sm">
										<p className="text-xs uppercase tracking-wide text-emerald-600 mb-1">Revenue Collected</p>
										<p className="text-xl font-bold text-emerald-700">{KES(totalRevenue)}</p>
										<p className="text-xs text-emerald-500 mt-1">{paidInvoices.length} paid invoice{paidInvoices.length !== 1 ? "s" : ""}</p>
									</div>
									<div className="rounded-xl border bg-amber-50 border-amber-100 p-5 shadow-sm">
										<p className="text-xs uppercase tracking-wide text-amber-600 mb-1">Pending</p>
										<p className="text-xl font-bold text-amber-700">{KES(pendingAmount)}</p>
										<p className="text-xs text-amber-500 mt-1">{pendingInvoices.length} invoice{pendingInvoices.length !== 1 ? "s" : ""}</p>
									</div>
									<div className="rounded-xl border bg-rose-50 border-rose-100 p-5 shadow-sm">
										<p className="text-xs uppercase tracking-wide text-rose-600 mb-1">Overdue</p>
										<p className="text-xl font-bold text-rose-700">{KES(overdueAmount)}</p>
										<p className="text-xs text-rose-500 mt-1">{overdueInvoices.length} invoice{overdueInvoices.length !== 1 ? "s" : ""}</p>
									</div>
								</div>

								{/* Units table */}
								<div className="bg-white rounded-xl border border-gray-100 shadow-sm">
									<div className="px-6 py-4 border-b border-gray-50">
										<h3 className="text-sm font-semibold text-gray-700">Units</h3>
									</div>
									{units.length === 0 ? (
										<p className="p-6 text-gray-400 text-sm">No units added to this property yet.</p>
									) : (
										<div className="overflow-x-auto">
											<table className="w-full text-sm">
												<thead className="bg-gray-50 text-gray-500 uppercase text-xs">
													<tr>
														<th className="px-6 py-3 text-left">Unit</th>
														<th className="px-6 py-3 text-left">Rent</th>
														<th className="px-6 py-3 text-left">Status</th>
														<th className="px-6 py-3 text-left">Tenant</th>
														<th className="px-6 py-3 text-left">Invoice Status</th>
													</tr>
												</thead>
												<tbody className="divide-y divide-gray-50">
													{units.map((unit) => {
														// Find the active invoice for this unit (most recent)
														const unitInvoices = propertyInvoices
															.filter((inv) => inv.lease?.unit?.id === unit.id)
															.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
														const latestInvoice = unitInvoices[0] ?? null;

														// Find active lease tenant
														const tenant = latestInvoice?.lease?.tenant ?? null;

														return (
															<tr key={unit.id} className="hover:bg-gray-50 transition">
																<td className="px-6 py-3 font-medium text-gray-700">{unit.unitNumber}</td>
																<td className="px-6 py-3 text-gray-600">{KES(Number(unit.rentAmount))}</td>
																<td className="px-6 py-3">
																	<span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
																		unit.status === "OCCUPIED"
																			? "bg-emerald-100 text-emerald-700"
																			: "bg-red-100 text-red-600"
																	}`}>
																		{unit.status.charAt(0) + unit.status.slice(1).toLowerCase()}
																	</span>
																</td>
																<td className="px-6 py-3 text-gray-600 text-xs">
																	{tenant ? (
																		<div>
																			<p className="font-medium text-gray-700">{tenant.fullName}</p>
																			<p className="text-gray-400">{tenant.email}</p>
																		</div>
																	) : (
																		<span className="text-gray-400">—</span>
																	)}
																</td>
																<td className="px-6 py-3">
																	{latestInvoice ? (
																		<div>
																			<span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
																				latestInvoice.status === "PAID"
																					? "bg-emerald-100 text-emerald-700"
																					: latestInvoice.status === "OVERDUE"
																					? "bg-rose-100 text-rose-700"
																					: "bg-amber-100 text-amber-700"
																			}`}>
																				{latestInvoice.status.charAt(0) + latestInvoice.status.slice(1).toLowerCase()}
																			</span>
																			<p className="text-xs text-gray-400 mt-0.5">
																				{KES(Number(latestInvoice.amount))} · due {new Date(latestInvoice.dueDate).toLocaleDateString()}
																			</p>
																		</div>
																	) : (
																		<span className="text-xs text-gray-400">No invoice</span>
																	)}
																</td>
															</tr>
														);
													})}
												</tbody>
											</table>
										</div>
									)}
								</div>

								{/* Recent payments */}
								{propertyPayments.filter((p) => p.status === "SUCCESS").length > 0 && (
									<div className="bg-white rounded-xl border border-gray-100 shadow-sm">
										<div className="px-6 py-4 border-b border-gray-50">
											<h3 className="text-sm font-semibold text-gray-700">Recent Payments</h3>
										</div>
										<div className="overflow-x-auto">
											<table className="w-full text-sm">
												<thead className="bg-gray-50 text-gray-500 uppercase text-xs">
													<tr>
														<th className="px-6 py-3 text-left">Date</th>
														<th className="px-6 py-3 text-left">Tenant</th>
														<th className="px-6 py-3 text-left">Unit</th>
														<th className="px-6 py-3 text-left">Method</th>
														<th className="px-6 py-3 text-left">Amount</th>
													</tr>
												</thead>
												<tbody className="divide-y divide-gray-50">
													{propertyPayments
														.filter((p) => p.status === "SUCCESS")
														.sort((a, b) => new Date(b.paidAt ?? b.createdAt).getTime() - new Date(a.paidAt ?? a.createdAt).getTime())
														.slice(0, 10)
														.map((p) => (
															<tr key={p.id} className="hover:bg-gray-50 transition">
																<td className="px-6 py-3 text-gray-500 text-xs whitespace-nowrap">
																	{new Date(p.paidAt ?? p.createdAt).toLocaleDateString()}
																</td>
																<td className="px-6 py-3 text-gray-700">{p.tenant?.fullName ?? "—"}</td>
																<td className="px-6 py-3 text-gray-500 text-xs">
																	{p.invoice?.lease?.unit?.unitNumber ?? "—"}
																</td>
																<td className="px-6 py-3 text-xs text-gray-500">{p.method}</td>
																<td className="px-6 py-3 font-semibold text-emerald-700">{KES(Number(p.amount))}</td>
															</tr>
														))}
												</tbody>
											</table>
										</div>
									</div>
								)}
							</div>
						)}
					</div>
				)}
			</main>
		</div>
	);
}
