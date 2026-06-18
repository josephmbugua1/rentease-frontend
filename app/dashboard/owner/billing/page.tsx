"use client";

import axios from "axios";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Badge from "@/components/ui/Badge";
import { useAuth } from "@/context/AuthContext";
import { billingApi, leaseApi, propertyApi } from "@/lib/services";
import type { Invoice, InvoiceStatus, Payment, PaymentStatus, Property, TenantAssignmentSummary } from "@/types";

const KES = (v: number) =>
	`KES ${v.toLocaleString("en-KE", { minimumFractionDigits: 2 })}`;

const parseAmount = (v: string) => {
	const n = Number(v);
	return Number.isFinite(n) && n >= 0 ? n : 0;
};

const extractApiError = (error: unknown, fallback: string) => {
	if (axios.isAxiosError(error)) {
		return (error.response?.data as { message?: string } | undefined)?.message ?? fallback;
	}
	return fallback;
};

const invoiceBadge = (s: InvoiceStatus) =>
	s === "PAID" ? "green" : s === "OVERDUE" ? "red" : "yellow";

const paymentBadge = (s: PaymentStatus) =>
	s === "SUCCESS" ? "green" : s === "FAILED" ? "red" : "yellow";

const PAYMENT_METHODS = ["CASH", "BANK_TRANSFER", "CARD", "MPESA"] as const;

export default function OwnerBillingPage() {
	const { user, isReady } = useAuth();
	const router = useRouter();

	const [assignments, setAssignments] = useState<TenantAssignmentSummary[]>([]);
	const [properties, setProperties] = useState<Property[]>([]);
	const [invoices, setInvoices] = useState<Invoice[]>([]);
	const [payments, setPayments] = useState<Payment[]>([]);
	const [loading, setLoading] = useState(true);

	// Invoice creation form
	const [invoiceForm, setInvoiceForm] = useState({
		tenantId: "",
		dueDate: "",
		rentAmount: "0",
		garbageCharge: "0",
		waterCharge: "0",
		internetCharge: "0",
		serviceCharge: "0",
		deposit: "0",
	});
	const [meter, setMeter] = useState({ unitCost: "", initialReading: "", currentReading: "" });
	const [invoiceLoading, setInvoiceLoading] = useState(false);
	const [invoiceError, setInvoiceError] = useState("");
	const [invoiceSuccess, setInvoiceSuccess] = useState("");

	// Payment recording form
	const [payForm, setPayForm] = useState({
		invoiceId: "",
		amount: "",
		method: "CASH" as string,
	});
	const [payLoading, setPayLoading] = useState(false);
	const [payError, setPayError] = useState("");
	const [paySuccess, setPaySuccess] = useState("");

	// Active tab
	const [tab, setTab] = useState<"invoices" | "payments" | "create-invoice" | "record-payment">("invoices");

	useEffect(() => {
		if (isReady && user && user.role !== "OWNER") {
			router.replace("/auth/login");
		}
	}, [isReady, user, router]);

	const fetchData = useCallback(async () => {
		if (!user) return;
		setLoading(true);
		try {
			const [assignRes, propRes, invRes, payRes] = await Promise.all([
				leaseApi.tenantAssignments(),
				propertyApi.list(),
				billingApi.listInvoices(),
				billingApi.listPayments(),
			]);
			if (assignRes.success) setAssignments(assignRes.data);
			if (propRes.success) setProperties(propRes.data.filter((p) => p.owner?.id === user.id));
			if (invRes.success) setInvoices(invRes.data);
			if (payRes.success) setPayments(payRes.data);
		} finally {
			setLoading(false);
		}
	}, [user]);

	useEffect(() => { fetchData(); }, [fetchData]);

	// Only tenants in owner's properties
	const ownerPropertyIds = useMemo(() => new Set(properties.map((p) => p.id)), [properties]);

	const ownerAssignments = useMemo(
		() => assignments.filter(
			(a) => a.assignmentStatus === "ASSIGNED" &&
			a.leaseId !== null &&
			// propertyName match as a fallback since we don't have propertyId in TenantAssignmentSummary directly
			properties.some((p) => p.name === a.propertyName)
		),
		[assignments, properties]
	);

	const selectedAssignment = useMemo(
		() => ownerAssignments.find((a) => String(a.tenantId) === invoiceForm.tenantId) ?? null,
		[ownerAssignments, invoiceForm.tenantId]
	);

	// Only invoices for owner's properties
	const ownerInvoices = useMemo(
		() => invoices.filter((inv) => ownerPropertyIds.has(inv.lease?.unit?.property?.id ?? -1)),
		[invoices, ownerPropertyIds]
	);

	// Only payments for owner's properties
	const ownerPayments = useMemo(
		() => payments.filter((p) => ownerPropertyIds.has(p.invoice?.lease?.unit?.property?.id ?? -1)),
		[payments, ownerPropertyIds]
	);

	// Pending invoices available for payment recording
	const pendingInvoices = useMemo(
		() => ownerInvoices.filter((inv) => inv.status === "PENDING" || inv.status === "OVERDUE"),
		[ownerInvoices]
	);

	const selectedInvoice = useMemo(
		() => ownerInvoices.find((inv) => String(inv.id) === payForm.invoiceId) ?? null,
		[ownerInvoices, payForm.invoiceId]
	);

	const remainingOnSelected = selectedInvoice
		? Math.max(0, Number(selectedInvoice.amount) - Number(selectedInvoice.paidAmount ?? 0))
		: 0;

	// Meter calculator
	const meterUnits = (() => {
		const init = parseFloat(meter.initialReading);
		const curr = parseFloat(meter.currentReading);
		return !isNaN(init) && !isNaN(curr) ? curr - init : null;
	})();
	const meterCost = (() => {
		const uc = parseFloat(meter.unitCost);
		return meterUnits !== null && !isNaN(uc) && uc >= 0 && meterUnits >= 0 ? meterUnits * uc : null;
	})();
	useEffect(() => {
		if (meterCost !== null) setInvoiceForm((f) => ({ ...f, waterCharge: String(meterCost) }));
	}, [meterCost]);

	const invoiceTotal =
		parseAmount(invoiceForm.rentAmount) + parseAmount(invoiceForm.garbageCharge) +
		parseAmount(invoiceForm.waterCharge) + parseAmount(invoiceForm.internetCharge) +
		parseAmount(invoiceForm.serviceCharge) + parseAmount(invoiceForm.deposit);

	async function handleCreateInvoice(e: React.FormEvent) {
		e.preventDefault();
		if (!selectedAssignment?.leaseId) { setInvoiceError("Select a tenant."); return; }
		setInvoiceError(""); setInvoiceSuccess(""); setInvoiceLoading(true);
		try {
			const res = await billingApi.createInvoice({
				leaseId: selectedAssignment.leaseId,
				dueDate: invoiceForm.dueDate,
				rentAmount: parseAmount(invoiceForm.rentAmount),
				garbageCharge: parseAmount(invoiceForm.garbageCharge),
				waterCharge: parseAmount(invoiceForm.waterCharge),
				internetCharge: parseAmount(invoiceForm.internetCharge),
				serviceCharge: parseAmount(invoiceForm.serviceCharge),
				deposit: parseAmount(invoiceForm.deposit),
			});
			if (res.success) {
				setInvoiceSuccess("Invoice created successfully.");
				setInvoiceForm((f) => ({ ...f, dueDate: "", garbageCharge: "0", waterCharge: "0", internetCharge: "0", serviceCharge: "0", deposit: "0" }));
				setMeter({ unitCost: "", initialReading: "", currentReading: "" });
				fetchData();
			} else {
				setInvoiceError(res.message || "Failed to create invoice.");
			}
		} catch (err) {
			setInvoiceError(extractApiError(err, "Failed to create invoice."));
		} finally {
			setInvoiceLoading(false);
		}
	}

	async function handleRecordPayment(e: React.FormEvent) {
		e.preventDefault();
		if (!selectedInvoice || !user) return;
		setPayError(""); setPaySuccess(""); setPayLoading(true);
		const amount = parseFloat(payForm.amount);
		if (!amount || amount <= 0) { setPayError("Enter a valid amount."); setPayLoading(false); return; }
		if (amount > remainingOnSelected) { setPayError(`Amount exceeds remaining balance of ${KES(remainingOnSelected)}.`); setPayLoading(false); return; }
		try {
			const res = await billingApi.recordPayment({
				invoiceId: selectedInvoice.id,
				tenantId: selectedInvoice.lease.tenant.id,
				amount,
				method: payForm.method,
			});
			if (res.success) {
				setPaySuccess("Payment recorded successfully.");
				setPayForm({ invoiceId: "", amount: "", method: "CASH" });
				fetchData();
			} else {
				setPayError(res.message || "Failed to record payment.");
			}
		} catch (err) {
			setPayError(extractApiError(err, "Failed to record payment."));
		} finally {
			setPayLoading(false);
		}
	}

	if (!isReady || !user) return null;

	const tabClass = (t: typeof tab) =>
		`px-4 py-2 text-sm font-medium rounded-lg transition ${tab === t ? "bg-indigo-600 text-white" : "text-gray-600 hover:bg-gray-100"}`;

	return (
		<div className="flex flex-col flex-1 overflow-y-auto">
			<Navbar title="Billing" />
			<main className="flex-1 p-6 space-y-6">

				{/* ── Summary cards ── */}
				<div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
					<div className="rounded-xl border bg-indigo-50 border-indigo-100 p-4 shadow-sm">
						<p className="text-xs uppercase tracking-wide text-indigo-500 mb-1">Total Invoices</p>
						<p className="text-xl font-bold text-indigo-700">{loading ? "…" : ownerInvoices.length}</p>
					</div>
					<div className="rounded-xl border bg-emerald-50 border-emerald-100 p-4 shadow-sm">
						<p className="text-xs uppercase tracking-wide text-emerald-500 mb-1">Paid</p>
						<p className="text-xl font-bold text-emerald-700">{loading ? "…" : ownerInvoices.filter((i) => i.status === "PAID").length}</p>
					</div>
					<div className="rounded-xl border bg-amber-50 border-amber-100 p-4 shadow-sm">
						<p className="text-xs uppercase tracking-wide text-amber-500 mb-1">Pending</p>
						<p className="text-xl font-bold text-amber-700">{loading ? "…" : ownerInvoices.filter((i) => i.status === "PENDING").length}</p>
					</div>
					<div className="rounded-xl border bg-rose-50 border-rose-100 p-4 shadow-sm">
						<p className="text-xs uppercase tracking-wide text-rose-500 mb-1">Overdue</p>
						<p className="text-xl font-bold text-rose-700">{loading ? "…" : ownerInvoices.filter((i) => i.status === "OVERDUE").length}</p>
					</div>
				</div>

				{/* ── Tabs ── */}
				<div className="flex gap-2 flex-wrap">
					<button className={tabClass("invoices")} onClick={() => setTab("invoices")}>Invoices</button>
					<button className={tabClass("payments")} onClick={() => setTab("payments")}>Payments</button>
					<button className={tabClass("create-invoice")} onClick={() => setTab("create-invoice")}>+ Create Invoice</button>
					<button className={tabClass("record-payment")} onClick={() => setTab("record-payment")}>+ Record Payment</button>
				</div>

				{/* ── Invoices tab ── */}
				{tab === "invoices" && (
					<div className="bg-white rounded-xl border border-gray-100 shadow-sm">
						<div className="px-6 py-4 border-b border-gray-50 font-semibold text-gray-700">Invoices</div>
						{loading ? <p className="p-6 text-gray-400">Loading…</p> : ownerInvoices.length === 0 ? (
							<p className="p-6 text-gray-400">No invoices found for your properties.</p>
						) : (
							<div className="overflow-x-auto">
								<table className="w-full text-sm">
									<thead className="bg-gray-50 text-gray-500 uppercase text-xs">
										<tr>
											<th className="px-5 py-3 text-left">ID</th>
											<th className="px-5 py-3 text-left">Tenant</th>
											<th className="px-5 py-3 text-left">Property / Unit</th>
											<th className="px-5 py-3 text-left">Total</th>
											<th className="px-5 py-3 text-left">Paid</th>
											<th className="px-5 py-3 text-left">Remaining</th>
											<th className="px-5 py-3 text-left">Due Date</th>
											<th className="px-5 py-3 text-left">Status</th>
										</tr>
									</thead>
									<tbody className="divide-y divide-gray-50">
										{ownerInvoices
											.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
											.map((inv) => {
												const remaining = Math.max(0, Number(inv.amount) - Number(inv.paidAmount ?? 0));
												return (
													<tr key={inv.id} className="hover:bg-gray-50 transition">
														<td className="px-5 py-3 text-gray-500 text-xs">INV-{inv.id}</td>
														<td className="px-5 py-3 font-medium text-gray-700">{inv.lease?.tenant?.fullName ?? "—"}</td>
														<td className="px-5 py-3 text-gray-500 text-xs">
															{inv.lease?.unit?.property?.name ?? "—"} / {inv.lease?.unit?.unitNumber ?? "—"}
														</td>
														<td className="px-5 py-3 text-gray-700">{KES(Number(inv.amount))}</td>
														<td className="px-5 py-3 text-emerald-700">{KES(Number(inv.paidAmount ?? 0))}</td>
														<td className="px-5 py-3 font-semibold text-amber-700">{KES(remaining)}</td>
														<td className="px-5 py-3 text-gray-500 text-xs whitespace-nowrap">{new Date(inv.dueDate).toLocaleDateString()}</td>
														<td className="px-5 py-3">
															<Badge label={inv.status} variant={invoiceBadge(inv.status)} />
														</td>
													</tr>
												);
											})}
									</tbody>
								</table>
							</div>
						)}
					</div>
				)}

				{/* ── Payments tab ── */}
				{tab === "payments" && (
					<div className="bg-white rounded-xl border border-gray-100 shadow-sm">
						<div className="px-6 py-4 border-b border-gray-50 font-semibold text-gray-700">Payments</div>
						{loading ? <p className="p-6 text-gray-400">Loading…</p> : ownerPayments.length === 0 ? (
							<p className="p-6 text-gray-400">No payments recorded yet.</p>
						) : (
							<div className="overflow-x-auto">
								<table className="w-full text-sm">
									<thead className="bg-gray-50 text-gray-500 uppercase text-xs">
										<tr>
											<th className="px-5 py-3 text-left">Date</th>
											<th className="px-5 py-3 text-left">Tenant</th>
											<th className="px-5 py-3 text-left">Property / Unit</th>
											<th className="px-5 py-3 text-left">Amount</th>
											<th className="px-5 py-3 text-left">Method</th>
											<th className="px-5 py-3 text-left">Reference</th>
											<th className="px-5 py-3 text-left">Status</th>
										</tr>
									</thead>
									<tbody className="divide-y divide-gray-50">
										{ownerPayments
											.sort((a, b) => new Date(b.paidAt ?? b.createdAt).getTime() - new Date(a.paidAt ?? a.createdAt).getTime())
											.map((p) => (
												<tr key={p.id} className="hover:bg-gray-50 transition">
													<td className="px-5 py-3 text-gray-500 text-xs whitespace-nowrap">
														{new Date(p.paidAt ?? p.createdAt).toLocaleDateString()}
													</td>
													<td className="px-5 py-3 font-medium text-gray-700">{p.tenant?.fullName ?? "—"}</td>
													<td className="px-5 py-3 text-gray-500 text-xs">
														{p.invoice?.lease?.unit?.property?.name ?? "—"} / {p.invoice?.lease?.unit?.unitNumber ?? "—"}
													</td>
													<td className="px-5 py-3 font-semibold text-emerald-700">{KES(Number(p.amount))}</td>
													<td className="px-5 py-3 text-gray-500 text-xs">{p.method}</td>
													<td className="px-5 py-3 text-gray-400 text-xs">{p.reference}</td>
													<td className="px-5 py-3">
														<Badge label={p.status} variant={paymentBadge(p.status)} />
													</td>
												</tr>
											))}
									</tbody>
								</table>
							</div>
						)}
					</div>
				)}

				{/* ── Create Invoice tab ── */}
				{tab === "create-invoice" && (
					<div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
						<h3 className="font-semibold text-gray-800 mb-4">Create Invoice for Tenant</h3>
						{loading ? <p className="text-gray-400">Loading…</p> : ownerAssignments.length === 0 ? (
							<p className="text-gray-400">No tenants currently assigned to your properties.</p>
						) : (
							<form onSubmit={handleCreateInvoice} className="space-y-4 max-w-xl">
								<div>
									<label className="block text-sm font-medium text-gray-700 mb-1">Tenant</label>
									<select
										required
										value={invoiceForm.tenantId}
										onChange={(e) => {
											const a = ownerAssignments.find((a) => String(a.tenantId) === e.target.value);
											setInvoiceForm((f) => ({
												...f,
												tenantId: e.target.value,
												rentAmount: a?.rentAmount != null ? String(a.rentAmount) : f.rentAmount,
											}));
										}}
										className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
									>
										<option value="">Select tenant</option>
										{ownerAssignments.map((a) => (
											<option key={a.tenantId} value={a.tenantId}>
												{a.tenantName} — {a.propertyName} / {a.unitNumber}
											</option>
										))}
									</select>
								</div>

								<div>
									<label className="block text-sm font-medium text-gray-700 mb-1">Due Date</label>
									<input
										required type="date"
										value={invoiceForm.dueDate}
										onChange={(e) => setInvoiceForm((f) => ({ ...f, dueDate: e.target.value }))}
										className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
									/>
								</div>

								{/* Meter calculator */}
								<div className="rounded-lg border border-gray-200 bg-gray-50 p-4 space-y-3">
									<p className="text-sm font-semibold text-gray-700">Meter Reading Calculator (Water / Electricity)</p>
									<div className="grid grid-cols-3 gap-3">
										{[
											{ label: "Cost per Unit (KES)", key: "unitCost", placeholder: "e.g. 25" },
											{ label: "Initial Reading", key: "initialReading", placeholder: "e.g. 1200" },
											{ label: "Current Reading", key: "currentReading", placeholder: "e.g. 1350" },
										].map(({ label, key, placeholder }) => (
											<div key={key}>
												<label className="block text-xs font-medium text-gray-600 mb-1">{label}</label>
												<input
													type="number" min="0" step="0.01" placeholder={placeholder}
													value={meter[key as keyof typeof meter]}
													onChange={(e) => setMeter((m) => ({ ...m, [key]: e.target.value }))}
													className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
												/>
											</div>
										))}
									</div>
									{meterUnits !== null && meterUnits < 0 && (
										<p className="text-xs text-red-500">Current reading must be higher than initial.</p>
									)}
									{meterCost !== null && meterUnits !== null && meterUnits >= 0 && (
										<p className="text-xs text-indigo-700">
											Units used: <strong>{meterUnits.toFixed(2)}</strong> → Cost: <strong>{KES(meterCost)}</strong> (auto-filled into Water)
										</p>
									)}
								</div>

								<div className="grid grid-cols-2 gap-3">
									{[
										{ label: "Rent (KES)", key: "rentAmount", required: true },
										{ label: "Garbage (KES)", key: "garbageCharge" },
										{ label: "Water (KES)", key: "waterCharge" },
										{ label: "Internet (KES)", key: "internetCharge" },
										{ label: "Service Charge (KES)", key: "serviceCharge" },
										{ label: "Deposit (KES)", key: "deposit" },
									].map(({ label, key, required }) => (
										<div key={key}>
											<label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
											<input
												type="number" min="0" step="0.01"
												required={required}
												value={invoiceForm[key as keyof typeof invoiceForm]}
												onChange={(e) => setInvoiceForm((f) => ({ ...f, [key]: e.target.value }))}
												className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
											/>
										</div>
									))}
								</div>

								<div className="rounded-lg border border-indigo-100 bg-indigo-50 p-3">
									<p className="text-xs uppercase tracking-wide text-indigo-600 mb-1">Invoice Total</p>
									<p className="text-lg font-bold text-indigo-900">{KES(invoiceTotal)}</p>
								</div>

								{invoiceError && <p className="text-red-500 text-sm">{invoiceError}</p>}
								{invoiceSuccess && <p className="text-emerald-600 text-sm">{invoiceSuccess}</p>}

								<button
									type="submit"
									disabled={invoiceLoading}
									className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg py-2.5 transition disabled:opacity-60"
								>
									{invoiceLoading ? "Creating…" : "Create Invoice"}
								</button>
							</form>
						)}
					</div>
				)}

				{/* ── Record Payment tab ── */}
				{tab === "record-payment" && (
					<div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
						<h3 className="font-semibold text-gray-800 mb-4">Record Payment</h3>
						{loading ? <p className="text-gray-400">Loading…</p> : pendingInvoices.length === 0 ? (
							<p className="text-gray-400">No pending or overdue invoices for your properties.</p>
						) : (
							<form onSubmit={handleRecordPayment} className="space-y-4 max-w-xl">
								<div>
									<label className="block text-sm font-medium text-gray-700 mb-1">Invoice</label>
									<select
										required
										value={payForm.invoiceId}
										onChange={(e) => {
											const inv = pendingInvoices.find((i) => String(i.id) === e.target.value);
											const remaining = inv ? Math.max(0, Number(inv.amount) - Number(inv.paidAmount ?? 0)) : 0;
											setPayForm((f) => ({ ...f, invoiceId: e.target.value, amount: remaining > 0 ? String(remaining) : "" }));
										}}
										className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
									>
										<option value="">Select invoice</option>
										{pendingInvoices.map((inv) => {
											const remaining = Math.max(0, Number(inv.amount) - Number(inv.paidAmount ?? 0));
											return (
												<option key={inv.id} value={inv.id}>
													INV-{inv.id} — {inv.lease?.tenant?.fullName} ({inv.lease?.unit?.property?.name} / {inv.lease?.unit?.unitNumber}) — {KES(remaining)} remaining [{inv.status}]
												</option>
											);
										})}
									</select>
								</div>

								{selectedInvoice && (
									<div className="rounded-lg bg-gray-50 border border-gray-200 p-3 text-xs text-gray-600 space-y-1">
										<p>Invoice total: <strong>{KES(Number(selectedInvoice.amount))}</strong></p>
										<p>Already paid: <strong className="text-emerald-700">{KES(Number(selectedInvoice.paidAmount ?? 0))}</strong></p>
										<p>Remaining: <strong className="text-amber-700">{KES(remainingOnSelected)}</strong></p>
										<p>Due: <strong>{new Date(selectedInvoice.dueDate).toLocaleDateString()}</strong></p>
									</div>
								)}

								<div>
									<label className="block text-sm font-medium text-gray-700 mb-1">Amount (KES)</label>
									<input
										required type="number" min="0.01" step="0.01"
										value={payForm.amount}
										onChange={(e) => setPayForm((f) => ({ ...f, amount: e.target.value }))}
										className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
									/>
								</div>

								<div>
									<label className="block text-sm font-medium text-gray-700 mb-1">Payment Method</label>
									<select
										value={payForm.method}
										onChange={(e) => setPayForm((f) => ({ ...f, method: e.target.value }))}
										className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
									>
										{PAYMENT_METHODS.map((m) => (
											<option key={m} value={m}>{m.replace("_", " ")}</option>
										))}
									</select>
								</div>

								{payError && <p className="text-red-500 text-sm">{payError}</p>}
								{paySuccess && <p className="text-emerald-600 text-sm">{paySuccess}</p>}

								<button
									type="submit"
									disabled={payLoading || !payForm.invoiceId}
									className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg py-2.5 transition disabled:opacity-60"
								>
									{payLoading ? "Recording…" : "Record Payment"}
								</button>
							</form>
						)}
					</div>
				)}

			</main>
		</div>
	);
}
