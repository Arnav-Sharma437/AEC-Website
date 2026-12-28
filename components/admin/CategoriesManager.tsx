"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { Plus, Pencil, Trash2, FolderTree, Loader2, X } from "lucide-react";
import {
  CATEGORIES as STATIC_MAIN_CATEGORIES,
  SUB_CATEGORIES as STATIC_SUB_CATEGORIES,
} from "@/data/categories";
import { uploadWithProgress } from "@/lib/admin-upload-client";
import UploadProgress from "./UploadProgress";
import { useToast } from "./ToastProvider";

type Level = "main" | "sub_main" | "sub";

interface CategoryDoc {
  _id: string;
  name: string;
  slug: string;
  level: Level;
  parentSlug: string;
  description: string;
  image: string;
  order: number;
  isStatic?: boolean;
}

const fieldClass =
  "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30";

const LEVEL_LABELS: Record<Level, string> = {
  main: "Main Category",
  sub_main: "Sub-Main Category (Inner)",
  sub: "Sub-Category",
};

function staticImagePath(imageFile?: string) {
  if (!imageFile) return "";
  return `/images/categories/${imageFile}.jpg`;
}

export default function CategoriesManager() {
  const { toast } = useToast();
  const [items, setItems] = useState<CategoryDoc[]>([]);
  const [hiddenStatic, setHiddenStatic] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<CategoryDoc | null>(null);
  const [level, setLevel] = useState<Level>("sub_main");
  const [name, setName] = useState("");
  const [parentSlug, setParentSlug] = useState(STATIC_MAIN_CATEGORIES[0]?.slug || "");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState("");
  const [imagePublicId, setImagePublicId] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/categories");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load");
      setItems(data.categories || []);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to load categories", "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const mainOptions = useMemo(() => {
    const dbMains = items.filter((c) => c.level === "main");
    const staticMains = STATIC_MAIN_CATEGORIES.filter(
      (sc) =>
        !hiddenStatic.has(`static-main-${sc.slug}`) &&
        !dbMains.some((i) => i.slug === sc.slug)
    );
    return [
      ...dbMains.map((c) => ({ slug: c.slug, name: c.name })),
      ...staticMains.map((c) => ({ slug: c.slug, name: c.name })),
    ];
  }, [items, hiddenStatic]);

  const subMainOptions = useMemo(() => {
    const dbSubMains = items.filter((c) => c.level === "sub_main");
    const staticSubMains = STATIC_SUB_CATEGORIES.filter(
      (sc) =>
        !hiddenStatic.has(`static-submain-${sc.categorySlug}-${sc.slug}`) &&
        !dbSubMains.some((i) => i.slug === sc.slug && i.parentSlug === sc.categorySlug)
    );
    return [
      ...dbSubMains.map((c) => ({ slug: c.slug, name: c.name })),
      ...staticSubMains.map((c) => ({ slug: c.slug, name: c.name })),
    ];
  }, [items, hiddenStatic]);

  const parentOptions = level === "sub_main" ? mainOptions : subMainOptions;

  useEffect(() => {
    if (level === "main") {
      setParentSlug("");
    } else if (!parentOptions.some((o) => o.slug === parentSlug)) {
      setParentSlug(parentOptions[0]?.slug || "");
    }
  }, [level, parentOptions, parentSlug]);

  function openNewForm() {
    setEditing(null);
    setLevel("sub_main");
    setName("");
    setDescription("");
    setImage("");
    setImagePublicId("");
    setShowForm(true);
  }

  function openEditForm(c: CategoryDoc) {
    setEditing(c);
    setLevel(c.level);
    setName(c.name);
    setParentSlug(c.parentSlug);
    setDescription(c.description || "");
    setImage(c.image || "");
    setImagePublicId("");
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function closeForm() {
    setShowForm(false);
    setEditing(null);
  }

  async function handleImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadPercent(0);
    try {
      const data = await uploadWithProgress(file, "categories", setUploadPercent);
      setImage(data.url);
      setImagePublicId(data.publicId);
      toast("Category image uploaded");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Upload failed", "error");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      toast("Category name is required", "error");
      return;
    }
    if (level !== "main" && !parentSlug) {
      toast("Please select a parent category", "error");
      return;
    }
    setSaving(true);
    try {
      if (editing && !editing.isStatic) {
        const res = await fetch(`/api/admin/categories/${editing._id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            level,
            parentSlug: level === "main" ? "" : parentSlug,
            description: level === "main" ? description.trim() : "",
            image,
            ...(imagePublicId ? { imagePublicId } : {}),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Update failed");
        toast(`${LEVEL_LABELS[level]} updated`);
      } else {
        const res = await fetch("/api/admin/categories", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            slug: editing?.slug,
            level,
            parentSlug: level === "main" ? "" : parentSlug,
            description: level === "main" ? description.trim() : "",
            image,
            imagePublicId,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Save failed");
        toast(editing ? `${LEVEL_LABELS[level]} updated` : `${LEVEL_LABELS[level]} added`);
      }
      closeForm();
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Save failed", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(c: CategoryDoc) {
    if (c.isStatic) {
      setHiddenStatic((prev) => {
        const next = new Set(prev);
        next.add(c._id);
        return next;
      });
      toast("Category removed from view");
      return;
    }
    try {
      const res = await fetch(`/api/admin/categories/${c._id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      toast("Category deleted");
      await load();
    } catch {
      toast("Delete failed", "error");
    }
  }

  const grouped: Record<Level, CategoryDoc[]> = {
    main: [
      ...items.filter((c) => c.level === "main"),
      ...STATIC_MAIN_CATEGORIES.filter(
        (sc) =>
          !hiddenStatic.has(`static-main-${sc.slug}`) &&
          !items.some((i) => i.level === "main" && i.slug === sc.slug)
      ).map((sc) => ({
        _id: `static-main-${sc.slug}`,
        name: sc.name,
        slug: sc.slug,
        level: "main" as const,
        parentSlug: "",
        description: sc.description,
        image: staticImagePath(sc.imageFile),
        order: 0,
        isStatic: true,
      })),
    ],
    sub_main: [
      ...items.filter((c) => c.level === "sub_main"),
      ...STATIC_SUB_CATEGORIES.filter(
        (sc) =>
          !hiddenStatic.has(`static-submain-${sc.categorySlug}-${sc.slug}`) &&
          !items.some(
            (i) => i.level === "sub_main" && i.slug === sc.slug && i.parentSlug === sc.categorySlug
          )
      ).map((sc) => ({
        _id: `static-submain-${sc.categorySlug}-${sc.slug}`,
        name: sc.name,
        slug: sc.slug,
        level: "sub_main" as const,
        parentSlug: sc.categorySlug,
        description: "",
        image: "",
        order: 0,
        isStatic: true,
      })),
    ],
    sub: items.filter((c) => c.level === "sub"),
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
            <FolderTree className="h-6 w-6 text-accent" /> Categories
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage Main Categories, Sub-Main (inner) Categories, and Sub-Categories with images.
          </p>
        </div>
        <button
          type="button"
          onClick={() => (showForm ? closeForm() : openNewForm())}
          className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-primary shadow-sm hover:opacity-90"
        >
          {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showForm ? "Close Form" : "Add New Category"}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-gray-200 bg-white p-6 shadow-sm"
        >
          <h2 className="flex items-center gap-2 text-base font-semibold text-gray-900">
            {editing ? <Pencil className="h-4 w-4 text-accent" /> : <Plus className="h-4 w-4 text-accent" />}
            {editing ? `Edit ${LEVEL_LABELS[level]}` : "Add Category"}
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium text-gray-700">
              Level *
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as Level)}
                className={fieldClass}
              >
                <option value="main">Main Category</option>
                <option value="sub_main">Sub-Main Category (Inner)</option>
                <option value="sub">Sub-Category</option>
              </select>
            </label>

            <label className="block text-sm font-medium text-gray-700">
              Name *
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Electric Chain Hoist"
                className={fieldClass}
              />
            </label>

            {level !== "main" && (
              <label className="block text-sm font-medium text-gray-700 sm:col-span-2">
                Parent {level === "sub_main" ? "Main Category" : "Sub-Main Category"} *
                <select
                  required
                  value={parentSlug}
                  onChange={(e) => setParentSlug(e.target.value)}
                  className={fieldClass}
                >
                  {parentOptions.length === 0 ? (
                    <option value="">Create a parent category first</option>
                  ) : (
                    parentOptions.map((p) => (
                      <option key={p.slug} value={p.slug}>
                        {p.name}
                      </option>
                    ))
                  )}
                </select>
              </label>
            )}

            {level === "main" && (
              <label className="block text-sm font-medium text-gray-700 sm:col-span-2">
                Description (shown only on Main Category cards)
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short description..."
                  className={fieldClass}
                />
              </label>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">
              Category Image (upload to update)
              <input
                type="file"
                accept="image/*"
                onChange={handleImage}
                disabled={uploading}
                className="mt-1 block w-full text-sm"
              />
            </label>
            {uploading && <UploadProgress percent={uploadPercent} />}
            {image && (
              <Image
                src={image}
                alt="Preview"
                width={200}
                height={120}
                unoptimized
                className="mt-2 h-24 w-40 rounded-lg border object-cover"
              />
            )}
          </div>

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={saving || uploading}
              className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-primary disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving ? "Saving..." : editing ? "Save Changes" : `Add ${LEVEL_LABELS[level]}`}
            </button>
            <button
              type="button"
              onClick={closeForm}
              className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {(["main", "sub_main", "sub"] as Level[]).map((lvl) => (
        <div key={lvl} className="rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="border-b px-6 py-4">
            <h2 className="text-base font-semibold text-gray-900">
              {LEVEL_LABELS[lvl]} ({grouped[lvl].length})
            </h2>
          </div>
          {loading ? (
            <div className="flex items-center justify-center py-8 text-gray-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading...
            </div>
          ) : grouped[lvl].length === 0 ? (
            <p className="px-6 py-6 text-sm text-gray-500">
              No {LEVEL_LABELS[lvl].toLowerCase()} entries added yet.
            </p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {grouped[lvl].map((c) => (
                <li key={c._id} className="flex flex-wrap items-center justify-between gap-4 px-6 py-3">
                  <div className="flex items-center gap-3">
                    {c.image ? (
                      <Image
                        src={c.image}
                        alt={c.name}
                        width={64}
                        height={44}
                        unoptimized
                        className="h-11 w-16 rounded border object-cover"
                      />
                    ) : (
                      <div className="flex h-11 w-16 items-center justify-center rounded border bg-gray-50 text-[10px] text-gray-400">
                        No img
                      </div>
                    )}
                    <div>
                      <p className="font-medium text-gray-900">{c.name}</p>
                      <p className="text-xs text-gray-500">
                        slug: {c.slug}
                        {c.parentSlug ? ` • parent: ${c.parentSlug}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditForm(c)}
                      className="inline-flex items-center gap-1 rounded border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(c)}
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
      ))}
    </div>
  );
}
