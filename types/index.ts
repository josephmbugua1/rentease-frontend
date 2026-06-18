// ─── Enums ────────────────────────────────────────────────────────────────────
export type Role = "SUPER_ADMIN" | "ADMIN" | "OWNER" | "AGENT" | "TENANT";
export type UnitStatus = "VACANT" | "OCCUPIED";
export type LeaseStatus = "ACTIVE" | "EXPIRED" | "TERMINATED";
export type InvoiceStatus = "PENDING" | "PAID" | "OVERDUE";
export type PaymentMethod = "MPESA" | "CARD" | "BANK_TRANSFER" | "CASH";
export type PaymentStatus = "SUCCESS" | "FAILED" | "PENDING";
export type MaintenanceStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED";
export type ExitRequestStatus = "PENDING" | "APPROVED" | "REJECTED";
export type TenantDocumentType = "TENANT_ID_FRONT" | "TENANT_ID_BACK" | "TENANCY_AGREEMENT";

// ─── Entities ─────────────────────────────────────────────────────────────────
export interface User {
  id: number;
  fullName: string;
  email: string;
  phoneNumber: string;
  role: Role;
  createdAt: string;
}

export interface Property {
  id: number;
  name: string;
  location: string;
  owner: User;
  agent: User | null;
  createdAt: string;
    managementFeeRate?: number | null;
}

export interface PropertyUnitSummary {
  propertyId: number;
  totalUnits: number;
  vacantUnits: number;
  assignedUnits: number;
}

export interface Unit {
  id: number;
  unitNumber: string;
  rentAmount: number;
  garbagePrice?: number | null;
  waterUnitRate?: number | null;
  currentWaterReading?: number | null;
  status: UnitStatus;
  property: Property;
}

export interface WaterMeterRecord {
  id: number;
  unitId: number;
  previousReading: number;
  currentReading: number;
  consumption: number;
  recordedByAgentId: number | null;
  recordedAt: string;
}

export interface Lease {
  id: number;
  tenant: User;
  unit: Unit;
  startDate: string;
  endDate: string;
  rentAmount: number;
  status: LeaseStatus;
}

export interface Invoice {
  id: number;
  lease: Lease;
  amount: number;
  paidAmount: number | null;
  baseRentAmount: number | null;
  garbageCharge: number | null;
  waterCharge: number | null;
  internetCharge: number | null;
  serviceCharge: number | null;
  deposit: number | null;
  dueDate: string;
  status: InvoiceStatus;
  createdAt: string;
  paidAt: string | null;
}

export interface Payment {
  id: number;
  invoice: Invoice;
  tenant: User;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  reference: string;
  createdAt: string;
  paidAt: string | null;
}

export interface MaintenanceRequest {
  id: number;
  tenant: User;
  unit: Unit;
  issue: string;
  status: MaintenanceStatus;
  createdAt: string;
}

export interface TenantAssignmentSummary {
  tenantId: number;
  tenantName: string;
  tenantEmail: string;
  tenantPhone: string | null;
  leaseId: number | null;
  propertyId?: number | null;
  unitId: number | null;
  unitNumber: string | null;
  propertyName: string | null;
  rentAmount: number | null;
  assignmentStatus: "ASSIGNED" | "UNASSIGNED";
}

export interface ExitRequest {
  id: number;
  tenantId: number;
  tenantName: string;
  leaseId: number;
  unitId: number;
  unitNumber: string;
  propertyId: number;
  propertyName: string;
  reason: string;
  status: ExitRequestStatus;
  requestedAt: string;
  approvedAt: string | null;
  approvedBy: number | null;
  exitDate: string;
}

export interface TenantDocument {
  id: number;
  tenantId: number;
  tenantName: string;
  tenantEmail: string;
  documentType: TenantDocumentType;
  fileName: string;
  contentType: string;
  fileSize: number;
  uploadedAt: string;
}

export type ExpenseCategory =
  | "MAINTENANCE"
  | "UTILITIES"
  | "INSURANCE"
  | "CLEANING"
  | "SECURITY"
  | "REPAIRS"
  | "LANDSCAPING"
  | "ADMINISTRATION"
  | "MANAGEMENT_FEE"
  | "OTHER";

export interface Expense {
  id: number;
  title: string;
  description: string | null;
  amount: number;
  category: ExpenseCategory;
  property: Property | null;
  recordedBy: User;
  expenseDate: string;
  createdAt: string;
}

// ─── API wrapper ──────────────────────────────────────────────────────────────
export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

// Spring Page wrapper returned by paginated endpoints
export interface PagedData<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;   // current page (0-based)
  size: number;
}

// ─── Auth ─────────────────────────────────────────────────────────────────────
export interface AuthUser {
  id: number;
  fullName: string;
  email: string;
  phoneNumber: string;
  role: Role;
  token: string;
}
