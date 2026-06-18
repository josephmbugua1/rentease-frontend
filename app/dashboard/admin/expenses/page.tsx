"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import { useAuth } from "@/context/AuthContext";
import { billingApi, expenseApi, propertyApi } from "@/lib/services";
import type { Expense, ExpenseCategory, Payment, Property } from "@/types";

const KES = (v: number) =>
	`KES ${v.toLocaleString("en-KE", { minimumFractionDigits: 2 })}`;

const CATEGORIES: ExpenseCategory[] = [
	"MAINTENANCE", "UTILITIES", "INSURANCE", "CLEANING",
	"SECURITY", "REPAIRS", "LANDSCAPING", "ADMINISTRATION", "MANAGEMENT_FEE", "OTHER",
];

const CATEGORY_COLORS: Record<ExpenseCategory, string> = {
	MAINTENANCE: "bg-orange-100 text-orange-700",
	UTILITIES: "bg-blue-100 text-blue-700",
	INSURANCE: "bg-purple-100 text-purple-700",
	CLEANING: "bg-cyan-100 text-cyan-700",
	SECURITY: "bg-red-100 text-red-700",
	REPAIRS: "bg-yellow-100 text-yellow-700",
	LANDSCAPING: "bg-green-100 text-green-700",
	ADMINISTRATION: "bg-gray-100 text-gray-700",
	MANAGEMENT_FEE: "bg-indigo-100 text-indigo-700",
	OTHER: "bg-slate-100 text-slate-700",
};

const EMPTY_FORM = {
	title: "",
	description: "",
	amount: "",
	category: "" as ExpenseCategory | "",
	expenseDate: new Date().toISOString().substring(0, 10),
};

export default function AdminExpensesPage() {
	const { user, isReady } = useAuth();
	const router = useRouter();

	const [expenses, setExpenses] = useState<Expense[]>([]);
	const [payments, setPayments] = useState<Payment[]>([]);
	const [properties, setProperties] = useState<Property[]>([]);
	const [loading, setLoading] = useState(true);
	const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
	const [rateInput, setRateInput] = useState("");
	const [savingRate, setSavingRate] = useState(false);
	const [showForm, setShowForm] = useState(false);
	const [form, setForm] = useState(EMPTY_FORM);
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState("");
	const [filterCategory, setFilterCategory] = useState<ExpenseCategory | "">("");
	const [filterFrom, setFilterFrom] = useState("");
	const [filterTo, setFilterTo] = useState("");

	useEffect(() => {
		if (isReady && user && user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
			router.replace("/auth/login");
		}
	}, [isReady, user, router]);

	const fetchData = useCallback(async () => {
		setLoading(true);
		const adminId = (user?.role === "ADMIN" || user?.role === "SUPER_ADMIN") ? user.id : undefined;
		try {
			const [expRes, propRes, payRes] = await Promise.all([
				expenseApi.list(adminId),
				propertyApi.list(adminId),
				billingApi.listPayments(adminId),
			]);
			if (expRes.success) setExpenses(expRes.data);
			if (propRes.success) setProperties(propRes.data);
			if (payRes.success) setPayments(payRes.data);
		} finally {
			setLoading(false);
		}
	}, [user]);

	useEffect(() => {
		fetchData();
	}, [fetchData]);

	// Expenses for the selected property (or untagged if null is chosen)
	const propertyExpenses = useMemo(() => {
		if (!selectedProperty) return [];
		return expenses.filter((e) => e.property?.id === selectedProperty.id);
	}, [expenses, selectedProperty]);

	const filtered = useMemo(() => {
		return propertyExpenses.filter((e) => {
			if (filterCategory && e.category !== filterCategory) return false;
			if (filterFrom && e.expenseDate < filterFrom) return false;
			if (filterTo && e.expenseDate > filterTo) return false;
			return true;
		});
	}, [propertyExpenses, filterCategory, filterFrom, filterTo]);

	useEffect(() => {
		if (!selectedProperty) {
			setRateInput("");
			return;
		}
		const rate = selectedProperty.managementFeeRate;
		setRateInput(rate != null ? String(Number(rate)) : "0");
	}, [selectedProperty]);

	const propertyStoredRate = selectedProperty?.managementFeeRate != null
		? Number(selectedProperty.managementFeeRate)
		: 0;
	const parsedRateInput = Number(rateInput);
	const managementFeeRate = Number.isFinite(parsedRateInput)
		? parsedRateInput
		: propertyStoredRate;

	const propertyRevenue = useMemo(() => {
		if (!selectedProperty) return 0;
		return payments
			.filter(
				(p) =>
					p.status === "SUCCESS" &&
					p.invoice?.lease?.unit?.property?.id === selectedProperty.id,
			)
			.reduce((sum, p) => sum + Number(p.amount), 0);
	}, [payments, selectedProperty]);

	const filteredRevenue = useMemo(() => {
		if (!selectedProperty) return 0;
		return payments
			.filter((p) => {
				if (p.status !== "SUCCESS") return false;
				if (p.invoice?.lease?.unit?.property?.id !== selectedProperty.id) return false;
				const dateStr = p.paidAt ?? p.createdAt;
				if (!dateStr) return true;
				const date = dateStr.substring(0, 10);
				if (filterFrom && date < filterFrom) return false;
				if (filterTo && date > filterTo) return false;
				return true;
			})
			.reduce((sum, p) => sum + Number(p.amount), 0);
	}, [payments, selectedProperty, filterFrom, filterTo]);

	// Management fee is always based on total revenue collected for the property (not date-filtered)
	const managementFeeAmount = propertyRevenue * (managementFeeRate / 100);
	const includeMgmtInFiltered = !filterCategory || filterCategory === "MANAGEMENT_FEE";
	const shouldShowManagementFeeRow =
		selectedProperty != null && managementFeeRate > 0 && includeMgmtInFiltered;
	const filteredManagementFeeAmount = includeMgmtInFiltered ? managementFeeAmount : 0;
	const propertyTotalWithMgmt =
		propertyExpenses.reduce((s, e) => s + Number(e.amount), 0) + managementFeeAmount;
	const filteredTotalWithMgmt =
		filtered.reduce((s, e) => s + Number(e.amount), 0) + filteredManagementFeeAmount;
	const recordsCount = filtered.length + (shouldShowManagementFeeRow ? 1 : 0);

	// Per-property total for sidebar badges
	const managementFeeByProperty = useMemo(() => {
		const map = new Map<number, number>();
		for (const prop of properties) {
			const rate = prop.managementFeeRate != null ? Number(prop.managementFeeRate) : 0;
			if (rate <= 0) continue;
			const revenue = payments
				.filter(
					(p) =>
						p.status === "SUCCESS" &&
						p.invoice?.lease?.unit?.property?.id === prop.id,
				)
				.reduce((sum, p) => sum + Number(p.amount), 0);
			map.set(prop.id, revenue * (rate / 100));
		}
		return map;
	}, [properties, payments]);

	const totalByProperty = useMemo(() => {
		const map = new Map<number, number>();
		for (const e of expenses) {
			if (e.property?.id != null) {
				map.set(e.property.id, (map.get(e.property.id) ?? 0) + Number(e.amount));
			}
		}
		for (const [propertyId, feeAmount] of managementFeeByProperty) {
			map.set(propertyId, (map.get(propertyId) ?? 0) + feeAmount);
		}
		return map;
	}, [expenses, managementFeeByProperty]);

	const unassignedExpenseTotal = expenses
		.filter((e) => e.property?.id == null)
		.reduce((s, e) => s + Number(e.amount), 0);
	const grandTotalWithMgmt =
		Array.from(totalByProperty.values()).reduce((sum, amount) => sum + amount, 0) +
		unassignedExpenseTotal;

	async function handleSaveRate() {
		if (!user || !selectedProperty) return;
		const parsed = Number(rateInput);
		if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
			setError("Management fee rate must be between 0 and 100.");
			return;
		}

		setSavingRate(true);
		setError("");
		try {
			const res = await propertyApi.updateManagementFeeRate(selectedProperty.id, {
				managementFeeRate: parsed,
				creatorRole: user.role,
			});
			if (!res.success) {
				setError(res.message || "Failed to update management fee rate.");
				return;
			}

			const updated = res.data;
			setProperties((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
			setSelectedProperty(updated);
		} catch {
			setError("Failed to update management fee rate.");
		} finally {
			setSavingRate(false);
		}
	}

	type DisplayRow = Expense | {
		id: string;
		title: string;
		description: string;
		amount: number;
		category: ExpenseCategory;
		expenseDate: string;
		recordedBy: { fullName: string };
		isCalculated: true;
	};

	const displayRows: DisplayRow[] = useMemo(() => {
		const rows: DisplayRow[] = [...filtered];
		if (selectedProperty && shouldShowManagementFeeRow) {
			rows.unshift({
				id: `mgmt-fee-${selectedProperty.id}`,
				title: "Management Fee",
				description: `Calculated at ${managementFeeRate}% of total collected revenue (${KES(propertyRevenue)})`,
				amount: managementFeeAmount,
				category: "MANAGEMENT_FEE",
				expenseDate: filterTo || new Date().toISOString().substring(0, 10),
				recordedBy: { fullName: "System (Auto)" },
				isCalculated: true,
			});
		}
		return rows;
	}, [filtered, selectedProperty, shouldShowManagementFeeRow, filteredManagementFeeAmount, managementFeeRate, filteredRevenue, filterFrom, filterTo]);

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (!user || !selectedProperty) return;
		setError("");
		setSubmitting(true);
		try {
			const res = await expenseApi.create({
				title: form.title,
				description: form.description || undefined,
				amount: parseFloat(form.amount),
				category: form.category as ExpenseCategory,
				propertyId: selectedProperty.id,
				recordedById: user.id,
				creatorRole: user.role,
				expenseDate: form.expenseDate,
			});
			if (res.success) {
				setForm(EMPTY_FORM);
				setShowForm(false);
				fetchData();
			} else {
				setError(res.message);
			}
		} catch {
			setError("Failed to record expense.");
		} finally {
			setSubmitting(false);
		}
	}

	async function handleDelete(id: number) {
		if (!user || !confirm("Delete this expense?")) return;
		await expenseApi.remove(id, user.role);
		fetchData();
	}

	if (!isReady || !user) return null;

	return (
		<div className="flex flex-col flex-1 overflow-y-auto">
			<Navbar title="Expenses" />
			<main className="flex-1 p-6">

				{/* ── Grand total banner ── */}
				<div className="mb-5 rounded-xl border bg-red-50 border-red-100 p-5 shadow-sm flex items-center justify-between">
					<div>
						<p className="text-xs uppercase tracking-wide text-red-500 mb-1">All Properties · Total Expenses</p>
						<p className="text-2xl font-bold text-red-700">{loading ? "…" : KES(grandTotalWithMgmt)}</p>
					</div>
					<p className="text-sm text-red-400">{properties.length} propert{properties.length === 1 ? "y" : "ies"}</p>
				</div>

				<div className="flex gap-5 items-start">

					{/* ── Property list ── */}
					<div className="w-64 shrink-0 bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
						<div className="px-4 py-3 border-b border-gray-100 text-xs font-semibold uppercase text-gray-500 tracking-wide">
							Properties
						</div>
						{loading ? (
							<p className="p-4 text-sm text-gray-400">Loading…</p>
						) : properties.length === 0 ? (
							<p className="p-4 text-sm text-gray-400">No properties found.</p>
						) : (
							<ul className="divide-y divide-gray-50">
								{properties.map((p) => {
									const total = totalByProperty.get(p.id) ?? 0;
									const isSelected = selectedProperty?.id === p.id;
									return (
										<li key={p.id}>
											<button
												onClick={() => {
													setSelectedProperty(p);
													setShowForm(false);
													setFilterCategory("");
												}}
												className={`w-full text-left px-4 py-3 hover:bg-indigo-50 transition ${isSelected ? "bg-indigo-50 border-l-4 border-indigo-500" : "border-l-4 border-transparent"}`}
											>
												<p className={`text-sm font-medium ${isSelected ? "text-indigo-700" : "text-gray-700"}`}>{p.name}</p>
												<p className="text-xs text-gray-400 mt-0.5">{p.location}</p>
												{total > 0 && (
													<p className="text-xs font-semibold text-red-600 mt-1">{KES(total)}</p>
												)}
											</button>
										</li>
									);
								})}
							</ul>
						)}
					</div>

					{/* ── Expense detail panel ── */}
					<div className="flex-1 min-w-0 space-y-4">
						{!selectedProperty ? (
							<div className="bg-white rounded-xl border border-gray-100 shadow-sm p-10 text-center text-gray-400 text-sm">
								Select a property on the left to view its expenses.
							</div>
						) : (
							<>
								{/* Header */}
								<div className="space-y-3">
									<div className="flex items-center justify-between flex-wrap gap-3">
										<div>
											<h2 className="text-lg font-semibold text-gray-700">{selectedProperty.name}</h2>
											<p className="text-xs text-gray-400">{selectedProperty.location}</p>
										</div>
										<button
											onClick={() => { setShowForm(true); setError(""); setForm(EMPTY_FORM); }}
											className="bg-indigo-600 text-white text-sm font-semibold px-4 py-2 rounded-lg hover:bg-indigo-700 transition whitespace-nowrap"
										>
											+ Record Expense
										</button>
									</div>
									{/* Filters */}
									<div className="flex flex-wrap items-center gap-2">
										<select
											value={filterCategory}
											onChange={(e) => setFilterCategory(e.target.value as ExpenseCategory | "")}
											className="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-400"
										>
											<option value="">All Categories</option>
											{CATEGORIES.map((c) => (
												<option key={c} value={c}>{c.charAt(0) + c.slice(1).toLowerCase().replace("_", " ")}</option>
											))}
										</select>
										<input type="date" value={filterFrom} onChange={(e) => setFilterFrom(e.target.value)} className="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-400" />
										<span className="text-xs text-gray-400">to</span>
										<input type="date" value={filterTo} onChange={(e) => setFilterTo(e.target.value)} className="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-400" />
										{(filterCategory || filterFrom || filterTo) && (
											<button onClick={() => { setFilterCategory(""); setFilterFrom(""); setFilterTo(""); }} className="text-xs text-gray-400 underline hover:text-gray-600">Clear filters</button>
										)}
									</div>
								</div>

								{/* Summary cards */}
								<div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
									<div className="rounded-xl border bg-red-50 border-red-100 p-4 shadow-sm">
										<p className="text-xs uppercase tracking-wide text-red-500 mb-1">Property Total</p>
										<p className="text-xl font-bold text-red-700">{KES(propertyTotalWithMgmt)}</p>
									</div>
									<div className="rounded-xl border bg-orange-50 border-orange-100 p-4 shadow-sm">
										<p className="text-xs uppercase tracking-wide text-orange-500 mb-1">Filtered Total</p>
										<p className="text-xl font-bold text-orange-700">{KES(filteredTotalWithMgmt)}</p>
									</div>
									<div className="rounded-xl border bg-slate-50 border-slate-100 p-4 shadow-sm">
										<p className="text-xs uppercase tracking-wide text-slate-500 mb-1">Records</p>
										<p className="text-xl font-bold text-slate-700">{recordsCount}</p>
									</div>
								</div>

								<div className="rounded-xl border bg-amber-50 border-amber-100 p-4 shadow-sm">
									<div className="mb-3 flex flex-wrap items-center gap-2">
										<label className="text-xs font-medium text-amber-800">Management Fee Rate (%)</label>
										<input
											type="number"
											min="0"
											max="100"
											step="0.1"
											value={rateInput}
											onChange={(e) => setRateInput(e.target.value)}
											className="w-28 border border-amber-200 bg-white rounded-lg px-2 py-1 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-amber-300"
										/>
										<button
											onClick={handleSaveRate}
											disabled={savingRate}
											className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50"
										>
											{savingRate ? "Saving..." : "Save Rate"}
										</button>
									</div>
									<div className="flex flex-wrap items-center justify-between gap-2">
										<p className="text-xs uppercase tracking-wide text-amber-600">Management Fee (Calculated)</p>
										<span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
											Rate: {managementFeeRate}%
										</span>
									</div>
									<p className="text-sm text-amber-700 mt-2">Revenue Collected: {KES(propertyRevenue)}</p>
									<p className="text-lg font-bold text-amber-800">Fee Expense: {KES(managementFeeAmount)}</p>
								</div>

								{/* Add expense form */}
								{showForm && (
									<div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
										<h3 className="text-sm font-semibold text-gray-700 mb-4">
											New Expense — {selectedProperty.name}
										</h3>
										{error && <p className="text-sm text-red-600 mb-3">{error}</p>}
										<form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
											<div className="sm:col-span-2">
												<label className="block text-xs font-medium text-gray-600 mb-1">Title *</label>
												<input
													required
													value={form.title}
													onChange={(e) => setForm({ ...form, title: e.target.value })}
													placeholder="e.g. Generator fuel"
													className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
												/>
											</div>
											<div>
												<label className="block text-xs font-medium text-gray-600 mb-1">Amount (KES) *</label>
												<input
													required
													type="number"
													min="0.01"
													step="0.01"
													value={form.amount}
													onChange={(e) => setForm({ ...form, amount: e.target.value })}
													placeholder="0.00"
													className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
												/>
											</div>
											<div>
												<label className="block text-xs font-medium text-gray-600 mb-1">Category *</label>
												<select
													required
													value={form.category}
													onChange={(e) => setForm({ ...form, category: e.target.value as ExpenseCategory })}
													className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
												>
													<option value="">Select category</option>
													{CATEGORIES.map((c) => (
														<option key={c} value={c}>{c.charAt(0) + c.slice(1).toLowerCase().replace("_", " ")}</option>
													))}
												</select>
											</div>
											<div>
												<label className="block text-xs font-medium text-gray-600 mb-1">Expense Date *</label>
												<input
													required
													type="date"
													value={form.expenseDate}
													onChange={(e) => setForm({ ...form, expenseDate: e.target.value })}
													className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
												/>
											</div>
											<div className="sm:col-span-2">
												<label className="block text-xs font-medium text-gray-600 mb-1">Description (optional)</label>
												<textarea
													rows={2}
													value={form.description}
													onChange={(e) => setForm({ ...form, description: e.target.value })}
													placeholder="Additional notes…"
													className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
												/>
											</div>
											<div className="sm:col-span-2 flex gap-3 justify-end">
												<button
													type="button"
													onClick={() => { setShowForm(false); setError(""); setForm(EMPTY_FORM); }}
													className="text-sm px-4 py-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition"
												>
													Cancel
												</button>
												<button
													type="submit"
													disabled={submitting}
													className="text-sm px-4 py-2 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700 transition disabled:opacity-50"
												>
													{submitting ? "Saving…" : "Save Expense"}
												</button>
											</div>
										</form>
									</div>
								)}

								{/* Expenses table */}
								<div className="bg-white rounded-xl border border-gray-100 shadow-sm">
									{loading ? (
										<p className="p-6 text-gray-400">Loading…</p>
									) : displayRows.length === 0 ? (
										<p className="p-6 text-gray-400">No expenses match the current filters.</p>
									) : (
										<div className="overflow-x-auto">
											<table className="w-full text-sm">
												<thead className="bg-gray-50 text-gray-500 uppercase text-xs">
													<tr>
														<th className="px-5 py-3 text-left">Date</th>
														<th className="px-5 py-3 text-left">Title</th>
														<th className="px-5 py-3 text-left">Category</th>
														<th className="px-5 py-3 text-left">Amount</th>
														<th className="px-5 py-3 text-left">Recorded By</th>
														<th className="px-5 py-3 text-left">Actions</th>
													</tr>
												</thead>
												<tbody className="divide-y divide-gray-50">
													{displayRows.map((exp) => (
														<tr key={exp.id} className={`transition ${"isCalculated" in exp ? "bg-amber-50 hover:bg-amber-100" : "hover:bg-gray-50"}`}>
															<td className="px-5 py-3 text-gray-500 text-xs whitespace-nowrap">
																{new Date(exp.expenseDate).toLocaleDateString()}
															</td>
															<td className="px-5 py-3 font-medium text-gray-700">
																{exp.title}
																{exp.description && (
																	<p className="text-xs text-gray-400 mt-0.5">{exp.description}</p>
																)}
															</td>
															<td className="px-5 py-3">
																<span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${CATEGORY_COLORS[exp.category]}`}>
																	{exp.category.charAt(0) + exp.category.slice(1).toLowerCase()}
																</span>
															</td>
															<td className="px-5 py-3 font-semibold text-red-700">{KES(Number(exp.amount))}</td>
															<td className="px-5 py-3 text-gray-500 text-xs">{exp.recordedBy?.fullName ?? "—"}</td>
															<td className="px-5 py-3">
																{"isCalculated" in exp ? (
																	<span className="text-xs text-amber-700 font-medium">Auto</span>
																) : (
																	<button
																		onClick={() => handleDelete(exp.id)}
																		className="text-xs text-red-500 hover:text-red-700 font-medium"
																	>
																		Delete
																	</button>
																)}
															</td>
														</tr>
													))}
												</tbody>
												<tfoot className="bg-gray-50 border-t border-gray-100">
													<tr>
														<td colSpan={3} className="px-5 py-3 text-xs font-semibold text-gray-500 uppercase">Total</td>
														<td className="px-5 py-3 font-bold text-red-700">
															{KES(filteredTotalWithMgmt)}
														</td>
														<td colSpan={2} />
													</tr>
												</tfoot>
											</table>
										</div>
									)}
								</div>
							</>
						)}
					</div>
				</div>

			</main>
		</div>
	);
}
