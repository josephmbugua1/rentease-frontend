"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, FileText, FolderOpen, Home, RefreshCcw, Users } from "lucide-react";
import axios from "axios";
import Navbar from "@/components/layout/Navbar";
import { leaseApi, tenantDocumentApi } from "@/lib/services";
import type { TenantAssignmentSummary, TenantDocument } from "@/types";

const DOC_LABEL: Record<string, string> = {
  TENANT_ID_FRONT: "Tenant ID Front",
  TENANT_ID_BACK: "Tenant ID Backside",
  TENANCY_AGREEMENT: "Tenancy Agreement",
};

type GroupedUnit = {
  unitName: string;
  tenants: Array<{
    tenantId: number;
    tenantName: string;
    tenantEmail: string;
    documents: TenantDocument[];
  }>;
};

type GroupedProperty = {
  propertyName: string;
  units: GroupedUnit[];
};

const formatBytes = (bytes: number) => {
  if (!bytes) return "0 B";
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const value = bytes / Math.pow(1024, i);
  return `${value.toFixed(i === 0 ? 0 : 2)} ${sizes[i]}`;
};

const parseApiError = (error: unknown, fallback: string) => {
  if (axios.isAxiosError(error)) {
    return (error.response?.data as { message?: string } | undefined)?.message ?? fallback;
  }
  return fallback;
};

const triggerBlobDownload = (blob: Blob, filename: string) => {
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.URL.revokeObjectURL(url);
};

export default function AdminTenantDocumentsPage() {
  const [documents, setDocuments] = useState<TenantDocument[]>([]);
  const [assignments, setAssignments] = useState<TenantAssignmentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [docsRes, assignmentsRes] = await Promise.all([
        tenantDocumentApi.listForAdmin(),
        leaseApi.tenantAssignments(),
      ]);

      if (docsRes.success) {
        setDocuments(docsRes.data);
      } else {
        setError(docsRes.message || "Failed to fetch tenant documents.");
      }

      if (assignmentsRes.success) {
        setAssignments(assignmentsRes.data);
      }
    } catch (err) {
      setError(parseApiError(err, "Failed to fetch tenant documents."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleDownload = async (doc: TenantDocument) => {
    try {
      const blob = await tenantDocumentApi.download(doc.id);
      triggerBlobDownload(blob, doc.fileName);
    } catch (err) {
      setError(parseApiError(err, "Failed to download document."));
    }
  };

  const grouped = useMemo<GroupedProperty[]>(() => {
    const assignmentByTenantId = new Map<number, TenantAssignmentSummary>(
      assignments.map((assignment) => [assignment.tenantId, assignment])
    );

    const propertyMap = new Map<string, Map<string, Map<number, { tenantName: string; tenantEmail: string; documents: TenantDocument[] }>>>();

    for (const doc of documents) {
      const assignment = assignmentByTenantId.get(doc.tenantId);
      const propertyName = assignment?.propertyName ?? "Unassigned Property";
      const unitName = assignment?.unitNumber ? `Unit ${assignment.unitNumber}` : "Unassigned Unit";

      if (!propertyMap.has(propertyName)) {
        propertyMap.set(propertyName, new Map());
      }
      const unitMap = propertyMap.get(propertyName)!;

      if (!unitMap.has(unitName)) {
        unitMap.set(unitName, new Map());
      }
      const tenantMap = unitMap.get(unitName)!;

      if (!tenantMap.has(doc.tenantId)) {
        tenantMap.set(doc.tenantId, {
          tenantName: doc.tenantName,
          tenantEmail: doc.tenantEmail,
          documents: [],
        });
      }

      tenantMap.get(doc.tenantId)!.documents.push(doc);
    }

    return Array.from(propertyMap.entries())
      .map(([propertyName, unitMap]) => ({
        propertyName,
        units: Array.from(unitMap.entries())
          .map(([unitName, tenantMap]) => ({
            unitName,
            tenants: Array.from(tenantMap.entries()).map(([tenantId, tenantValue]) => ({
              tenantId,
              tenantName: tenantValue.tenantName,
              tenantEmail: tenantValue.tenantEmail,
              documents: tenantValue.documents.sort(
                (a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
              ),
            })),
          }))
          .sort((a, b) => a.unitName.localeCompare(b.unitName)),
      }))
      .sort((a, b) => a.propertyName.localeCompare(b.propertyName));
  }, [documents, assignments]);

  const tenantCount = useMemo(() => new Set(documents.map((doc) => doc.tenantId)).size, [documents]);

  return (
    <div className="flex flex-col flex-1 overflow-y-auto">
      <Navbar title="Tenant Documents" />
      <main className="flex-1 p-6 space-y-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <h2 className="text-lg font-semibold text-gray-800">Uploaded Tenant Files</h2>
              <p className="text-sm text-gray-500 mt-1">
                Organized by property, unit, and assigned tenant.
              </p>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
                <p className="text-gray-500">Documents</p>
                <p className="font-semibold text-gray-800">{documents.length}</p>
              </div>
              <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
                <p className="text-gray-500">Tenants</p>
                <p className="font-semibold text-gray-800">{tenantCount}</p>
              </div>
              <button
                type="button"
                onClick={fetchData}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50"
              >
                <RefreshCcw className="w-4 h-4" />
                Refresh
              </button>
            </div>
          </div>
        </div>

        <section className="bg-white rounded-xl shadow-sm border border-gray-100">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h3 className="font-semibold text-gray-800">Property / Unit / Tenant Documents</h3>
            <FolderOpen className="w-5 h-5 text-gray-400" />
          </div>

          {error ? (
            <p className="p-6 text-sm text-red-600">{error}</p>
          ) : loading ? (
            <p className="p-6 text-sm text-gray-500">Loading documents...</p>
          ) : grouped.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              <FileText className="w-8 h-8 mx-auto mb-2 text-gray-300" />
              <p className="text-sm">No tenant documents uploaded yet.</p>
            </div>
          ) : (
            <div className="p-6 space-y-5">
              {grouped.map((property) => (
                <div key={property.propertyName} className="rounded-xl border border-gray-200 bg-gray-50/60">
                  <div className="px-4 py-3 border-b border-gray-200 bg-white rounded-t-xl flex items-center gap-2">
                    <Home className="w-4 h-4 text-blue-600" />
                    <p className="font-semibold text-gray-800">{property.propertyName}</p>
                  </div>

                  <div className="p-4 space-y-4">
                    {property.units.map((unit) => (
                      <div key={`${property.propertyName}-${unit.unitName}`} className="rounded-lg border border-gray-200 bg-white">
                        <div className="px-4 py-2 border-b border-gray-100 text-sm font-medium text-gray-700">
                          {unit.unitName}
                        </div>

                        <div className="p-3 space-y-3">
                          {unit.tenants.map((tenant) => (
                            <div key={tenant.tenantId} className="rounded-lg border border-gray-100 bg-gray-50/60">
                              <div className="px-3 py-2 border-b border-gray-100 flex items-center gap-2">
                                <Users className="w-4 h-4 text-gray-500" />
                                <p className="text-sm font-medium text-gray-800">{tenant.tenantName}</p>
                                <span className="text-xs text-gray-500">({tenant.tenantEmail})</span>
                              </div>

                              <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                  <thead className="bg-gray-100 text-gray-500 uppercase text-xs">
                                    <tr>
                                      <th className="px-3 py-2 text-left">Document Type</th>
                                      <th className="px-3 py-2 text-left">File</th>
                                      <th className="px-3 py-2 text-left">Size</th>
                                      <th className="px-3 py-2 text-left">Uploaded</th>
                                      <th className="px-3 py-2 text-left">Action</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-gray-100">
                                    {tenant.documents.map((doc) => (
                                      <tr key={doc.id}>
                                        <td className="px-3 py-2 text-gray-700">
                                          {DOC_LABEL[doc.documentType] ?? doc.documentType}
                                        </td>
                                        <td className="px-3 py-2 text-gray-600">{doc.fileName}</td>
                                        <td className="px-3 py-2 text-gray-600">{formatBytes(doc.fileSize)}</td>
                                        <td className="px-3 py-2 text-gray-500">
                                          {new Date(doc.uploadedAt).toLocaleString()}
                                        </td>
                                        <td className="px-3 py-2">
                                          <button
                                            type="button"
                                            onClick={() => handleDownload(doc)}
                                            className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-700"
                                          >
                                            <Download className="w-4 h-4" />
                                            Download
                                          </button>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
