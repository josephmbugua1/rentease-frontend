import Navbar from "@/components/layout/Navbar";
import StatCard from "@/components/ui/StatCard";
import type {
  Property,
  PropertyUnitSummary,
  TenantAssignmentSummary,
  Unit,
  User,
} from "@/types";
import PropertyTable from "./PropertyTable";
import UnitModal from "./UnitModal";
import LeaseModal from "./LeaseModal";
import InvoiceModal from "./InvoiceModal";
import TenantModal from "./TenantModal";

export type UnitFormState = {
  mode: "single" | "range";
  unitNumber: string;
  unitPrefix: string;
  rangeStart: string;
  rangeEnd: string;
  numberPadding: string;
  rentAmount: string;
  garbagePrice: string;
  waterUnitRate: string;
  propertyId: string;
};

export type LeaseFormState = {
  tenantId: string;
  propertyId: string;
  unitId: string;
  startDate: string;
  endDate: string;
};

export type InvoiceFormState = {
  leaseId: string;
  dueDate: string;
  garbageCharge: string;
  waterCharge: string;
  internetCharge: string;
};

export type TenantFormState = {
  fullName: string;
  email: string;
  password: string;
  phoneNumber: string;
};

type Props = {
  loading: boolean;
  formError: string;
  formLoading: boolean;
  properties: Property[];
  propertySummaries: PropertyUnitSummary[];
  tenantAssignments: TenantAssignmentSummary[];
  tenants: User[];
  availableUnits: Unit[];
  units: Unit[];
  unitsLoading: boolean;
  expandedPropId: number | null;
  showUnitModal: boolean;
  showLeaseModal: boolean;
  showInvoiceModal: boolean;
  showTenantModal: boolean;
  unitForm: UnitFormState;
  leaseForm: LeaseFormState;
  invoiceForm: InvoiceFormState;
  tenantForm: TenantFormState;
  initialUnitForm: UnitFormState;
  initialTenantForm: TenantFormState;
  totalUnits: number;
  totalVacantUnits: number;
  totalAssignedUnits: number;
  openMaint: number;
  onCreateUnit: (e: React.FormEvent) => void;
  onCreateLease: (e: React.FormEvent) => void;
  onCreateInvoice: (e: React.FormEvent) => void;
  onCreateTenant: (e: React.FormEvent) => void;
  onPropertyRowClick: (propertyId: number) => void;
  onAssignTenant: (unitId: number, propertyId?: number) => void;
  setShowUnitModal: (value: boolean) => void;
  setShowLeaseModal: (value: boolean) => void;
  setShowInvoiceModal: (value: boolean) => void;
  setShowTenantModal: (value: boolean) => void;
  setFormError: (value: string) => void;
  setUnitForm: (value: UnitFormState) => void;
  setLeaseForm: (value: LeaseFormState) => void;
  setInvoiceForm: (value: InvoiceFormState) => void;
  setTenantForm: (value: TenantFormState) => void;
};

export default function AgentDashboardView({
  loading,
  formError,
  formLoading,
  properties,
  propertySummaries,
  tenantAssignments,
  tenants,
  availableUnits,
  units,
  unitsLoading,
  expandedPropId,
  showUnitModal,
  showLeaseModal,
  showInvoiceModal,
  showTenantModal,
  unitForm,
  leaseForm,
  invoiceForm,
  tenantForm,
  initialUnitForm,
  initialTenantForm,
  totalUnits,
  totalVacantUnits,
  totalAssignedUnits,
  openMaint,
  onCreateUnit,
  onCreateLease,
  onCreateInvoice,
  onCreateTenant,
  onPropertyRowClick,
  onAssignTenant,
  setShowUnitModal,
  setShowLeaseModal,
  setShowInvoiceModal,
  setShowTenantModal,
  setFormError,
  setUnitForm,
  setLeaseForm,
  setInvoiceForm,
  setTenantForm,
}: Props) {
  return (
    <div className="flex flex-col flex-1 overflow-y-auto">
      <Navbar title="Agent Dashboard" />
      <main className="flex-1 p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <StatCard title="Properties" value={properties.length} color="blue" />
          <StatCard title="Units (Total)" value={totalUnits} color="green" />
          <StatCard title="Units (Vacant/Assigned)" value={`${totalVacantUnits}/${totalAssignedUnits}`} color="yellow" />
          <StatCard title="Open Maintenance" value={openMaint} color="red" />
        </div>

        <div className="flex flex-wrap gap-3">
          {[
            { label: "+ Unit", action: () => { setFormError(""); setUnitForm(initialUnitForm); setShowUnitModal(true); } },
            { label: "+ Tenant", action: () => { setFormError(""); setTenantForm(initialTenantForm); setShowTenantModal(true); } },
            { label: "+ Lease", action: () => { setFormError(""); setShowLeaseModal(true); } },
            { label: "+ Invoice", action: () => { setFormError(""); setShowInvoiceModal(true); } },
          ].map(({ label, action }) => (
            <button
              key={label}
              onClick={action}
              className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2 rounded-lg transition"
            >
              {label}
            </button>
          ))}
        </div>

        <PropertyTable
          loading={loading}
          properties={properties}
          propertySummaries={propertySummaries}
          expandedPropId={expandedPropId}
          units={units}
          unitsLoading={unitsLoading}
          tenantAssignments={tenantAssignments}
          onPropertyRowClick={onPropertyRowClick}
          onAssignTenant={onAssignTenant}
        />
      </main>

      {showUnitModal && (
        <UnitModal
          unitForm={unitForm}
          properties={properties}
          formError={formError}
          formLoading={formLoading}
          onSubmit={onCreateUnit}
          onClose={() => setShowUnitModal(false)}
          setUnitForm={setUnitForm}
        />
      )}

      {showLeaseModal && (
        <LeaseModal
          leaseForm={leaseForm}
          properties={properties}
          tenants={tenants}
          availableUnits={availableUnits}
          tenantAssignments={tenantAssignments}
          formError={formError}
          formLoading={formLoading}
          onSubmit={onCreateLease}
          onClose={() => setShowLeaseModal(false)}
          setLeaseForm={setLeaseForm}
        />
      )}

      {showInvoiceModal && (
        <InvoiceModal
          invoiceForm={invoiceForm}
          formError={formError}
          formLoading={formLoading}
          onSubmit={onCreateInvoice}
          onClose={() => setShowInvoiceModal(false)}
          setInvoiceForm={setInvoiceForm}
        />
      )}

      {showTenantModal && (
        <TenantModal
          tenantForm={tenantForm}
          formError={formError}
          formLoading={formLoading}
          onSubmit={onCreateTenant}
          onClose={() => { setShowTenantModal(false); setFormError(""); }}
          setTenantForm={setTenantForm}
        />
      )}
    </div>
  );
}
