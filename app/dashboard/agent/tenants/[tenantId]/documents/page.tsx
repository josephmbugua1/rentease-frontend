"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import { useAuth } from "@/context/AuthContext";
import { tenantDocumentApi } from "@/lib/services";
import type { TenantDocument, TenantDocumentType } from "@/types";

const DOC_LABELS: Record<TenantDocumentType, string> = {
  TENANT_ID_FRONT: "Tenant ID — Front",
  TENANT_ID_BACK: "Tenant ID — Back",
  TENANCY_AGREEMENT: "Tenancy Agreement",
};

const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function AgentViewTenantDocumentsPage() {
  const { user, isReady } = useAuth();
  const router = useRouter();
  const params = useParams();
  const tenantId = Number(params.tenantId);

  const [documents, setDocuments] = useState<TenantDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [dlError, setDlError] = useState("");

  useEffect(() => {
    if (isReady && user && user.role !== "AGENT" && user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
      router.replace("/auth/login");
    }
  }, [isReady, user, router]);

  const fetchDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await tenantDocumentApi.listForAdmin();
      if (res.success) {
        setDocuments(res.data.filter((d) => d.tenantId === tenantId));
      }
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => { if (isReady && user) fetchDocuments(); }, [isReady, user, fetchDocuments]);

  const uploadedByType = useMemo(() => {
    const map: Partial<Record<TenantDocumentType, TenantDocument>> = {};
    for (const doc of documents) {
      if (!map[doc.documentType]) map[doc.documentType] = doc;
    }
    return map;
  }, [documents]);

  const totalSize = documents.reduce((s, d) => s + d.fileSize, 0);

  const handleDownload = async (doc: TenantDocument) => {
    setDlError("");
    try {
      const blob = await tenantDocumentApi.download(doc.id);
      triggerBlobDownload(blob, doc.fileName);
    } catch {
      setDlError("Failed to download file.");
    }
  };

  const REQUIRED_TYPES: TenantDocumentType[] = ["TENANT_ID_FRONT", "TENANT_ID_BACK", "TENANCY_AGREEMENT"];

  return (
    <div className="flex flex-col flex-1 overflow-y-auto">
      <Navbar title="Documents" />
      <main className="flex-1 p-6 space-y-6">
        {dlError && (
          <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3">{dlError}</div>
        )}

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <h2 className="text-lg font-semibold text-gray-800">Tenant Documents</h2>
              <p className="text-sm text-gray-500 mt-1">Read-only view of submitted documents.</p>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
                <p className="text-gray-500">Uploaded</p>
                <p className="font-semibold text-gray-800">
                  {REQUIRED_TYPES.filter((t) => uploadedByType[t]).length} / 3
                </p>
              </div>
              <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
                <p className="text-gray-500">Total Size</p>
                <p className="font-semibold text-gray-800">{formatBytes(totalSize)}</p>
              </div>
            </div>
          </div>

          {loading ? (
            <p className="mt-4 text-sm text-gray-400">Loading documents...</p>
          ) : (
            <div className="mt-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {REQUIRED_TYPES.map((type) => {
                const doc = uploadedByType[type];
                return (
                  <div key={type} className="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-2">
                    <p className="text-sm font-semibold text-gray-700">{DOC_LABELS[type]}</p>
                    {doc ? (
                      <div className="space-y-1">
                        <p className="text-xs text-gray-500 truncate">{doc.fileName}</p>
                        <p className="text-xs text-gray-400">{formatBytes(doc.fileSize)} · {new Date(doc.uploadedAt).toLocaleDateString()}</p>
                        <button
                          onClick={() => handleDownload(doc)}
                          className="mt-1 text-xs font-medium text-indigo-600 hover:underline"
                        >
                          Download
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs text-yellow-600">Not uploaded</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {documents.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="font-semibold text-gray-700">All Uploaded Documents</h2>
              <button onClick={fetchDocuments} className="text-sm px-3 py-1.5 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50">Refresh</button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                  <tr>
                    <th className="px-6 py-3 text-left">Document Type</th>
                    <th className="px-6 py-3 text-left">File Name</th>
                    <th className="px-6 py-3 text-left">Size</th>
                    <th className="px-6 py-3 text-left">Uploaded At</th>
                    <th className="px-6 py-3 text-left">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {documents.map((doc) => (
                    <tr key={doc.id} className="hover:bg-gray-50">
                      <td className="px-6 py-3 text-gray-700">{DOC_LABELS[doc.documentType] ?? doc.documentType}</td>
                      <td className="px-6 py-3 text-gray-600 truncate max-w-xs">{doc.fileName}</td>
                      <td className="px-6 py-3 text-gray-500">{formatBytes(doc.fileSize)}</td>
                      <td className="px-6 py-3 text-gray-500">{new Date(doc.uploadedAt).toLocaleString()}</td>
                      <td className="px-6 py-3">
                        <button
                          onClick={() => handleDownload(doc)}
                          className="text-indigo-600 hover:underline text-xs font-medium"
                        >
                          Download
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
