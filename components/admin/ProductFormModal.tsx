"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { X, Loader2 } from "lucide-react";
import {
  CATEGORIES,
  getSubCategoriesByCategory,
  isEnquiryOnlyCategory,
} from "@/data/categories";
import { uploadWithProgress } from "@/lib/admin-upload-client";
import { resolveProductImage, PRODUCT_PLACEHOLDER } from "@/lib/products-api";
import { normalizeStockFields } from "@/lib/product-stock";
import UploadProgress from "./UploadProgress";
import { useToast } from "./ToastProvider";

export interface ProductFormData {
  _id?: string;
  name: string;
  category: string;
  subCategory: string;
  description: string;
  price: string;
  image: string;
  imagePublicId: string;
  quantity: number;
  inStock: boolean;
}

interface ProductFormModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (data: ProductFormData) => Promise<boolean>;
  initial?: ProductFormData | null;
  title: string;
}

const PRODUCT_CATEGORIES = CATEGORIES;

const empty: ProductFormData = {
  name: "",
  category: PRODUCT_CATEGORIES[0]?.slug || "lifting-solutions",
  subCategory: getSubCategoriesByCategory(PRODUCT_CATEGORIES[0]?.slug || "lifting-solutions")[0]
    ?.slug || "",
  description: "",
  price: "XXX",
  image: "",
  imagePublicId: "",
  quantity: 1,
  inStock: true,
};

const fieldClass =
  "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-gray-900 shadow-sm placeholder:text-gray-400 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30";

export default function ProductFormModal({
  open,
  onClose,
  onSave,
  initial,
  title,
}: ProductFormModalProps) {
  const { toast } = useToast();
  const [form, setForm] = useState<ProductFormData>(empty);
  const [imagePreview, setImagePreview] = useState("");
  const [uploadPercent, setUploadPercent] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [dbCategories, setDbCategories] = useState<
    { _id: string; name: string; slug: string; level: "main" | "sub_main" | "sub"; parentSlug: string }[]
  >([]);
  const [selectedSubMain, setSelectedSubMain] = useState("");

  useEffect(() => {
    if (!open) return;
    fetch("/api/categories")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.categories) setDbCategories(data.categories);
      })
      .catch(() => {});
  }, [open]);

  const mainCategoryOptions = useMemo(() => {
    const fromDb = dbCategories.filter((c) => c.level === "main");
    const fromStatic = PRODUCT_CATEGORIES.filter(
      (sc) => !fromDb.some((c) => c.slug === sc.slug)
    ).map((sc) => ({ slug: sc.slug, name: sc.name }));
    return [...fromDb.map((c) => ({ slug: c.slug, name: c.name })), ...fromStatic];
  }, [dbCategories]);

  const subMainOptions = useMemo(() => {
    const fromDb = dbCategories.filter(
      (c) => c.level === "sub_main" && c.parentSlug === form.category
    );
    const fromStatic = getSubCategoriesByCategory(form.category)
      .filter((s) => !fromDb.some((c) => c.slug === s.slug))
      .map((s) => ({ slug: s.slug, name: s.name }));
    return [...fromDb.map((c) => ({ slug: c.slug, name: c.name })), ...fromStatic];
  }, [dbCategories, form.category]);

  const subCategoryOptions = useMemo(() => {
    if (!selectedSubMain) return [];
    return dbCategories
      .filter((c) => c.level === "sub" && c.parentSlug === selectedSubMain)
      .map((c) => ({ slug: c.slug, name: c.name }));
  }, [dbCategories, selectedSubMain]);

  useEffect(() => {
    if (!open) return;
    const next = initial || empty;
    setForm(next);
    setSelectedSubMain(next.subCategory || "");
    setImagePreview(next.image ? resolveProductImage(next.image) : "");
  }, [open, initial]);

  useEffect(() => {
    if (!open) return;
    if (subMainOptions.some((s) => s.slug === selectedSubMain)) return;
    const first = subMainOptions[0]?.slug || "";
    setSelectedSubMain(first);
    setForm((f) => ({ ...f, subCategory: first }));
  }, [open, subMainOptions, selectedSubMain]);

  function updateStock(patch: { quantity?: number; inStock?: boolean }) {
    const stock = normalizeStockFields(patch, {
      quantity: form.quantity,
      inStock: form.inStock,
    });
    setForm((f) => ({ ...f, ...stock }));
  }

  if (!open) return null;

  async function handleImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImagePreview(URL.createObjectURL(file));
    setUploading(true);
    setUploadPercent(0);
    try {
      const data = await uploadWithProgress(file, "products", setUploadPercent);
      setForm((f) => ({
        ...f,
        image: data.url,
        imagePublicId: data.publicId,
      }));
      setImagePreview(data.url);
      toast("Image uploaded");
    } catch (err) {
      setImagePreview(form.image ? resolveProductImage(form.image) : "");
      toast(err instanceof Error ? err.message : "Image upload failed", "error");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (subCategoryOptions.length > 0 && !form.subCategory) {
      toast("Please select a sub-category", "error");
      return;
    }
    setSaving(true);
    const effectiveSub = form.subCategory || selectedSubMain || form.category;
    const ok = await onSave({ ...form, subCategory: effectiveSub, quantity: 1, inStock: true });
    setSaving(false);
    if (ok) {
      toast(form._id ? "Product updated" : "Product created");
      onClose();
    }
  }

  const previewSrc =
    imagePreview || (form.image ? resolveProductImage(form.image) : PRODUCT_PLACEHOLDER);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b px-6 py-4">
          <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1 hover:bg-gray-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4 bg-white p-6">
          <label className="block text-sm font-medium text-gray-800">
            Name *
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={fieldClass}
            />
          </label>
          <label className="block text-sm font-medium text-gray-800">
            Main Category *
            <select
              value={form.category}
              onChange={(e) => {
                setSelectedSubMain("");
                setForm({
                  ...form,
                  category: e.target.value,
                  subCategory: "",
                });
              }}
              className={fieldClass}
            >
              {mainCategoryOptions.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-gray-800">
            Sub-Main Category {subMainOptions.length > 0 ? "*" : "(optional)"}
            <select
              disabled={subMainOptions.length === 0}
              value={selectedSubMain}
              onChange={(e) => {
                setSelectedSubMain(e.target.value);
                setForm({ ...form, subCategory: e.target.value });
              }}
              className={fieldClass}
            >
              {subMainOptions.length === 0 ? (
                <option value="">No sub-main categories</option>
              ) : (
                subMainOptions.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.name}
                  </option>
                ))
              )}
            </select>
          </label>
          <label className="block text-sm font-medium text-gray-800">
            Sub-Category {subCategoryOptions.length > 0 ? "*" : "(optional)"}
            <select
              disabled={subCategoryOptions.length === 0}
              value={form.subCategory}
              onChange={(e) => setForm({ ...form, subCategory: e.target.value })}
              className={fieldClass}
            >
              {subCategoryOptions.length === 0 ? (
                <option value="">No sub-categories</option>
              ) : (
                subCategoryOptions.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.name}
                  </option>
                ))
              )}
            </select>
          </label>
          <label className="block text-sm font-medium text-gray-800">
            Description
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={fieldClass}
            />
          </label>
          <label className="block text-sm font-medium text-gray-800">
            Price
            <input
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              className={fieldClass}
            />
          </label>
          <div>
            <label className="block text-sm font-medium text-gray-800">
              Product image
              <input
                type="file"
                accept="image/*"
                onChange={handleImage}
                disabled={uploading}
                className="mt-1 block w-full text-sm"
              />
            </label>
            {uploading && <UploadProgress percent={uploadPercent} />}
            <Image
              src={previewSrc}
              alt="Preview"
              width={280}
              height={200}
              className="mt-3 max-h-48 w-full rounded-lg border border-gray-200 object-contain bg-gray-50"
              unoptimized
              onError={() => setImagePreview(PRODUCT_PLACEHOLDER)}
            />
            <p className="mt-1 text-xs text-gray-500">Current image preview</p>
          </div>
          <div className="flex gap-3 border-t pt-4">
            <button
              type="submit"
              disabled={saving || uploading}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-accent py-2.5 font-semibold text-primary disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving ? "Saving..." : form._id ? "Save Changes" : "Create Product"}
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium hover:bg-gray-50"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
