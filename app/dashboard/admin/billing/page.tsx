"use client";

import axios from "axios";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import { useAuth } from "@/context/AuthContext";
import { billingApi, leaseApi } from "@/lib/services";
import type { TenantAssignmentSummary, Payment } from "@/types";
import BillAssignmentForm from "./BillAssignmentForm";
import AssignedTenantsTable from "./AssignedTenantsTable";
import TenantPaymentModal from "./TenantPaymentModal";

const KES = (v: number) =>
	`KES ${v.toLocaleString("en-KE", { minimumFractionDigits: 2 })}`;

const parseAmount = (value: string) => {
	const parsed = Number(value);
	return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
};

const extractApiError = (error: unknown, fallback: string) => {
	if (axios.isAxiosError(error)) {
		return (
			(error.response?.data as { message?: string } | undefined)?.message ??
			fallback
		);
	}
	return fallback;
};

export default function AdminBillingPage() {
	const { user, isReady } = useAuth();
	const router = useRouter();
	const [assignments, setAssignments] = useState<TenantAssignmentSummary[]>([]);
	const [loading, setLoading] = useState(true);
	const [formLoading, setFormLoading] = useState(false);
	const [error, setError] = useState("");
	const [success, setSuccess] = useState("");

	// Tenant payment history modal
	const [selectedTenant, setSelectedTenant] = useState<TenantAssignmentSummary | null>(null);
	const [tenantPayments, setTenantPayments] = useState<Payment[]>([]);
	const [paymentsLoading, setPaymentsLoading] = useState(false);

	const openTenantPayments = async (assignment: TenantAssignmentSummary) => {
		setSelectedTenant(assignment);
		setTenantPayments([]);
		setPaymentsLoading(true);
		try {
			const res = await billingApi.tenantPayments(assignment.tenantId);
			if (res.success) setTenantPayments(res.data);
		} catch {
			// silent â€” modal shows empty state
		} finally {
			setPaymentsLoading(false);
		}
	};

	useEffect(() => {
		if (isReady && user && user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
			router.replace("/auth/login");
		}
	}, [isReady, user, router]);

	const [form, setForm] = useState({
		tenantId: "",
		dueDate: "",
		rentAmount: "0",
		garbageCharge: "0",
		waterCharge: "0",
		internetCharge: "0",
		serviceCharge: "0",
		deposit: "0",
	});

	const [meter, setMeter] = useState({
		unitCost: "",
		initialReading: "",
		currentReading: "",
	});

	const meterUnits = (() => {
		const init = parseFloat(meter.initialReading);
		const curr = parseFloat(meter.currentReading);
		if (!isNaN(init) && !isNaN(curr)) return curr - init;
		return null;
	})();

	const meterCost = (() => {
		const uc = parseFloat(meter.unitCost);
		if (meterUnits !== null && !isNaN(uc) && uc >= 0 && meterUnits >= 0)
			return meterUnits * uc;
		return null;
	})();

	useEffect(() => {
		if (meterCost !== null) {
			setForm((prev) => ({ ...prev, waterCharge: String(meterCost) }));
		}
	}, [meterCost]);

	const assignedTenants = useMemo(
		() => assignments.filter((a) => a.assignmentStatus === "ASSIGNED" && a.leaseId !== null),
		[assignments],
	);

	const selectedAssignment = useMemo(
		() => assignedTenants.find((a) => String(a.tenantId) === form.tenantId) ?? null,
		[assignedTenants, form.tenantId],
	);

	const totalAmount =
		parseAmount(form.rentAmount) +
		parseAmount(form.garbageCharge) +
		parseAmount(form.waterCharge) +
		parseAmount(form.internetCharge) +
		parseAmount(form.serviceCharge) +
		parseAmount(form.deposit);

	const fetchAssignments = useCallback(async () => {
		setLoading(true);
		setError("");
		const adminId = (user?.role === "ADMIN" || user?.role === "SUPER_ADMIN") ? user.id : undefined;
		try {
			const res = await leaseApi.tenantAssignments(adminId);
			if (res.success) {
				setAssignments(res.data);
			}
		} catch (err) {
			setError(extractApiError(err, "Failed to load tenant assignments."));
		} finally {
			setLoading(false);
		}
	}, [user]);

	useEffect(() => {
		fetchAssignments();
	}, [fetchAssignments]);

	const handleTenantChange = (tenantId: string) => {
		const assignment = assignedTenants.find((a) => String(a.tenantId) === tenantId) ?? null;
		setForm((prev) => ({
			...prev,
			tenantId,
			rentAmount: assignment?.rentAmount != null ? String(assignment.rentAmount) : prev.rentAmount,
		}));
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setSuccess("");
		setError("");

		if (!selectedAssignment?.leaseId) {
			setError("Please select an assigned tenant.");
			return;
		}

		setFormLoading(true);
		try {
			await billingApi.createInvoice({
				leaseId: selectedAssignment.leaseId,
				dueDate: form.dueDate,
				rentAmount: parseAmount(form.rentAmount),
				garbageCharge: parseAmount(form.garbageCharge),
				waterCharge: parseAmount(form.waterCharge),
				internetCharge: parseAmount(form.internetCharge),
				serviceCharge: parseAmount(form.serviceCharge),
				deposit: parseAmount(form.deposit),
			});

			setSuccess("Invoice assigned successfully.");
			setForm((prev) => ({
				...prev,
				dueDate: "",
				garbageCharge: "0",
				waterCharge: "0",
				internetCharge: "0",
				serviceCharge: "0",
				deposit: "0",
			}));
		} catch (err) {
			setError(extractApiError(err, "Failed to assign invoice."));
		} finally {
			setFormLoading(false);
		}
	};

	return (
		<div className="flex flex-col flex-1 overflow-y-auto">
			<Navbar title="Billing" />
			<main className="flex-1 p-6 space-y-6">
				<div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
					<h2 className="font-semibold text-gray-700 mb-4">Assign Bills To Tenant</h2>
					{loading ? (
						<p className="text-gray-400">Loading tenants...</p>
					) : (
						<BillAssignmentForm
							assignedTenants={assignedTenants}
							form={form}
							meter={meter}
							meterUnits={meterUnits}
							meterCost={meterCost}
							totalAmount={totalAmount}
							loading={formLoading}
							error={error}
							success={success}
							onTenantChange={handleTenantChange}
							onFormChange={(field, value) => setForm((prev) => ({ ...prev, [field]: value }))}
							onMeterChange={(field, value) => setMeter((prev) => ({ ...prev, [field]: value }))}
							onSubmit={handleSubmit}
						/>
					)}
				</div>

				<div className="bg-white rounded-xl shadow-sm border border-gray-100">
					<div className="px-6 py-4 border-b border-gray-100 font-semibold text-gray-700">
						Assigned Tenants
					</div>
					{loading ? (
						<p className="p-6 text-gray-400">Loading...</p>
					) : (
						<AssignedTenantsTable
							assignedTenants={assignedTenants}
							onViewPayments={openTenantPayments}
						/>
					)}
				</div>
			</main>

			{selectedTenant && (
				<TenantPaymentModal
					tenant={selectedTenant}
					payments={tenantPayments}
					loading={paymentsLoading}
					onClose={() => setSelectedTenant(null)}
				/>
			)}
		</div>
	);
}

