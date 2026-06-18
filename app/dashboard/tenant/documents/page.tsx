"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload, FileText, Trash2, FolderOpen, CheckCircle2, AlertCircle, Download } from "lucide-react";
import axios from "axios";
import { useAuth } from "@/context/AuthContext";
import Navbar from "@/components/layout/Navbar";
import { tenantDocumentApi } from "@/lib/services";
import type { TenantDocument, TenantDocumentType } from "@/types";

const REQUIRED_DOCUMENTS: Array<{ type: TenantDocumentType; label: string; hint: string }> = [
  {
    type: "TENANT_ID_FRONT",
    label: "Tenant ID Front",
    hint: "Upload the front side of your National ID.",
  },
  {
    type: "TENANT_ID_BACK",
    label: "Tenant ID Backside",
    hint: "Upload the back side of your National ID.",
  },
  {
    type: "TENANCY_AGREEMENT",
    label: "Tenancy Agreement",
    hint: "Upload your signed tenancy agreement document.",
  },
];

const buildEmptySelectedFiles = (): Record<TenantDocumentType, File | null> => ({
  TENANT_ID_FRONT: null,
  TENANT_ID_BACK: null,
  TENANCY_AGREEMENT: null,
});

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

export default function TenantDocumentsPage() {
  const { user, isReady } = useAuth();
  const router = useRouter();

  const [documents, setDocuments] = useState<TenantDocument[]>([]);
  const [selectedFiles, setSelectedFiles] = useState<Record<TenantDocumentType, File | null>>(
    buildEmptySelectedFiles()
  );
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadSuccess, setUploadSuccess] = useState("");

  useEffect(() => {
    if (isReady && user && user.role !== "TENANT") {
      router.replace("/auth/login");
    }
  }, [isReady, user, router]);

  const fetchDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await tenantDocumentApi.listMy();
      if (res.success) {
        setDocuments(res.data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user || user.role !== "TENANT") return;
    fetchDocuments();
  }, [user, fetchDocuments]);

  const uploadedByType = useMemo(() => {
    const latestByType: Partial<Record<TenantDocumentType, TenantDocument>> = {};
    for (const doc of documents) {
      if (!latestByType[doc.documentType]) {
        latestByType[doc.documentType] = doc;
      }
    }
    return latestByType;
  }, [documents]);

  const totalSize = useMemo(() => documents.reduce((sum, doc) => sum + doc.fileSize, 0), [documents]);

  const uploadedRequiredCount = useMemo(
    () => REQUIRED_DOCUMENTS.filter((doc) => Boolean(uploadedByType[doc.type])).length,
    [uploadedByType]
  );

  const handleFilePick = (type: TenantDocumentType, file: File | null) => {
    setSelectedFiles((prev) => ({ ...prev, [type]: file }));
  };

  const handleUpload = async () => {
    const picked = REQUIRED_DOCUMENTS
      .map((doc) => ({ type: doc.type, file: selectedFiles[doc.type] }))
      .filter((item): item is { type: TenantDocumentType; file: File } => Boolean(item.file));

    if (picked.length === 0) {
      setUploadError("Please choose at least one required document to upload.");
      setUploadSuccess("");
      return;
    }

    setUploading(true);
    setUploadError("");
    setUploadSuccess("");

    try {
      await Promise.all(picked.map(({ type, file }) => tenantDocumentApi.upload(type, file)));
      setSelectedFiles(buildEmptySelectedFiles());
      setUploadSuccess("Document(s) uploaded successfully.");
      await fetchDocuments();
    } catch (error) {
      setUploadError(parseApiError(error, "Failed to upload document(s)."));
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = async (type: TenantDocumentType) => {
    try {
      await tenantDocumentApi.deleteMyByType(type);
      setUploadSuccess("");
      setUploadError("");
      await fetchDocuments();
    } catch (error) {
      setUploadError(parseApiError(error, "Failed to remove document."));
    }
  };

  const handleDownload = async (doc: TenantDocument) => {
    try {
      const blob = await tenantDocumentApi.download(doc.id);
      triggerBlobDownload(blob, doc.fileName);
    } catch (error) {
      setUploadError(parseApiError(error, "Failed to download file."));
    }
  };

  const acceptedTypes = ".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp";

  return (
    <div className="flex flex-col flex-1 overflow-y-auto">
      <Navbar title="Upload Documents" />
      <main className="flex-1 p-6 space-y-6">
        <section className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <h2 className="text-lg font-semibold text-gray-800">Tenant Document Uploads</h2>
              <p className="text-sm text-gray-500 mt-1">Upload required tenant documents for verification.</p>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
                <p className="text-gray-500">Uploaded</p>
                <p className="font-semibold text-gray-800">{uploadedRequiredCount} / 3</p>
              </div>
              <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
                <p className="text-gray-500">Total Size</p>
                <p className="font-semibold text-gray-800">{formatBytes(totalSize)}</p>
              </div>
            </div>
          </div>

          <div className="mt-5 rounded-xl border-2 border-dashed border-blue-200 bg-blue-50/40 p-5 space-y-4">
            <div className="flex items-center gap-3 text-blue-700 mb-3">
              <Upload className="w-5 h-5" />
              <p className="font-medium">Upload required documents</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {REQUIRED_DOCUMENTS.map((doc) => {
                const existing = uploadedByType[doc.type];
                return (
                  <div key={doc.type} className="rounded-lg border border-blue-100 bg-white p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-medium text-gray-800">{doc.label}</p>
                        <p className="text-xs text-gray-500 mt-0.5">{doc.hint}</p>
                      </div>
                      {existing ? (
                        <span className="inline-flex items-center gap-1 text-xs text-green-700 bg-green-50 border border-green-200 px-2 py-1 rounded-full">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Uploaded
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-amber-700 bg-amber-50 border border-amber-200 px-2 py-1 rounded-full">
                          <AlertCircle className="w-3.5 h-3.5" /> Missing
                        </span>
                      )}
                    </div>

                    <input
                      type="file"
                      accept={acceptedTypes}
                      onChange={(event) => handleFilePick(doc.type, event.target.files?.[0] ?? null)}
                      className="block w-full text-sm text-gray-700 file:mr-3 file:rounded-md file:border-0 file:bg-blue-600 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-white hover:file:bg-blue-700"
                    />

                    <div className="text-xs text-gray-600 min-h-8">
                      {selectedFiles[doc.type] ? (
                        <p className="truncate">
                          Selected: <span className="font-medium">{selectedFiles[doc.type]?.name}</span>
                        </p>
                      ) : existing ? (
                        <p className="truncate">
                          Current: <span className="font-medium">{existing.fileName}</span>
                        </p>
                      ) : (
                        <p>No file selected.</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="text-xs text-gray-500 mt-2">Accepted: PDF, DOC, DOCX, PNG, JPG, JPEG, WEBP</p>

            {uploadError && (
              <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{uploadError}</p>
            )}

            {uploadSuccess && (
              <p className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">{uploadSuccess}</p>
            )}

            <div className="mt-4">
              <button
                type="button"
                onClick={handleUpload}
                disabled={uploading || !Object.values(selectedFiles).some(Boolean)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Upload className="w-4 h-4" />
                {uploading ? "Uploading..." : "Upload Selected Documents"}
              </button>
            </div>
          </div>
        </section>

        <section className="bg-white rounded-xl shadow-sm border border-gray-100">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h3 className="font-semibold text-gray-800">Uploaded Documents</h3>
            <FolderOpen className="w-5 h-5 text-gray-400" />
          </div>

          {loading ? (
            <p className="p-6 text-sm text-gray-500">Loading documents...</p>
          ) : documents.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              <FileText className="w-8 h-8 mx-auto mb-2 text-gray-300" />
              <p className="text-sm">No documents uploaded yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                  <tr>
                    <th className="px-6 py-3 text-left">Required Document</th>
                    <th className="px-6 py-3 text-left">File</th>
                    <th className="px-6 py-3 text-left">Size</th>
                    <th className="px-6 py-3 text-left">Uploaded</th>
                    <th className="px-6 py-3 text-left">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {REQUIRED_DOCUMENTS.map((required) => {
                    const doc = uploadedByType[required.type];
                    if (!doc) return null;
                    return (
                      <tr key={required.type} className="hover:bg-gray-50 transition">
                        <td className="px-6 py-3 text-gray-700 font-medium">{required.label}</td>
                        <td className="px-6 py-3 text-gray-600">{doc.fileName}</td>
                        <td className="px-6 py-3 text-gray-600">{formatBytes(doc.fileSize)}</td>
                        <td className="px-6 py-3 text-gray-500">{new Date(doc.uploadedAt).toLocaleString()}</td>
                        <td className="px-6 py-3">
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => handleDownload(doc)}
                              className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-700"
                            >
                              <Download className="w-4 h-4" />
                              Download
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemove(required.type)}
                              className="inline-flex items-center gap-1 text-red-600 hover:text-red-700"
                            >
                              <Trash2 className="w-4 h-4" />
                              Remove
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
