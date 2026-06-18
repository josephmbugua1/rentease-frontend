import type { ApiResponse, AuthUser, Expense, Invoice, Payment, PagedData, Property, PropertyUnitSummary, Unit, Lease, MaintenanceRequest, Role, TenantAssignmentSummary, User, ExitRequest, TenantDocument, TenantDocumentType, WaterMeterRecord } from "@/types";
import api from "./api";

// ─── Auth ─────────────────────────────────────────────────────────────────────
export const authApi = {
  register: (data: { fullName: string; email: string; password: string; role: string; phoneNumber: string }) =>
    api.post<ApiResponse<AuthUser>>("/auth/register", data).then((r) => r.data),

  login: (data: { identifier: string; password: string }) =>
    api.post<ApiResponse<AuthUser>>("/auth/login", data).then((r) => r.data),

  requestPasswordResetOtp: (data: { email: string }) =>
    api.post<ApiResponse<null>>("/auth/forgot-password/otp", data).then((r) => r.data),

  verifyPasswordResetOtp: (data: { email: string; otp: string }) =>
    api.post<ApiResponse<null>>("/auth/forgot-password/verify", data).then((r) => r.data),

  resetPasswordWithOtp: (data: { email: string; otp: string; newPassword: string }) =>
    api.post<ApiResponse<null>>("/auth/forgot-password/reset", data).then((r) => r.data),
};

// ─── Properties ───────────────────────────────────────────────────────────────
export const propertyApi = {
  list: (adminId?: number) =>
    api.get<ApiResponse<Property[]>>(`/properties${adminId != null ? `?adminId=${adminId}` : ""}`).then((r) => r.data),

  summary: (adminId?: number) =>
    api.get<ApiResponse<PropertyUnitSummary[]>>(`/properties/summary${adminId != null ? `?adminId=${adminId}` : ""}`).then((r) => r.data),

  listUnits: (propertyId: number) =>
    api.get<ApiResponse<Unit[]>>(`/properties/${propertyId}/units`).then((r) => r.data),

  create: (data: { name: string; location: string; ownerId?: number; agentId?: number; managementFeeRate?: number; creatorRole: Role; creatorId?: number }) =>
    api.post<ApiResponse<Property>>("/properties", data).then((r) => r.data),

  updateManagementFeeRate: (propertyId: number, data: { managementFeeRate: number; creatorRole: Role }) =>
    api.patch<ApiResponse<Property>>(`/properties/${propertyId}/management-fee-rate`, data).then((r) => r.data),

  assignAgent: (propertyId: number, agentId: number) =>
    api.patch<ApiResponse<Property>>(`/properties/${propertyId}/assign-agent`, { agentId }).then((r) => r.data),

  createUnit: (data: {
    unitNumber: string;
    rentAmount: number;
    propertyId: number;
    garbagePrice: number;
    waterUnitRate: number;
    initialWaterReading?: number;
  }) =>
    api.post<ApiResponse<Unit>>("/properties/units", data).then((r) => r.data),

  updateUnitMeterReading: (unitId: number, data: { previousWaterReading: number; currentWaterReading: number }) =>
    api.patch<ApiResponse<Unit>>(`/properties/units/${unitId}/meter-reading`, data).then((r) => r.data),

  listUnitMeterReadingRecords: (unitId: number) =>
    api.get<ApiResponse<WaterMeterRecord[]>>(`/properties/units/${unitId}/meter-reading-records`).then((r) => r.data),

  listByAgent: (agentId: number) =>
    api.get<ApiResponse<Property[]>>(`/properties/by-agent/${agentId}`).then((r) => r.data),

  summaryByAgent: (agentId: number) =>
    api.get<ApiResponse<PropertyUnitSummary[]>>(`/properties/summary/by-agent/${agentId}`).then((r) => r.data),
};

export const unitApi = {
  available: () => api.get<ApiResponse<Unit[]>>("/units/available").then((r) => r.data),
};

// ─── Leases ───────────────────────────────────────────────────────────────────
export const leaseApi = {
  create: (data: { tenantId: number; unitId: number; startDate: string; endDate?: string }) =>
    api.post<ApiResponse<Lease>>("/leases", data).then((r) => r.data),

  tenantAssignments: (adminId?: number, agentId?: number) => {
    const params = new URLSearchParams();
    if (adminId != null) params.set("adminId", String(adminId));
    if (agentId != null) params.set("agentId", String(agentId));
    const suffix = params.toString();
    return api.get<ApiResponse<TenantAssignmentSummary[]>>(`/leases/tenant-assignments${suffix ? `?${suffix}` : ""}`).then((r) => r.data);
  },

  vacate: (leaseId: number) =>
    api.patch<ApiResponse<void>>(`/leases/${leaseId}/vacate`).then((r) => r.data),
};

// ─── Billing ──────────────────────────────────────────────────────────────────
export const billingApi = {
  createInvoice: (data: {
    leaseId: number;
    dueDate: string;
    rentAmount?: number;
    garbageCharge?: number;
    waterCharge?: number;
    internetCharge?: number;
    serviceCharge?: number;
    deposit?: number;
  }) =>
    api.post<ApiResponse<Invoice>>("/billing/invoices", data).then((r) => r.data),

  recordPayment: (data: {
    invoiceId: number;
    tenantId: number;
    amount: number;
    method: string;
    phoneNumber?: string;
  }) => api.post<ApiResponse<Payment>>("/billing/payments", data).then((r) => r.data),

  tenantInvoices: (tenantId: number) =>
    api
      .get<ApiResponse<Invoice[]>>(`/billing/tenants/${tenantId}/invoices`)
      .then((r) => r.data),

  tenantPayments: (tenantId: number) =>
    api
      .get<ApiResponse<Payment[]>>(`/billing/tenants/${tenantId}/payments`)
      .then((r) => r.data),

  listPayments: (adminId?: number, agentId?: number, page = 0, size = 20) => {
    const params = new URLSearchParams();
    if (adminId != null) params.set("adminId", String(adminId));
    if (agentId != null) params.set("agentId", String(agentId));
    params.set("page", String(page));
    params.set("size", String(size));
    return api.get<ApiResponse<PagedData<Payment>>>(`/billing/payments?${params.toString()}`).then((r) => r.data);
  },

  listInvoices: (adminId?: number, page = 0, size = 20) => {
    const params = new URLSearchParams();
    if (adminId != null) params.set("adminId", String(adminId));
    params.set("page", String(page));
    params.set("size", String(size));
    return api.get<ApiResponse<PagedData<Invoice>>>(`/billing/invoices?${params.toString()}`).then((r) => r.data);
  },
};

// ─── Maintenance ──────────────────────────────────────────────────────────────
export const maintenanceApi = {
  submit: (data: { tenantId: number; unitId: number; issue: string }) =>
    api
      .post<ApiResponse<MaintenanceRequest>>("/maintenance", data)
      .then((r) => r.data),

  list: (adminId?: number, agentId?: number) => {
    const params = new URLSearchParams();
    if (adminId != null) params.set("adminId", String(adminId));
    if (agentId != null) params.set("agentId", String(agentId));
    const suffix = params.toString();
    return api.get<ApiResponse<MaintenanceRequest[]>>(`/maintenance${suffix ? `?${suffix}` : ""}`).then((r) => r.data);
  },

  listForTenant: async (tenantId: number) => {
    const response = await api.get<ApiResponse<MaintenanceRequest[]>>("/maintenance").then((r) => r.data);
    return {
      ...response,
      data: response.data.filter((request) => request.tenant?.id === tenantId),
    };
  },

  updateStatus: (id: number, status: string) =>
    api
      .patch<ApiResponse<MaintenanceRequest>>(`/maintenance/${id}/status`, { status })
      .then((r) => r.data),
};

// ─── Users ────────────────────────────────────────────────────────────────────
export const userApi = {
  listByRole: (role: Role, page = 0, size = 20) =>
    api.get<ApiResponse<PagedData<User>>>(`/users?role=${role}&page=${page}&size=${size}`).then((r) => r.data),

  adminCreate: (data: {
    fullName: string;
    email: string;
    password: string;
    role: Role;
    propertyId?: number;
    phoneNumber: string;
  }) => api.post<ApiResponse<User>>("/users/admin-create", data).then((r) => r.data),

  agentCreateTenant: (data: {
    fullName: string;
    email: string;
    password: string;
    phoneNumber: string;
  }) => api.post<ApiResponse<User>>("/users/agent-create-tenant", data).then((r) => r.data),

  removeTenant: (tenantId: number) =>
    api
      .delete<ApiResponse<User>>(`/users/tenants/${tenantId}`)
      .then((r) => r.data),

  deleteAdmin: (adminId: number) =>
    api
      .delete<ApiResponse<User>>(`/users/admins/${adminId}`)
      .then((r) => r.data),
};

// ─── Exit Requests ────────────────────────────────────────────────────────────
export const exitRequestApi = {
  submit: (data: { tenantId: number; leaseId: number; reason: string; exitDate: string }) =>
    api
      .post<ApiResponse<ExitRequest>>("/exit-requests", data)
      .then((r) => r.data),

  list: () =>
    api.get<ApiResponse<ExitRequest[]>>(`/exit-requests`).then((r) => r.data),

  listPending: () =>
    api.get<ApiResponse<ExitRequest[]>>("/exit-requests/pending").then((r) => r.data),

  listForTenant: (tenantId: number) =>
    api
      .get<ApiResponse<ExitRequest[]>>(`/exit-requests/tenant/${tenantId}`)
      .then((r) => r.data),

  approve: (id: number) =>
    api
      .put<ApiResponse<ExitRequest>>(`/exit-requests/${id}/approve`)
      .then((r) => r.data),

  reject: (id: number) =>
    api
      .put<ApiResponse<ExitRequest>>(`/exit-requests/${id}/reject`)
      .then((r) => r.data),
};

// ─── Tenant Documents ────────────────────────────────────────────────────────
export const tenantDocumentApi = {
  upload: (documentType: TenantDocumentType, file: File) => {
    const formData = new FormData();
    formData.append("documentType", documentType);
    formData.append("file", file);
    return api
      .post<ApiResponse<TenantDocument>>("/tenant-documents/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data);
  },

  listMy: () =>
    api
      .get<ApiResponse<TenantDocument[]>>("/tenant-documents/my")
      .then((r) => r.data),

  listForAdmin: () =>
    api
      .get<ApiResponse<TenantDocument[]>>("/tenant-documents/admin")
      .then((r) => r.data),

  deleteMyByType: (documentType: TenantDocumentType) =>
    api
      .delete<ApiResponse<void>>(`/tenant-documents/my/${documentType}`)
      .then((r) => r.data),

  download: (id: number) =>
    api
      .get(`/tenant-documents/${id}/download`, { responseType: "blob" })
      .then((r) => r.data as Blob),
};

// ─── Expenses ─────────────────────────────────────────────────────────────────
export const expenseApi = {
  create: (data: {
    title: string;
    description?: string;
    amount: number;
    category: string;
    propertyId?: number;
    recordedById: number;
    creatorRole: Role;
    expenseDate: string;
  }) => api.post<ApiResponse<Expense>>("/expenses", data).then((r) => r.data),

  list: (adminId?: number) =>
    api.get<ApiResponse<Expense[]>>(`/expenses${adminId != null ? `?adminId=${adminId}` : ""}`).then((r) => r.data),

  listByUser: (userId: number) =>
    api.get<ApiResponse<Expense[]>>(`/expenses/by-user/${userId}`).then((r) => r.data),

  listByPropertyOwner: (ownerId: number) =>
    api.get<ApiResponse<Expense[]>>(`/expenses/by-property-owner/${ownerId}`).then((r) => r.data),

  remove: (id: number, creatorRole: Role) =>
    api.delete<ApiResponse<void>>(`/expenses/${id}?creatorRole=${creatorRole}`).then((r) => r.data),
};
