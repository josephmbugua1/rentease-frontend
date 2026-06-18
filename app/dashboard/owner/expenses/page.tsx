"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import { useAuth } from "@/context/AuthContext";
import { expenseApi, billingApi, propertyApi } from "@/lib/services";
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

export default function OwnerExpensesPage() {
	const { user, isReady } = useAuth();
	const router = useRouter();

	const [expenses, setExpenses] = useState<Expense[]>([]);
	const [properties, setProperties] = useState<Property[]>([]);
	const [payments, setPayments] = useState<Payment[]>([]);
	const [loading, setLoading] = useState(true);

	// Filters
	const [filterCategory, setFilterCategory] = useState<ExpenseCategory | "">("");
	const [filterProperty, setFilterProperty] = useState("");
	const [filterFrom, setFilterFrom] = useState("");
	const [filterTo, setFilterTo] = useState("");

	useEffect(() => {
		if (isReady && user && user.role !== "OWNER") {
			router.replace("/auth/login");
		}
	}, [isReady, user, router]);

	const fetchData = useCallback(async () => {
		if (!user) return;
		setLoading(true);
		try {
			const [expRes, propRes, payRes] = await Promise.all([
				expenseApi.listByPropertyOwner(user.id),
				propertyApi.list(),
				billingApi.listPayments(),
			]);
			if (expRes.success) setExpenses(expRes.data);
			if (propRes.success) {
				// Only show properties owned by this user
				setProperties(propRes.data.filter((p) => p.owner?.id === user.id));
			}
			if (payRes.success) setPayments(payRes.data);
		} finally {
			setLoading(false);
		}
	}, [user]);

	useEffect(() => {
		fetchData();
	}, [fetchData]);

	const filtered = useMemo(() => {
		return expenses.filter((e) => {
			if (filterCategory && e.category !== filterCategory) return false;
			if (filterProperty && String(e.property?.id) !== filterProperty) return false;
			if (filterFrom && e.expenseDate < filterFrom) return false;
			if (filterTo && e.expenseDate > filterTo) return false;
			return true;
		});
	}, [expenses, filterCategory, filterProperty, filterFrom, filterTo]);

	const totalFiltered = filtered.reduce((sum, e) => sum + Number(e.amount), 0);
	const totalAll = expenses.reduce((sum, e) => sum + Number(e.amount), 0);

	// Total management fees across all owner properties (unfiltered), for the "Total Expenses" card
	const totalMgmtFeeAll = useMemo(() => {
		return properties.reduce((sum, prop) => {
			const rate = prop.managementFeeRate != null ? Number(prop.managementFeeRate) : 0;
			if (rate <= 0) return sum;
			const revenue = payments
				.filter((p) => p.status === "SUCCESS" && p.invoice?.lease?.unit?.property?.id === prop.id)
				.reduce((s, p) => s + Number(p.amount), 0);
			return sum + revenue * (rate / 100);
		}, 0);
	}, [properties, payments]);

	type DisplayRow = Expense | {
		id: string;
		title: string;
		description: string;
		amount: number;
		category: ExpenseCategory;
		expenseDate: string;
		propertyName: string;
		isCalculated: true;
	};

	const displayRows: DisplayRow[] = useMemo(() => {
		const rows: DisplayRow[] = [...filtered];
		const includeMgmt = !filterCategory || filterCategory === "MANAGEMENT_FEE";
		if (!includeMgmt) return rows;

		// Determine which properties to show management fee rows for
		const targetProps = filterProperty
			? properties.filter((p) => String(p.id) === filterProperty)
			: properties;

		for (const prop of targetProps) {
			const rate = prop.managementFeeRate != null ? Number(prop.managementFeeRate) : 0;
			if (rate <= 0) continue;

			// Management fee is based on TOTAL revenue collected for the property (not date-filtered)
			const totalRevenue = payments
				.filter((p) =>
					p.status === "SUCCESS" &&
					p.invoice?.lease?.unit?.property?.id === prop.id
				)
				.reduce((sum, p) => sum + Number(p.amount), 0);

			if (totalRevenue <= 0) continue;

			rows.unshift({
				id: `mgmt-fee-${prop.id}`,
				title: "Management Fee",
				description: `Calculated at ${rate}% of total collected revenue (${KES(totalRevenue)})`,
				amount: totalRevenue * (rate / 100),
				category: "MANAGEMENT_FEE",
				expenseDate: filterTo || new Date().toISOString().substring(0, 10),
				propertyName: prop.name,
				isCalculated: true,
			});
		}
		return rows;
	}, [filtered, filterCategory, filterProperty, properties, payments]);

	const mgmtFeeTotal = displayRows
		.filter((r): r is Extract<DisplayRow, { isCalculated: true }> => "isCalculated" in r)
		.reduce((sum, r) => sum + r.amount, 0);
	const displayTotal = totalFiltered + mgmtFeeTotal;

	if (!isReady || !user) return null;

	return (
		<div className="flex flex-col flex-1 overflow-y-auto">
			<Navbar title="Expenses" />
			<main className="flex-1 p-6 space-y-6">

				{/* ── Summary cards ── */}
				<div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
					<div className="rounded-xl border bg-red-50 border-red-100 p-5 shadow-sm">
						<p className="text-xs uppercase tracking-wide text-red-500 mb-1">Total Expenses</p>
						<p className="text-2xl font-bold text-red-700">{loading ? "…" : KES(totalAll + totalMgmtFeeAll)}</p>
					</div>
					<div className="rounded-xl border bg-orange-50 border-orange-100 p-5 shadow-sm">
						<p className="text-xs uppercase tracking-wide text-orange-500 mb-1">Filtered Total</p>
						<p className="text-2xl font-bold text-orange-700">{loading ? "…" : KES(displayTotal)}</p>
					</div>
					<div className="rounded-xl border bg-slate-50 border-slate-100 p-5 shadow-sm">
						<p className="text-xs uppercase tracking-wide text-slate-500 mb-1">Records</p>
						<p className="text-2xl font-bold text-slate-700">{loading ? "…" : displayRows.length}</p>
					</div>
				</div>

				{/* ── Filters ── */}
				<div className="flex flex-wrap gap-3 items-center">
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
					<select
						value={filterProperty}
						onChange={(e) => setFilterProperty(e.target.value)}
						className="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-400"
					>
						<option value="">All Properties</option>
						{properties.map((p) => (
							<option key={p.id} value={String(p.id)}>{p.name}</option>
						))}
					</select>
					<input
						type="date"
						value={filterFrom}
						onChange={(e) => setFilterFrom(e.target.value)}
						className="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-400"
					/>
					<span className="text-xs text-gray-400">to</span>
					<input
						type="date"
						value={filterTo}
						onChange={(e) => setFilterTo(e.target.value)}
						className="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-400"
					/>
					{(filterCategory || filterProperty || filterFrom || filterTo) && (
						<button
							onClick={() => { setFilterCategory(""); setFilterProperty(""); setFilterFrom(""); setFilterTo(""); }}
							className="text-xs text-gray-400 underline hover:text-gray-600"
						>
							Clear filters
						</button>
					)}
				</div>

				{/* ── Expenses table ── */}
				<div className="bg-white rounded-xl border border-gray-100 shadow-sm">
					{loading ? (
						<p className="p-6 text-gray-400">Loading…</p>
					) : displayRows.length === 0 ? (
						<p className="p-6 text-gray-400">No expenses recorded yet.</p>
					) : (
						<div className="overflow-x-auto">
							<table className="w-full text-sm">
								<thead className="bg-gray-50 text-gray-500 uppercase text-xs">
									<tr>
										<th className="px-6 py-3 text-left">Date</th>
										<th className="px-6 py-3 text-left">Title</th>
										<th className="px-6 py-3 text-left">Category</th>
										<th className="px-6 py-3 text-left">Property</th>
										<th className="px-6 py-3 text-left">Amount</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-gray-50">
									{displayRows.map((exp) => (
										<tr key={exp.id} className={`transition ${"isCalculated" in exp ? "bg-amber-50 hover:bg-amber-100" : "hover:bg-gray-50"}`}>
											<td className="px-6 py-3 text-gray-500 text-xs whitespace-nowrap">
												{new Date(exp.expenseDate).toLocaleDateString()}
											</td>
											<td className="px-6 py-3 font-medium text-gray-700">
												{exp.title}
												{exp.description && (
													<p className="text-xs text-gray-400 mt-0.5">{exp.description}</p>
												)}
											</td>
											<td className="px-6 py-3">
												<span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${CATEGORY_COLORS[exp.category]}`}>
													{exp.category.charAt(0) + exp.category.slice(1).toLowerCase().replace(/_/g, " ")}
												</span>
											</td>
											<td className="px-6 py-3 text-gray-600">
												{"isCalculated" in exp ? exp.propertyName : (exp as Expense).property?.name ?? "—"}
											</td>
											<td className="px-6 py-3 font-semibold text-red-700">{KES(Number(exp.amount))}</td>
										</tr>
									))}
								</tbody>
								<tfoot className="bg-gray-50 border-t border-gray-100">
									<tr>
										<td colSpan={4} className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Total</td>
										<td className="px-6 py-3 font-bold text-red-700">{KES(displayTotal)}</td>
									</tr>
								</tfoot>
							</table>
						</div>
					)}
				</div>

			</main>
		</div>
	);
}
