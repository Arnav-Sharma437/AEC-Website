"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, FileText, Image as ImageIcon, Loader2, ExternalLink } from "lucide-react";
import { uploadWithProgress } from "@/lib/admin-upload-client";
import { isPdfFile } from "@/lib/file-mime";
import { certifications as staticCertifications } from "@/data/certifications";
import UploadProgress from "./UploadProgress";
import { useToast } from "./ToastProvider";

interface CertificateDoc {
  _id: string;
  name: string;
  issuingBody: string;
  year: string;
  fileUrl: string;
  fileType: "pdf" | "image";
  variant: "iso" | "ce" | "isi" | "msme";
}

const fieldClass =
  "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30";

export default function CertificatesManager() {
  const { toast } = useToast();
  const [items, setItems] = useState<CertificateDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [issuingBody, setIssuingBody] = useState("");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [variant, setVariant] = useState<"iso" | "ce" | "isi" | "msme">("iso");
  const [fileUrl, setFileUrl] = useState("");
  const [filePublicId, setFilePublicId] = useState("");
  const [fileType, setFileType] = useState<"pdf" | "image">("image");
  const [uploading, setUploading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/certificates");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load");
      setItems(data.certificates || []);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to load certificates", "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadPercent(0);
    try {
      const result = await uploadWithProgress(file, "certificates", setUploadPercent);
      setFileUrl(result.url);
      setFilePublicId(result.publicId);
      setFileType(isPdfFile(file) ? "pdf" : "image");
      toast("File uploaded");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Upload failed", "error");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !fileUrl) {
      toast("Please enter a name and upload a certificate file (image or PDF).", "error");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/admin/certificates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          issuingBody: issuingBody.trim() || "Alamdaar Engineering Concern",
          year: year.trim() || String(new Date().getFullYear()),
          variant,
          fileUrl,
          filePublicId,
          fileType,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      toast("Certificate added");
      setName("");
      setIssuingBody("");
      setFileUrl("");
      setFilePublicId("");
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Save failed", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      const res = await fetch(`/api/admin/certificates/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      toast("Certificate deleted");
      await load();
    } catch {
      toast("Delete failed", "error");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Certificates</h1>
        <p className="mt-1 text-sm text-gray-500">
          Add certificate photos or PDFs. They appear in the Certifications section on the About page.
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm space-y-4"
      >
        <h2 className="flex items-center gap-2 text-base font-semibold text-gray-900">
          <Plus className="h-4 w-4 text-accent" /> Add Certificate / Photo
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-gray-700">
            Certificate Name *
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. ISO 9001:2015"
              className={fieldClass}
            />
          </label>
          <label className="block text-sm font-medium text-gray-700">
            Issuing Body
            <input
              value={issuingBody}
              onChange={(e) => setIssuingBody(e.target.value)}
              placeholder="e.g. Bureau Veritas"
              className={fieldClass}
            />
          </label>
          <label className="block text-sm font-medium text-gray-700">
            Year
            <input
              value={year}
              onChange={(e) => setYear(e.target.value)}
              placeholder="2026"
              className={fieldClass}
            />
          </label>
          <label className="block text-sm font-medium text-gray-700">
            Badge Style
            <select
              value={variant}
              onChange={(e) => setVariant(e.target.value as "iso" | "ce" | "isi" | "msme")}
              className={fieldClass}
            >
              <option value="iso">ISO / Document</option>
              <option value="ce">CE Mark</option>
              <option value="isi">ISI</option>
              <option value="msme">MSME</option>
            </select>
          </label>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700">
            Certificate File (Image or PDF) *
            <input
              type="file"
              accept="image/*,.pdf,application/pdf"
              onChange={handleFileChange}
              disabled={uploading}
              className="mt-1 block w-full text-sm"
            />
          </label>
          {uploading && <UploadProgress percent={uploadPercent} />}
          {fileUrl && (
            <p className="mt-2 text-xs font-medium text-green-600">
              File uploaded successfully ({fileType.toUpperCase()})
            </p>
          )}
        </div>
        <button
          type="submit"
          disabled={saving || uploading || !fileUrl}
          className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-primary disabled:opacity-50"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {saving ? "Saving..." : "Add Certificate"}
        </button>
      </form>

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="border-b px-6 py-4">
          <h2 className="text-base font-semibold text-gray-900">
            Uploaded Certificates ({items.length})
          </h2>
        </div>
        {loading ? (
          <div className="flex items-center justify-center py-12 text-gray-500">
            <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading...
          </div>
        ) : items.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-gray-500">
            No custom certificates uploaded yet. Use the form above to add one.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {items.map((cert) => (
              <li
                key={cert._id}
                className="flex flex-wrap items-center justify-between gap-4 px-6 py-4"
              >
                <div className="flex items-center gap-3">
                  {cert.fileType === "pdf" ? (
                    <FileText className="h-8 w-8 shrink-0 text-accent" />
                  ) : (
                    <ImageIcon className="h-8 w-8 shrink-0 text-accent" />
                  )}
                  <div>
                    <p className="font-medium text-gray-900">{cert.name}</p>
                    <p className="text-xs text-gray-500">
                      {cert.issuingBody} • {cert.year}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={cert.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> View
                  </a>
                  <button
                    type="button"
                    onClick={() => handleDelete(cert._id)}
                    className="inline-flex items-center gap-1 rounded border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="border-b px-6 py-4">
          <h2 className="text-base font-semibold text-gray-900">
            Existing Default Certificates ({staticCertifications.length})
          </h2>
          <p className="mt-0.5 text-xs text-gray-500">
            Built-in certificates already shown on the About page.
          </p>
        </div>
        <ul className="divide-y divide-gray-100">
          {staticCertifications.map((cert) => (
            <li
              key={cert.id}
              className="flex flex-wrap items-center justify-between gap-4 px-6 py-4"
            >
              <div className="flex items-center gap-3">
                <FileText className="h-8 w-8 shrink-0 text-accent" />
                <div>
                  <p className="font-medium text-gray-900">{cert.name}</p>
                  <p className="text-xs text-gray-500">
                    {cert.issuingBody} • {cert.year}
                  </p>
                </div>
              </div>
              <a
                href={cert.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
              >
                <ExternalLink className="h-3.5 w-3.5" /> View
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
