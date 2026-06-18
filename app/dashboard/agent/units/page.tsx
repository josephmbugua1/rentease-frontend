"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import Navbar from "@/components/layout/Navbar";
import Badge from "@/components/ui/Badge";
import { useAuth } from "@/context/AuthContext";
import { leaseApi, propertyApi, unitApi, userApi } from "@/lib/services";
import type { Property, PropertyUnitSummary, TenantAssignmentSummary, Unit, User } from "@/types";

const KES = (v: number) =>
	`KES ${v.toLocaleString("en-KE", { minimumFractionDigits: 2 })}`;

const extractApiError = (error: unknown, fallback: string) => {
	if (axios.isAxiosError(error)) {
		return (
			(error.response?.data as { message?: string } | undefined)?.message ??
			fallback
		);
	}
	return fallback;
};

function Modal({
	title,
	onClose,
	children,
}: {
	title: string;
	onClose: () => void;
	children: React.ReactNode;
}) {
	return (
		<div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
			<div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-xl">
				<div className="flex items-center justify-between mb-4">
					<h3 className="text-lg font-bold">{title}</h3>
					<button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">
						x
					</button>
				</div>
				{children}
			</div>
		</div>
	);
}

export default function AgentUnitsPage() {
	const { user } = useAuth();
	const [properties, setProperties] = useState<Property[]>([]);
	const [propertySummaries, setPropertySummaries] = useState<PropertyUnitSummary[]>([]);
	const [tenantAssignments, setTenantAssignments] = useState<TenantAssignmentSummary[]>([]);
	const [availableUnits, setAvailableUnits] = useState<Unit[]>([]);
	const [tenants, setTenants] = useState<User[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");

	const [expandedPropId, setExpandedPropId] = useState<number | null>(null);
	const [units, setUnits] = useState<Unit[]>([]);
	const [unitsLoading, setUnitsLoading] = useState(false);

	const [showLeaseModal, setShowLeaseModal] = useState(false);
	const [leaseForm, setLeaseForm] = useState({ tenantId: "", unitId: "", startDate: "", endDate: "" });
	const [formError, setFormError] = useState("");
	const [formLoading, setFormLoading] = useState(false);
	const [vacateLoadingUnitId, setVacateLoadingUnitId] = useState<number | null>(null);
	const [vacateConfirmUnitId, setVacateConfirmUnitId] = useState<number | null>(null);

	const fetchAll = useCallback(async () => {
		if (!user) {
			setLoading(false);
			return;
		}

		setLoading(true);
		setError("");
		const isAdminOpsView = user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";
		const adminId = (user?.role === "ADMIN" || user?.role === "SUPER_ADMIN") ? user.id : undefined;
		const agentId = user?.role === "AGENT" ? user.id : undefined;
		try {
			const propertyListPromise = isAdminOpsView
				? propertyApi.list(adminId)
				: propertyApi.listByAgent(agentId as number);
			const propertySummaryPromise = isAdminOpsView
				? propertyApi.summary(adminId)
				: propertyApi.summaryByAgent(agentId as number);

			const [propRes, summaryRes, assignmentsRes, availableUnitsRes, tenantsRes] = await Promise.all([
				propertyListPromise,
				propertySummaryPromise,
				leaseApi.tenantAssignments(adminId, isAdminOpsView ? undefined : agentId),
				unitApi.available(),
				userApi.listByRole("TENANT", 0, 500),
			]);

			if (propRes.success) setProperties(propRes.data);
			if (summaryRes.success) setPropertySummaries(summaryRes.data);
			if (assignmentsRes.success) setTenantAssignments(assignmentsRes.data);
			if (availableUnitsRes.success) {
				const visiblePropertyIds = new Set((propRes.success ? propRes.data : []).map((p) => p.id));
				setAvailableUnits(
					availableUnitsRes.data.filter((u) => u.property?.id != null && visiblePropertyIds.has(u.property.id)),
				);
			}
			if (tenantsRes.success) setTenants(tenantsRes.data.content);
		} catch (err) {
			setError(extractApiError(err, "Failed to load units view."));
		} finally {
			setLoading(false);
		}
	}, [user]);

	const refreshLiveData = useCallback(async () => {
		if (!user) return;

		const isAdminOpsView = user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";
		const adminId = (user?.role === "ADMIN" || user?.role === "SUPER_ADMIN") ? user.id : undefined;
		const agentId = user?.role === "AGENT" ? user.id : undefined;
		try {
			const propertyListPromise = isAdminOpsView
				? propertyApi.list(adminId)
				: propertyApi.listByAgent(agentId as number);
			const propertySummaryPromise = isAdminOpsView
				? propertyApi.summary(adminId)
				: propertyApi.summaryByAgent(agentId as number);

			const [propRes, summaryRes, assignmentsRes, availableUnitsRes] = await Promise.all([
				propertyListPromise,
				propertySummaryPromise,
				leaseApi.tenantAssignments(adminId, isAdminOpsView ? undefined : agentId),
				unitApi.available(),
			]);

			if (propRes.success) setProperties(propRes.data);
			if (summaryRes.success) setPropertySummaries(summaryRes.data);
			if (assignmentsRes.success) setTenantAssignments(assignmentsRes.data);
			if (availableUnitsRes.success) {
				const visiblePropertyIds = new Set((propRes.success ? propRes.data : []).map((p) => p.id));
				setAvailableUnits(
					availableUnitsRes.data.filter((u) => u.property?.id != null && visiblePropertyIds.has(u.property.id)),
				);
			}

			if (expandedPropId !== null) {
				const unitsRes = await propertyApi.listUnits(expandedPropId);
				if (unitsRes.success) setUnits(unitsRes.data);
			}
		} catch {
			// Silent refresh to keep UI live without interrupting the user.
		}
	}, [expandedPropId, user]);

	useEffect(() => {
		fetchAll();
	}, [fetchAll]);

	useEffect(() => {
		const intervalId = window.setInterval(() => {
			refreshLiveData();
		}, 5000);

		return () => window.clearInterval(intervalId);
	}, [refreshLiveData]);

	const summaryByPropertyId = new Map(propertySummaries.map((summary) => [summary.propertyId, summary]));
	const assignedTenantByUnitId = new Map(
		tenantAssignments
			.filter((assignment) => assignment.assignmentStatus === "ASSIGNED" && assignment.unitId !== null)
			.map((assignment) => [assignment.unitId as number, assignment.tenantName]),
	);
	const assignedLeaseIdByUnitId = new Map(
		tenantAssignments
			.filter(
				(assignment) =>
					assignment.assignmentStatus === "ASSIGNED" &&
					assignment.unitId !== null &&
					assignment.leaseId !== null,
			)
			.map((assignment) => [assignment.unitId as number, assignment.leaseId as number]),
	);
	const selectableAvailableUnits = availableUnits.filter((unit) => unit.status === "VACANT");

	const handlePropertyRowClick = async (propertyId: number) => {
		if (expandedPropId === propertyId) {
			setExpandedPropId(null);
			setUnits([]);
			return;
		}

		setExpandedPropId(propertyId);
		setUnitsLoading(true);
		try {
			const res = await propertyApi.listUnits(propertyId);
			if (res.success) {
				setUnits(res.data);
			}
		} finally {
			setUnitsLoading(false);
		}
	};

	const openAssignTenantModal = (unitId: number) => {
		setFormError("");
		setLeaseForm((prev) => ({ ...prev, unitId: String(unitId) }));
		setShowLeaseModal(true);
	};

	const handleCreateLease = async (e: React.FormEvent) => {
		e.preventDefault();
		setFormError("");
		setFormLoading(true);
		try {
			await leaseApi.create({
				tenantId: Number(leaseForm.tenantId),
				unitId: Number(leaseForm.unitId),
				startDate: leaseForm.startDate,
				endDate: leaseForm.endDate,
			});

			const currentExpanded = expandedPropId;
			setShowLeaseModal(false);
			setLeaseForm({ tenantId: "", unitId: "", startDate: "", endDate: "" });
			await fetchAll();

			if (currentExpanded !== null) {
				setUnitsLoading(true);
				try {
					const unitsRes = await propertyApi.listUnits(currentExpanded);
					if (unitsRes.success) {
						setUnits(unitsRes.data);
					}
				} finally {
					setUnitsLoading(false);
				}
			}
		} catch (err) {
			setFormError(extractApiError(err, "Failed to assign tenant."));
		} finally {
			setFormLoading(false);
		}
	};

	const handleResetUnitToVacant = async (unitId: number) => {
		const leaseId = assignedLeaseIdByUnitId.get(unitId);
		if (!leaseId) {
			setError("Could not find an active lease for this unit.");
			setVacateConfirmUnitId(null);
			return;
		}

		setError("");
		setVacateLoadingUnitId(unitId);
		try {
			await leaseApi.vacate(leaseId);
			setVacateConfirmUnitId(null);
			await refreshLiveData();
		} catch (err) {
			setError(extractApiError(err, "Failed to reset unit to vacant."));
		} finally {
			setVacateLoadingUnitId(null);
		}
	};

	return (
		<div className="flex flex-col flex-1 overflow-y-auto">
			<Navbar title="Units" />
			<main className="flex-1 p-6 space-y-6">
				<div className="bg-white rounded-xl shadow-sm border border-gray-100">
					<div className="px-6 py-4 border-b border-gray-100 font-semibold text-gray-700">Properties</div>

					{loading ? (
						<p className="p-6 text-gray-400">Loading...</p>
					) : error ? (
						<p className="p-6 text-red-500">{error}</p>
					) : properties.length === 0 ? (
						<p className="p-6 text-gray-400">No properties yet.</p>
					) : (
						<table className="w-full text-sm">
							<thead className="bg-gray-50 text-gray-500 uppercase text-xs">
								<tr>
									<th className="px-6 py-3 text-left">Name</th>
									<th className="px-6 py-3 text-left">Location</th>
									<th className="px-6 py-3 text-left">Owner</th>
									<th className="px-6 py-3 text-left">Agent</th>
									<th className="px-6 py-3 text-left">Units</th>
									<th className="px-6 py-3 text-left">Vacant</th>
									<th className="px-6 py-3 text-left">Assigned</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-gray-50">
								{properties.map((p) => {
									const summary = summaryByPropertyId.get(p.id);
									return (
										<Fragment key={p.id}>
											<tr className="hover:bg-gray-50 cursor-pointer transition" onClick={() => handlePropertyRowClick(p.id)}>
												<td className="px-6 py-3 font-medium text-blue-600">{p.name}</td>
												<td className="px-6 py-3 text-gray-600">{p.location}</td>
												<td className="px-6 py-3">{p.owner?.fullName ?? "-"}</td>
												<td className="px-6 py-3">{p.agent?.fullName ?? "-"}</td>
												<td className="px-6 py-3">{summary?.totalUnits ?? 0}</td>
												<td className="px-6 py-3">{summary?.vacantUnits ?? 0}</td>
												<td className="px-6 py-3">{summary?.assignedUnits ?? 0}</td>
											</tr>

											{expandedPropId === p.id && (
												<tr className="bg-slate-50">
													<td colSpan={7} className="px-6 py-4">
														<div className="text-xs uppercase tracking-wide text-slate-500 mb-2">Units for {p.name}</div>
														{unitsLoading ? (
															<p className="text-sm text-slate-500">Loading units...</p>
														) : units.length === 0 ? (
															<p className="text-sm text-slate-500">No units found for this property.</p>
														) : (
															<div className="overflow-x-auto">
																<table className="w-full text-sm">
																	<thead className="text-slate-500 uppercase text-xs">
																		<tr>
																			<th className="text-left py-2">Unit</th>
																			<th className="text-left py-2">Rent</th>
																			<th className="text-left py-2">Status</th>
																			<th className="text-left py-2">Tenant</th>
																			<th className="text-left py-2">Action</th>
																		</tr>
																	</thead>
																	<tbody className="divide-y divide-slate-200">
																		{units.map((u) => (
																			<tr key={u.id}>
																				<td className="py-2 text-slate-700">{u.unitNumber}</td>
																				<td className="py-2 text-slate-700">{KES(Number(u.rentAmount))}</td>
																				<td className="py-2">
																					<Badge label={u.status} variant={u.status === "VACANT" ? "green" : "yellow"} />
																				</td>
																				<td className="py-2 text-slate-700">{assignedTenantByUnitId.get(u.id) ?? "-"}</td>
																				<td className="py-2">
																					{u.status === "VACANT" ? (
																						<button
																							onClick={() => openAssignTenantModal(u.id)}
																							className="text-xs text-blue-600 hover:underline font-medium"
																						>
																							Assign Tenant
																						</button>
																					) : (
																						<div className="flex flex-wrap items-center gap-2">
																							{vacateConfirmUnitId === u.id ? (
																								<>
																									<button
																										onClick={() => handleResetUnitToVacant(u.id)}
																										disabled={vacateLoadingUnitId === u.id}
																										className="text-xs bg-red-600 hover:bg-red-700 text-white font-semibold rounded px-2 py-1 transition disabled:opacity-60"
																									>
																										{vacateLoadingUnitId === u.id ? "Resetting..." : "Confirm"}
																									</button>
																									<button
																										onClick={() => setVacateConfirmUnitId(null)}
																										disabled={vacateLoadingUnitId === u.id}
																										className="text-xs text-slate-600 hover:underline"
																									>
																										Cancel
																									</button>
																								</>
																							) : (
																								<button
																									onClick={() => setVacateConfirmUnitId(u.id)}
																									className="text-xs text-red-600 hover:underline font-medium"
																								>
																									Reset to Vacant
																								</button>
																							)}
																						</div>
																					)}
																				</td>
																			</tr>
																		))}
																	</tbody>
																</table>
															</div>
														)}
													</td>
												</tr>
											)}
										</Fragment>
									);
								})}
							</tbody>
						</table>
					)}
				</div>
			</main>

			{showLeaseModal && (
				<Modal title="Assign Tenant to Unit" onClose={() => setShowLeaseModal(false)}>
					<form onSubmit={handleCreateLease} className="space-y-3">
						<div>
							<label className="block text-sm font-medium text-gray-700 mb-1">Tenant</label>
							<select
								required
								value={leaseForm.tenantId}
								onChange={(e) => setLeaseForm({ ...leaseForm, tenantId: e.target.value })}
								className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
							>
								<option value="">Select tenant</option>
								{tenants.map((tenant) => (
									<option key={tenant.id} value={tenant.id}>
										{tenant.fullName} (ID {tenant.id})
									</option>
								))}
							</select>
						</div>
						<div>
							<label className="block text-sm font-medium text-gray-700 mb-1">Available Unit</label>
							<select
								required
								value={leaseForm.unitId}
								onChange={(e) => setLeaseForm({ ...leaseForm, unitId: e.target.value })}
								className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
							>
								<option value="">Select available unit</option>
								{selectableAvailableUnits.map((unit) => (
									<option key={unit.id} value={unit.id}>
										{unit.unitNumber} - {unit.property?.name ?? "Property"} (ID {unit.id})
									</option>
								))}
							</select>
						</div>
						<div>
							<label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
							<input
								required
								type="date"
								value={leaseForm.startDate}
								onChange={(e) => setLeaseForm({ ...leaseForm, startDate: e.target.value })}
								className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
							/>
						</div>
						<div>
							<label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
							<input
								required
								type="date"
								value={leaseForm.endDate}
								onChange={(e) => setLeaseForm({ ...leaseForm, endDate: e.target.value })}
								className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
							/>
						</div>
						{formError && <p className="text-red-500 text-sm">{formError}</p>}
						<button
							type="submit"
							disabled={formLoading}
							className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg py-2 transition disabled:opacity-60"
						>
							{formLoading ? "Assigning..." : "Assign Tenant"}
						</button>
					</form>
				</Modal>
			)}
		</div>
	);
}
