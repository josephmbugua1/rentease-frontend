"use client";

import axios from "axios";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { propertyApi, leaseApi, billingApi, maintenanceApi, unitApi, userApi } from "@/lib/services";
import type {
  Property,
  PropertyUnitSummary,
  TenantAssignmentSummary,
  Unit,
  User,
  MaintenanceRequest,
  MaintenanceStatus,
} from "@/types";
import AgentDashboardView, {
  InvoiceFormState,
  LeaseFormState,
  TenantFormState,
  UnitFormState,
} from "./components/AgentDashboardView";

const extractApiError = (error: unknown, fallback: string) => {
  if (axios.isAxiosError(error)) {
    return (
      (error.response?.data as { message?: string } | undefined)?.message ??
      fallback
    );
  }
  return fallback;
};

const updateBrowserMaintenanceBadge = (title: string, count: number) => {
  document.title = count > 0 ? `(${count}) ${title}` : title;

  const badgeNavigator = navigator as Navigator & {
    setAppBadge?: (count?: number) => Promise<void>;
    clearAppBadge?: () => Promise<void>;
  };

  if (count > 0) {
    badgeNavigator.setAppBadge?.(count).catch(() => undefined);
    return;
  }

  badgeNavigator.clearAppBadge?.().catch(() => undefined);
};

export default function AgentDashboard() {
  const { user, isReady } = useAuth();
  const router = useRouter();
  const initialMaintenanceLoadRef = useRef(true);

  useEffect(() => {
    if (isReady && user && user.role !== "AGENT" && user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
      router.replace(user.role === "TENANT" ? "/dashboard/tenant" : "/dashboard/owner");
    }
  }, [isReady, user, router]);

  const [properties, setProperties] = useState<Property[]>([]);
  const [owners, setOwners] = useState<User[]>([]);
  const [agents, setAgents] = useState<User[]>([]);
  const [tenants, setTenants] = useState<User[]>([]);
  const [tenantAssignments, setTenantAssignments] = useState<TenantAssignmentSummary[]>([]);
  const [propertySummaries, setPropertySummaries] = useState<PropertyUnitSummary[]>([]);
  const [availableUnits, setAvailableUnits] = useState<Unit[]>([]);
  const [maintenance, setMaintenance] = useState<MaintenanceRequest[]>([]);
  const [loading, setLoading] = useState(true);

  const [expandedPropId, setExpandedPropId] = useState<number | null>(null);
  const [units, setUnits] = useState<Unit[]>([]);
  const [unitsLoading, setUnitsLoading] = useState(false);

  const [showUnitModal, setShowUnitModal] = useState(false);
  const [showLeaseModal, setShowLeaseModal] = useState(false);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [showTenantModal, setShowTenantModal] = useState(false);

  const initialUnitForm: UnitFormState = {
    mode: "single",
    unitNumber: "",
    unitPrefix: "",
    rangeStart: "",
    rangeEnd: "",
    numberPadding: "0",
    rentAmount: "",
    garbagePrice: "",
    waterUnitRate: "",
    propertyId: "",
  };
  const [unitForm, setUnitForm] = useState<UnitFormState>(initialUnitForm);
  const [leaseForm, setLeaseForm] = useState<LeaseFormState>({ tenantId: "", propertyId: "", unitId: "", startDate: "", endDate: "" });
  const [invoiceForm, setInvoiceForm] = useState<InvoiceFormState>({
    leaseId: "",
    dueDate: "",
    garbageCharge: "0",
    waterCharge: "0",
    internetCharge: "0",
  });

  const initialTenantForm: TenantFormState = { fullName: "", email: "", password: "", phoneNumber: "" };
  const [tenantForm, setTenantForm] = useState<TenantFormState>(initialTenantForm);

  const [formError, setFormError] = useState("");
  const [formLoading, setFormLoading] = useState(false);

  const fetchMaintenance = useCallback(async () => {
    const maintRes = await maintenanceApi.list();
    if (maintRes.success) setMaintenance(maintRes.data);
  }, []);

  const fetchAll = useCallback(async () => {
    if (!user) return;
    const isAdminOpsView = user.role === "ADMIN" || user.role === "SUPER_ADMIN";
    const adminId = (user.role === "ADMIN" || user.role === "SUPER_ADMIN") ? user.id : undefined;
    const agentId = user.id;
    setLoading(true);
    setFormError("");
    try {
      const propertyListPromise = isAdminOpsView
        ? propertyApi.list(adminId)
        : propertyApi.listByAgent(agentId);
      const propertySummaryPromise = isAdminOpsView
        ? propertyApi.summary(adminId)
        : propertyApi.summaryByAgent(agentId);

      const [propRes, summaryRes, ownersRes, agentsRes, tenantsRes, tenantAssignmentsRes, availableUnitsRes] = await Promise.allSettled([
        propertyListPromise,
        propertySummaryPromise,
        userApi.listByRole("OWNER", 0, 500),
        userApi.listByRole("AGENT", 0, 500),
        userApi.listByRole("TENANT", 0, 500),
        leaseApi.tenantAssignments(adminId, isAdminOpsView ? undefined : agentId),
        unitApi.available(),
      ]);

      let agentPropertyIds: Set<number> = new Set();
      if (propRes.status === "fulfilled" && propRes.value.success) {
        setProperties(propRes.value.data);
        agentPropertyIds = new Set(propRes.value.data.map((p) => p.id));
      }
      if (summaryRes.status === "fulfilled" && summaryRes.value.success) setPropertySummaries(summaryRes.value.data);
      if (ownersRes.status === "fulfilled" && ownersRes.value.success) {
        const ownerData = ownersRes.value.data;
        setOwners(Array.isArray(ownerData) ? ownerData : (ownerData?.content ?? []));
      }
      if (agentsRes.status === "fulfilled" && agentsRes.value.success) {
        const agentData = agentsRes.value.data;
        setAgents(Array.isArray(agentData) ? agentData : (agentData?.content ?? []));
      }
      if (tenantsRes.status === "fulfilled" && tenantsRes.value.success) {
        const tenantData = tenantsRes.value.data;
        setTenants(Array.isArray(tenantData) ? tenantData : (tenantData?.content ?? []));
      }
      if (tenantAssignmentsRes.status === "fulfilled" && tenantAssignmentsRes.value.success) {
        const filtered = isAdminOpsView
          ? tenantAssignmentsRes.value.data
          : tenantAssignmentsRes.value.data.filter(
              (a) => a.propertyId != null && agentPropertyIds.has(a.propertyId)
            );
        setTenantAssignments(filtered);
      }
      if (availableUnitsRes.status === "fulfilled" && availableUnitsRes.value.success) {
        const filtered = availableUnitsRes.value.data.filter((u) => u.property?.id != null && agentPropertyIds.has(u.property.id));
        setAvailableUnits(filtered);
      }

      const rejected = [
        propRes,
        summaryRes,
        ownersRes,
        agentsRes,
        tenantsRes,
        tenantAssignmentsRes,
        availableUnitsRes,
      ].find((result) => result.status === "rejected");

      if (rejected?.status === "rejected") {
        setFormError(extractApiError(rejected.reason, "Some dashboard data failed to load. Please try again."));
      }

      await fetchMaintenance();
    } catch (error) {
      setFormError(extractApiError(error, "Failed to load dashboard data."));
    } finally {
      setLoading(false);
    }
  }, [fetchMaintenance, user]);

  const refreshUnitAndAssignmentData = useCallback(async () => {
    if (!user) return;
    const isAdminOpsView = user.role === "ADMIN" || user.role === "SUPER_ADMIN";
    const adminId = (user.role === "ADMIN" || user.role === "SUPER_ADMIN") ? user.id : undefined;
    const agentId = user.id;
    try {
      const propertyListPromise = isAdminOpsView
        ? propertyApi.list(adminId)
        : propertyApi.listByAgent(agentId);
      const propertySummaryPromise = isAdminOpsView
        ? propertyApi.summary(adminId)
        : propertyApi.summaryByAgent(agentId);

      const [propRes, summaryRes, tenantAssignmentsRes, availableUnitsRes] = await Promise.all([
        propertyListPromise,
        propertySummaryPromise,
        leaseApi.tenantAssignments(adminId, isAdminOpsView ? undefined : agentId),
        unitApi.available(),
      ]);

      let agentPropertyIds: Set<number> = new Set();
      if (propRes.success) {
        setProperties(propRes.data);
        agentPropertyIds = new Set(propRes.data.map((p) => p.id));
      }
      if (summaryRes.success) setPropertySummaries(summaryRes.data);
      if (tenantAssignmentsRes.success) {
        setTenantAssignments(
          isAdminOpsView
            ? tenantAssignmentsRes.data
            : tenantAssignmentsRes.data.filter((a) => a.propertyId != null && agentPropertyIds.has(a.propertyId))
        );
      }
      if (availableUnitsRes.success) {
        setAvailableUnits(
          availableUnitsRes.data.filter((u) => u.property?.id != null && agentPropertyIds.has(u.property.id))
        );
      }

      if (expandedPropId !== null) {
        const unitsRes = await propertyApi.listUnits(expandedPropId);
        if (unitsRes.success) setUnits(unitsRes.data);
      }
    } catch {
      // Keep refresh silent to avoid disrupting dashboard interactions.
    }
  }, [expandedPropId, user]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      fetchMaintenance();
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, [fetchMaintenance]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      refreshUnitAndAssignmentData();
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, [refreshUnitAndAssignmentData]);

  const totalUnits = propertySummaries.reduce((sum, summary) => sum + summary.totalUnits, 0);
  const totalVacantUnits = propertySummaries.reduce((sum, summary) => sum + summary.vacantUnits, 0);
  const totalAssignedUnits = propertySummaries.reduce((sum, summary) => sum + summary.assignedUnits, 0);
  const openMaint = maintenance.filter((m) => m.status === "OPEN").length;

  useEffect(() => {
    updateBrowserMaintenanceBadge("Agent Dashboard", openMaint);

    if (initialMaintenanceLoadRef.current) {
      initialMaintenanceLoadRef.current = false;
    }

    return () => {
      updateBrowserMaintenanceBadge("RentEase", 0);
    };
  }, [openMaint]);

  const handleCreateUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setFormLoading(true);
    try {
      const rentAmount = Number(unitForm.rentAmount);
      const garbagePrice = Number(unitForm.garbagePrice || "0");
      const waterUnitRate = Number(unitForm.waterUnitRate || "0");
      const initialWaterReading = 0;
      const propertyId = Number(unitForm.propertyId);

      if (!Number.isFinite(garbagePrice) || garbagePrice < 0) {
        throw new Error("Garbage price is required and must be 0 or greater.");
      }
      if (!Number.isFinite(waterUnitRate) || waterUnitRate < 0) {
        throw new Error("Water rate per unit is required and must be 0 or greater.");
      }

      let unitNumbers: string[] = [];
      if (unitForm.mode === "range") {
        const rangeStart = Number(unitForm.rangeStart);
        const rangeEnd = Number(unitForm.rangeEnd);
        const padding = Math.max(0, Number(unitForm.numberPadding || "0"));

        if (!Number.isInteger(rangeStart) || !Number.isInteger(rangeEnd)) {
          throw new Error("Range start and end must be whole numbers.");
        }
        if (rangeStart > rangeEnd) {
          throw new Error("Range start cannot be greater than range end.");
        }
        if (rangeEnd - rangeStart > 500) {
          throw new Error("Please keep bulk creation range to 500 units or less.");
        }

        unitNumbers = Array.from({ length: rangeEnd - rangeStart + 1 }, (_, index) => {
          const sequence = String(rangeStart + index).padStart(padding, "0");
          return `${unitForm.unitPrefix.trim()}${sequence}`;
        });
      } else {
        const singleUnitNumber = unitForm.unitNumber.trim();
        if (!singleUnitNumber) {
          throw new Error("Unit number is required.");
        }
        unitNumbers = [singleUnitNumber];
      }

      const creationResults = await Promise.allSettled(
        unitNumbers.map((unitNumber) =>
          propertyApi.createUnit({
            unitNumber,
            rentAmount,
            garbagePrice,
            waterUnitRate,
            initialWaterReading,
            propertyId,
          }),
        ),
      );

      const failedCreations = creationResults.flatMap((result, index) => {
        if (result.status === "fulfilled") return [];
        return [{
          unitNumber: unitNumbers[index],
          message: extractApiError(result.reason, "Failed to create unit."),
        }];
      });
      const failedUnitNumbers = failedCreations.map((failure) => failure.unitNumber);
      const successCount = creationResults.length - failedUnitNumbers.length;

      if (successCount > 0) {
        fetchAll();
      }

      if (failedUnitNumbers.length > 0) {
        if (failedUnitNumbers.length === 1 && successCount === 0) {
          const singleFailure = failedCreations[0];
          const duplicateDetected = singleFailure.message.toLowerCase().includes("already exists");
          if (duplicateDetected) {
            setFormError(`Unit ${singleFailure.unitNumber} already exists in the selected property.`);
            return;
          }
          setFormError(singleFailure.message);
          return;
        }

        const failurePreview = failedUnitNumbers.slice(0, 5).join(", ");
        const extraCount = failedUnitNumbers.length - Math.min(failedUnitNumbers.length, 5);
        const extraText = extraCount > 0 ? ` and ${extraCount} more` : "";
        const duplicateCount = failedCreations.filter((failure) =>
          failure.message.toLowerCase().includes("already exists"),
        ).length;
        const duplicateHint = duplicateCount > 0
          ? ` ${duplicateCount} duplicate unit number(s) were skipped.`
          : "";
        setFormError(
          `Created ${successCount} unit(s). Failed to create ${failedUnitNumbers.length}: ${failurePreview}${extraText}.${duplicateHint}`,
        );
        return;
      }

      setShowUnitModal(false);
      setUnitForm(initialUnitForm);
    } catch (error) {
      setFormError(extractApiError(error, "Failed to create unit."));
    } finally {
      setFormLoading(false);
    }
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
        endDate: leaseForm.endDate || undefined,
      });
      setShowLeaseModal(false);
      setLeaseForm({ tenantId: "", propertyId: "", unitId: "", startDate: "", endDate: "" });
      fetchAll();
    } catch (error) {
      setFormError(extractApiError(error, "Failed to create lease."));
    } finally {
      setFormLoading(false);
    }
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setFormLoading(true);
    try {
      await billingApi.createInvoice({
        leaseId: Number(invoiceForm.leaseId),
        dueDate: invoiceForm.dueDate,
        garbageCharge: Number(invoiceForm.garbageCharge || "0"),
        waterCharge: Number(invoiceForm.waterCharge || "0"),
        internetCharge: Number(invoiceForm.internetCharge || "0"),
      });
      setShowInvoiceModal(false);
      setInvoiceForm({
        leaseId: "",
        dueDate: "",
        garbageCharge: "0",
        waterCharge: "0",
        internetCharge: "0",
      });
    } catch (error) {
      setFormError(extractApiError(error, "Failed to create invoice."));
    } finally {
      setFormLoading(false);
    }
  };

  const handleMaintStatus = async (id: number, status: MaintenanceStatus) => {
    await maintenanceApi.updateStatus(id, status);
    fetchMaintenance();
  };

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setFormLoading(true);
    try {
      await userApi.agentCreateTenant({
        fullName: tenantForm.fullName.trim(),
        email: tenantForm.email.trim(),
        password: tenantForm.password,
        phoneNumber: tenantForm.phoneNumber.trim(),
      });
      setShowTenantModal(false);
      setTenantForm(initialTenantForm);
      fetchAll();
    } catch (error) {
      setFormError(extractApiError(error, "Failed to create tenant."));
    } finally {
      setFormLoading(false);
    }
  };

  const openAssignTenantModal = (unitId: number, propertyId?: number) => {
    setFormError("");
    const resolvedPropertyId = propertyId
      ?? availableUnits.find((unit) => unit.id === unitId)?.property?.id;

    setLeaseForm((prev) => ({
      ...prev,
      propertyId: resolvedPropertyId ? String(resolvedPropertyId) : prev.propertyId,
      unitId: String(unitId),
    }));
    setShowLeaseModal(true);
  };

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

  void owners;
  void agents;
  void handleMaintStatus;

  return (
    <AgentDashboardView
      loading={loading}
      formError={formError}
      formLoading={formLoading}
      properties={properties}
      propertySummaries={propertySummaries}
      tenantAssignments={tenantAssignments}
      tenants={tenants}
      availableUnits={availableUnits}
      units={units}
      unitsLoading={unitsLoading}
      expandedPropId={expandedPropId}
      showUnitModal={showUnitModal}
      showLeaseModal={showLeaseModal}
      showInvoiceModal={showInvoiceModal}
      showTenantModal={showTenantModal}
      unitForm={unitForm}
      leaseForm={leaseForm}
      invoiceForm={invoiceForm}
      tenantForm={tenantForm}
      initialUnitForm={initialUnitForm}
      initialTenantForm={initialTenantForm}
      totalUnits={totalUnits}
      totalVacantUnits={totalVacantUnits}
      totalAssignedUnits={totalAssignedUnits}
      openMaint={openMaint}
      onCreateUnit={handleCreateUnit}
      onCreateLease={handleCreateLease}
      onCreateInvoice={handleCreateInvoice}
      onCreateTenant={handleCreateTenant}
      onPropertyRowClick={handlePropertyRowClick}
      onAssignTenant={openAssignTenantModal}
      setShowUnitModal={setShowUnitModal}
      setShowLeaseModal={setShowLeaseModal}
      setShowInvoiceModal={setShowInvoiceModal}
      setShowTenantModal={setShowTenantModal}
      setFormError={setFormError}
      setUnitForm={setUnitForm}
      setLeaseForm={setLeaseForm}
      setInvoiceForm={setInvoiceForm}
      setTenantForm={setTenantForm}
    />
  );
}
