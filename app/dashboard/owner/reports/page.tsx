"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import { useAuth } from "@/context/AuthContext";
import { billingApi, expenseApi, leaseApi, propertyApi } from "@/lib/services";
import type { Expense, Invoice, Payment, Property, TenantAssignmentSummary, Unit } from "@/types";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const KES = (v: number) =>
	`KES ${v.toLocaleString("en-KE", { minimumFractionDigits: 2 })}`;

const CATEGORY_COLORS: Record<string, string> = {
	MAINTENANCE: "bg-orange-100 text-orange-700",
	UTILITIES: "bg-blue-100 text-blue-700",
	INSURANCE: "bg-purple-100 text-purple-700",
	CLEANING: "bg-cyan-100 text-cyan-700",
	SECURITY: "bg-red-100 text-red-700",
	REPAIRS: "bg-yellow-100 text-yellow-700",
	LANDSCAPING: "bg-green-100 text-green-700",
	ADMINISTRATION: "bg-gray-100 text-gray-700",
	MANAGEMENT_FEE: "bg-amber-100 text-amber-700",
	OTHER: "bg-slate-100 text-slate-700",
};

export default function OwnerReportPage() {
	const { user, isReady } = useAuth();
	const router = useRouter();

	const [properties, setProperties] = useState<Property[]>([]);
	const [unitsByProperty, setUnitsByProperty] = useState<Record<number, Unit[]>>({});
	const [assignments, setAssignments] = useState<TenantAssignmentSummary[]>([]);
	const [invoices, setInvoices] = useState<Invoice[]>([]);
	const [payments, setPayments] = useState<Payment[]>([]);
	const [expenses, setExpenses] = useState<Expense[]>([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		if (isReady && user && user.role !== "OWNER") {
			router.replace("/auth/login");
		}
	}, [isReady, user, router]);

	const fetchAll = useCallback(async () => {
		if (!user) return;
		setLoading(true);
		try {
			const [propRes, assignRes, invoiceRes, paymentsRes, expRes] = await Promise.all([
				propertyApi.list(),
				leaseApi.tenantAssignments(),
				billingApi.listInvoices(),
				billingApi.listPayments(),
				expenseApi.listByPropertyOwner(user.id),
			]);

			const ownerProps = propRes.success
				? propRes.data.filter((p) => p.owner?.id === user.id)
				: [];
			setProperties(ownerProps);
			if (assignRes.success) setAssignments(assignRes.data);
			if (invoiceRes.success) setInvoices(invoiceRes.data);
			if (paymentsRes.success) setPayments(paymentsRes.data);
			if (expRes.success) setExpenses(expRes.data);

			// Fetch units for each property in parallel
			const unitResults = await Promise.all(
				ownerProps.map((p) =>
					propertyApi.listUnits(p.id).catch(() => ({ success: false, data: [] as Unit[] })),
				),
			);
			const unitsMap: Record<number, Unit[]> = {};
			ownerProps.forEach((p, i) => {
				unitsMap[p.id] = unitResults[i].success ? unitResults[i].data : [];
			});
			setUnitsByProperty(unitsMap);
		} finally {
			setLoading(false);
		}
	}, [user]);

	useEffect(() => {
		if (isReady && user) fetchAll();
	}, [isReady, user, fetchAll]);

	const propertyData = useMemo(() => {
		return properties.map((property) => {
			const units = unitsByProperty[property.id] ?? [];
			// Exclude MANAGEMENT_FEE category — it is shown separately as a calculated deduction
			const propExpenses = expenses.filter(
				(e) => e.property?.id === property.id && e.category !== "MANAGEMENT_FEE",
			);
			const expenseTotal = propExpenses.reduce((s, e) => s + Number(e.amount), 0);

			const propPayments = payments.filter(
				(p) => p.status === "SUCCESS" && p.invoice?.lease?.unit?.property?.id === property.id,
			);
			const totalRevenue = propPayments.reduce((s, p) => s + Number(p.amount), 0);

			const feeRate = property.managementFeeRate != null ? Number(property.managementFeeRate) : 0;
			const mgmtFee = totalRevenue * (feeRate / 100);
			const totalDeductions = expenseTotal + mgmtFee;
			const net = totalRevenue - totalDeductions;

			const unitData = units.map((unit) => {
				const assignment = assignments.find(
					(a) => a.unitId === unit.id && a.assignmentStatus === "ASSIGNED",
				);
				const unitInvoices = invoices.filter((i) => i.lease?.unit?.id === unit.id);
				const totalBilled = unitInvoices.reduce((s, i) => s + Number(i.amount), 0);
				const unitPayments = payments.filter(
					(p) => p.status === "SUCCESS" && p.invoice?.lease?.unit?.id === unit.id,
				);
				const totalPaid = unitPayments.reduce((s, p) => s + Number(p.amount), 0);
				const outstanding = unitInvoices
					.filter((i) => i.status !== "PAID")
					.reduce((s, i) => s + (Number(i.amount) - Number(i.paidAmount ?? 0)), 0);

				return { unit, tenant: assignment ?? null, totalBilled, totalPaid, outstanding };
			});

			return { property, units: unitData, propExpenses, totalRevenue, expenseTotal, feeRate, mgmtFee, totalDeductions, net };
		});
	}, [properties, unitsByProperty, assignments, invoices, payments, expenses]);

	if (!isReady || !user) return null;

	const portfolioRevenue = propertyData.reduce((s, p) => s + p.totalRevenue, 0);

	const downloadPropertyReport = (pd: typeof propertyData[number]) => {
		const { property, units, propExpenses, totalRevenue, expenseTotal, feeRate, mgmtFee, totalDeductions, net } = pd;
		const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
		const pageW = doc.internal.pageSize.getWidth();
		const today = new Date().toLocaleDateString("en-KE", { year: "numeric", month: "long", day: "numeric" });

		// Header
		doc.setFillColor(37, 99, 235);
		doc.rect(0, 0, pageW, 22, "F");
		doc.setTextColor(255, 255, 255);
		doc.setFontSize(16);
		doc.setFont("helvetica", "bold");
		doc.text(property.name, 14, 10);
		doc.setFontSize(9);
		doc.setFont("helvetica", "normal");
		doc.text(`${property.location}${feeRate > 0 ? `  ·  ${feeRate}% management fee` : ""}`, 14, 16);
		doc.text(`Report generated: ${today}`, pageW - 14, 16, { align: "right" });

		doc.setTextColor(30, 30, 30);
		let y = 30;

		// Financial summary boxes
		doc.setFontSize(9);
		doc.setFont("helvetica", "bold");
		const boxes = [
			{ label: "Total Revenue", value: KES(totalRevenue), color: [79, 70, 229] as [number,number,number] },
			{ label: "Expenses", value: KES(expenseTotal), color: [220, 38, 38] as [number,number,number] },
			{ label: `Mgmt Fee (${feeRate}%)`, value: KES(mgmtFee), color: [217, 119, 6] as [number,number,number] },
			{ label: "Net Revenue", value: `${net < 0 ? "-" : ""}${KES(Math.abs(net))}`, color: (net >= 0 ? [21, 128, 61] : [220, 38, 38]) as [number,number,number] },
		];
		const boxW = (pageW - 28 - 9) / 4;
		boxes.forEach((box, i) => {
			const x = 14 + i * (boxW + 3);
			doc.setFillColor(245, 247, 250);
			doc.roundedRect(x, y, boxW, 16, 2, 2, "F");
			doc.setTextColor(...box.color);
			doc.setFontSize(7);
			doc.setFont("helvetica", "normal");
			doc.text(box.label.toUpperCase(), x + 3, y + 5);
			doc.setFontSize(9);
			doc.setFont("helvetica", "bold");
			doc.text(box.value, x + 3, y + 12);
		});
		y += 24;

		// Units & Tenants
		doc.setTextColor(30, 30, 30);
		doc.setFontSize(10);
		doc.setFont("helvetica", "bold");
		doc.text("Units & Tenants", 14, y);
		y += 4;
		autoTable(doc, {
			startY: y,
			head: [["Unit", "Status", "Tenant", "Rent (KES)", "Billed (KES)", "Paid (KES)", "Outstanding (KES)"]],
			body: [
				...units.map(({ unit, tenant, totalBilled, totalPaid, outstanding }) => [
					unit.unitNumber,
					unit.status,
					tenant?.tenantName ?? "Vacant",
					Number(unit.rentAmount).toLocaleString("en-KE", { minimumFractionDigits: 2 }),
					totalBilled > 0 ? totalBilled.toLocaleString("en-KE", { minimumFractionDigits: 2 }) : "—",
					totalPaid > 0 ? totalPaid.toLocaleString("en-KE", { minimumFractionDigits: 2 }) : "—",
					outstanding > 0 ? outstanding.toLocaleString("en-KE", { minimumFractionDigits: 2 }) : "—",
				]),
				["TOTALS", "", "", "",
					units.reduce((s, u) => s + u.totalBilled, 0).toLocaleString("en-KE", { minimumFractionDigits: 2 }),
					units.reduce((s, u) => s + u.totalPaid, 0).toLocaleString("en-KE", { minimumFractionDigits: 2 }),
					units.reduce((s, u) => s + u.outstanding, 0).toLocaleString("en-KE", { minimumFractionDigits: 2 }),
				],
			],
			theme: "grid",
			headStyles: { fillColor: [37, 99, 235], textColor: 255, fontSize: 8, fontStyle: "bold" },
			bodyStyles: { fontSize: 8 },
			columnStyles: { 3: { halign: "right" }, 4: { halign: "right" }, 5: { halign: "right" }, 6: { halign: "right" } },
			didParseCell: (data) => {
				if (data.row.index === units.length) {
					data.cell.styles.fontStyle = "bold";
					data.cell.styles.fillColor = [240, 244, 255];
				}
			},
			margin: { left: 14, right: 14 },
		});

		y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

		// Expenses
		doc.setFontSize(10);
		doc.setFont("helvetica", "bold");
		doc.setTextColor(30, 30, 30);
		doc.text("Expenses", 14, y);
		y += 4;

		const expRows: (string | number)[][] = propExpenses.map((exp) => [
			new Date(exp.expenseDate).toLocaleDateString("en-KE"),
			exp.title,
			exp.category.charAt(0) + exp.category.slice(1).toLowerCase().replace(/_/g, " "),
			exp.recordedBy?.fullName ?? "—",
			Number(exp.amount).toLocaleString("en-KE", { minimumFractionDigits: 2 }),
		]);
		if (mgmtFee > 0) {
			expRows.push(["Calculated", "Management Fee", `${feeRate}% of revenue`, "Calculated", mgmtFee.toLocaleString("en-KE", { minimumFractionDigits: 2 })]);
		}
		expRows.push(["TOTAL DEDUCTIONS", "", "", "", totalDeductions.toLocaleString("en-KE", { minimumFractionDigits: 2 })]);

		autoTable(doc, {
			startY: y,
			head: [["Date", "Title", "Category", "Recorded By", "Amount (KES)"]],
			body: expRows.length > (mgmtFee > 0 ? 2 : 1) || mgmtFee > 0 ? expRows : [["No expenses recorded", "", "", "", ""]],
			theme: "grid",
			headStyles: { fillColor: [220, 38, 38], textColor: 255, fontSize: 8, fontStyle: "bold" },
			bodyStyles: { fontSize: 8 },
			columnStyles: { 4: { halign: "right" } },
			didParseCell: (data) => {
				const lastIdx = expRows.length - 1;
				if (data.row.index === lastIdx) {
					data.cell.styles.fontStyle = "bold";
					data.cell.styles.fillColor = [254, 242, 242];
					data.cell.styles.textColor = [185, 28, 28];
				}
				if (mgmtFee > 0 && data.row.index === lastIdx - 1) {
					data.cell.styles.fillColor = [255, 251, 235];
					data.cell.styles.textColor = [146, 64, 14];
				}
			},
			margin: { left: 14, right: 14 },
		});

		// Footer
		const finalY = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
		doc.setFontSize(8);
		doc.setFont("helvetica", "italic");
		doc.setTextColor(150, 150, 150);
		doc.text(`RentEase · ${property.name} Property Report · ${today}`, pageW / 2, finalY, { align: "center" });

		doc.save(`${property.name.replace(/\s+/g, "_")}_Report_${new Date().toISOString().slice(0, 10)}.pdf`);
	};
	const portfolioExpenses = propertyData.reduce((s, p) => s + p.expenseTotal, 0);
	const portfolioMgmtFee = propertyData.reduce((s, p) => s + p.mgmtFee, 0);
	const portfolioNet = propertyData.reduce((s, p) => s + p.net, 0);

	return (
		<div className="flex flex-col flex-1 overflow-y-auto">
			<Navbar title="Reports" />
			<main className="flex-1 p-6 space-y-6">
				{loading ? (
					<div className="flex items-center justify-center py-20">
						<p className="text-gray-400">Loading report…</p>
					</div>
				) : (
					<>
						{/* ── Portfolio summary cards ── */}
						<div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
							{[
								{ label: "Total Revenue", value: KES(portfolioRevenue), color: "text-indigo-700 bg-indigo-50 border-indigo-100" },
								{ label: "Total Expenses", value: KES(portfolioExpenses + portfolioMgmtFee), color: "text-red-700 bg-red-50 border-red-100" },
								{ label: "Management Fees", value: KES(portfolioMgmtFee), color: "text-amber-700 bg-amber-50 border-amber-100" },
								{ label: "Net Income", value: KES(portfolioNet), color: portfolioNet >= 0 ? "text-green-700 bg-green-50 border-green-100" : "text-red-700 bg-red-50 border-red-100" },
							].map((card) => (
								<div key={card.label} className={`rounded-xl border p-5 shadow-sm ${card.color}`}>
									<p className="text-xs uppercase tracking-wide opacity-70 mb-1">{card.label}</p>
									<p className="text-xl font-bold">{card.value}</p>
								</div>
							))}
						</div>

						{/* ── Per-property detailed reports ── */}
						{propertyData.length === 0 ? (
							<p className="text-gray-400 p-6">No properties found.</p>
						) : (
							propertyData.map(({ property, units, propExpenses, totalRevenue, expenseTotal, feeRate, mgmtFee, totalDeductions, net }) => (
								<div key={property.id} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
									{/* Property header */}
									<div className="px-6 py-4 bg-gray-50 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
										<div>
											<h2 className="font-bold text-gray-800 text-lg">{property.name}</h2>
											<p className="text-xs text-gray-500">
												{property.location}{feeRate > 0 ? ` · ${feeRate}% management fee` : ""}
											</p>
										</div>
										<div className="flex flex-wrap items-center gap-4">
											<div className="flex flex-wrap gap-4 text-sm">
												<span className="text-indigo-700 font-semibold">Revenue: {KES(totalRevenue)}</span>
												<span className="text-red-600 font-semibold">Deductions: {KES(totalDeductions)}</span>
												<span className={`font-bold ${net >= 0 ? "text-green-700" : "text-red-700"}`}>Net: {net < 0 ? "−" : ""}{KES(Math.abs(net))}</span>
											</div>
											<button
												type="button"
												onClick={() => downloadPropertyReport({ property, units, propExpenses, totalRevenue, expenseTotal, feeRate, mgmtFee, totalDeductions, net })}
												className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition"
											>
												<svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
													<path strokeLinecap="round" strokeLinejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5m0 0l5-5m-5 5V4" />
												</svg>
												Download PDF
											</button>
										</div>
									</div>

									<div className="px-6 pt-5 pb-5 space-y-5">
										{/* Units & Tenants */}
										<div>
											<p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-3">Units &amp; Tenants</p>
											{units.length === 0 ? (
												<p className="text-sm text-gray-400">No units found for this property.</p>
											) : (
												<div className="overflow-x-auto rounded-lg border border-gray-100">
													<table className="w-full text-sm">
														<thead className="bg-gray-50 text-gray-500 uppercase text-xs">
															<tr>
																<th className="px-4 py-2 text-left">Unit</th>
																<th className="px-4 py-2 text-left">Status</th>
																<th className="px-4 py-2 text-left">Tenant</th>
																<th className="px-4 py-2 text-right">Rent</th>
																<th className="px-4 py-2 text-right">Total Billed</th>
																<th className="px-4 py-2 text-right">Total Paid</th>
																<th className="px-4 py-2 text-right">Outstanding</th>
															</tr>
														</thead>
														<tbody className="divide-y divide-gray-50">
															{units.map(({ unit, tenant, totalBilled, totalPaid, outstanding }) => (
																<tr key={unit.id} className="hover:bg-gray-50 transition">
																	<td className="px-4 py-2 font-medium text-gray-700">{unit.unitNumber}</td>
																	<td className="px-4 py-2">
																		<span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
																			unit.status === "OCCUPIED" ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
																		}`}>{unit.status}</span>
																	</td>
																	<td className="px-4 py-2 text-gray-600">{tenant?.tenantName ?? <span className="text-gray-400">Vacant</span>}</td>
																	<td className="px-4 py-2 text-right text-gray-700">{KES(Number(unit.rentAmount))}</td>
																	<td className="px-4 py-2 text-right text-gray-700">{totalBilled > 0 ? KES(totalBilled) : <span className="text-gray-400">—</span>}</td>
																	<td className="px-4 py-2 text-right font-semibold text-green-700">{totalPaid > 0 ? KES(totalPaid) : <span className="text-gray-400 font-normal">—</span>}</td>
																	<td className="px-4 py-2 text-right font-semibold">{outstanding > 0 ? <span className="text-red-600">{KES(outstanding)}</span> : <span className="text-gray-400 font-normal">—</span>}</td>
																</tr>
															))}
														</tbody>
														<tfoot className="bg-gray-50 border-t border-gray-100">
															<tr>
																<td colSpan={4} className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase">Totals</td>
																<td className="px-4 py-2 text-right font-bold text-gray-700">{KES(units.reduce((s, u) => s + u.totalBilled, 0))}</td>
																<td className="px-4 py-2 text-right font-bold text-green-700">{KES(units.reduce((s, u) => s + u.totalPaid, 0))}</td>
																<td className="px-4 py-2 text-right font-bold text-red-600">{KES(units.reduce((s, u) => s + u.outstanding, 0))}</td>
															</tr>
														</tfoot>
													</table>
												</div>
											)}
										</div>

									<div className="px-6 pt-5 pb-5 space-y-5">
										{/* Expenses */}
										<div>
											<p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-3">Expenses</p>
											{propExpenses.length === 0 && mgmtFee === 0 ? (
												<p className="text-sm text-gray-400">No expenses recorded.</p>
											) : (
												<div className="overflow-x-auto rounded-lg border border-gray-100">
													<table className="w-full text-sm">
														<thead className="bg-gray-50 text-gray-500 uppercase text-xs">
															<tr>
																<th className="px-4 py-2 text-left">Date</th>
																<th className="px-4 py-2 text-left">Title</th>
																<th className="px-4 py-2 text-left">Category</th>
																<th className="px-4 py-2 text-left">Recorded By</th>
																<th className="px-4 py-2 text-right">Amount</th>
															</tr>
														</thead>
														<tbody className="divide-y divide-gray-50">
															{propExpenses.map((exp) => (
																<tr key={exp.id} className="hover:bg-gray-50 transition">
																	<td className="px-4 py-2 text-gray-400 text-xs whitespace-nowrap">{new Date(exp.expenseDate).toLocaleDateString()}</td>
																	<td className="px-4 py-2 font-medium text-gray-700">
																		{exp.title}
																		{exp.description && <p className="text-xs text-gray-400">{exp.description}</p>}
																	</td>
																	<td className="px-4 py-2">
																		<span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${CATEGORY_COLORS[exp.category] ?? "bg-gray-100 text-gray-600"}`}>
																			{exp.category.charAt(0) + exp.category.slice(1).toLowerCase().replace(/_/g, " ")}
																		</span>
																	</td>
																	<td className="px-4 py-2 text-gray-500 text-xs">{exp.recordedBy?.fullName ?? "—"}</td>
																	<td className="px-4 py-2 text-right font-semibold text-red-600">{KES(Number(exp.amount))}</td>
																</tr>
															))}
															{mgmtFee > 0 && (
																<tr className="bg-amber-50">
																	<td className="px-4 py-2 text-gray-400 text-xs">Calculated</td>
																	<td className="px-4 py-2 font-medium text-amber-700">Management Fee</td>
																	<td className="px-4 py-2">
																		<span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">{feeRate}% of revenue</span>
																	</td>
																	<td className="px-4 py-2 text-xs text-gray-400">Calculated</td>
																	<td className="px-4 py-2 text-right font-semibold text-amber-600">{KES(mgmtFee)}</td>
																</tr>
															)}
														</tbody>
														<tfoot className="bg-gray-50 border-t border-gray-100">
															<tr>
																<td colSpan={4} className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase">Total Deductions</td>
																<td className="px-4 py-2 text-right font-bold text-red-600">{KES(totalDeductions)}</td>
															</tr>
														</tfoot>
													</table>
												</div>
											)}
										</div>

										{/* Property financial summary */}
										<div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
											{[
												{ label: "Total Revenue", value: KES(totalRevenue), color: "bg-indigo-50 text-indigo-700" },
												{ label: "Expenses", value: KES(expenseTotal), color: "bg-red-50 text-red-700" },
												{ label: `Mgmt Fee (${feeRate}%)`, value: KES(mgmtFee), color: "bg-amber-50 text-amber-700" },
												{ label: "Net Revenue", value: `${net < 0 ? "−" : ""}${KES(Math.abs(net))}`, color: net >= 0 ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700" },
											].map((c) => (
												<div key={c.label} className={`rounded-lg p-3 ${c.color}`}>
													<p className="text-xs uppercase tracking-wide opacity-70 mb-0.5">{c.label}</p>
													<p className="font-bold text-base">{c.value}</p>
												</div>
											))}
										</div>
									</div>									</div>								</div>
							))
						)}

						{/* Portfolio net summary (only when multiple properties) */}
						{propertyData.length > 1 && (
							<div className="bg-gray-800 text-white rounded-xl p-5 flex flex-wrap gap-6 items-center justify-between">
								<p className="font-semibold text-lg">Portfolio Summary</p>
								<div className="flex flex-wrap gap-6 text-sm">
									{[
										{ label: "Total Revenue", value: KES(portfolioRevenue), color: "text-indigo-300" },
										{ label: "Total Expenses", value: KES(portfolioExpenses + portfolioMgmtFee), color: "text-red-400" },
										{ label: "Mgmt Fees", value: KES(portfolioMgmtFee), color: "text-amber-300" },
										{ label: "Net Income", value: KES(portfolioNet), color: portfolioNet >= 0 ? "text-green-400" : "text-red-400" },
									].map((c) => (
										<div key={c.label}>
											<p className="opacity-60 text-xs uppercase">{c.label}</p>
											<p className={`font-bold ${c.color}`}>{c.value}</p>
										</div>
									))}
								</div>
							</div>
						)}
					</>
				)}
			</main>
		</div>
	);
}
