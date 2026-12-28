import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { Category } from "@/models/Category";
import { requireAdminSession } from "@/lib/admin-api";
import { deleteFromCloudinary } from "@/lib/cloudinary";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdminSession();
  if (error) return error;

  try {
    const { id } = await params;
    await connectDB();
    const deleted = await Category.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }
    if (deleted.imagePublicId) {
      await deleteFromCloudinary(deleted.imagePublicId, "image");
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/admin/categories]", err);
    return NextResponse.json({ error: "Failed to delete category" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdminSession();
  if (error) return error;

  try {
    const { id } = await params;
    const body = await request.json();
    await connectDB();
    const update: Record<string, unknown> = {};
    if (body.name !== undefined) update.name = String(body.name).trim();
    if (body.level !== undefined && ["main", "sub_main", "sub"].includes(body.level)) {
      update.level = body.level;
    }
    if (body.parentSlug !== undefined) update.parentSlug = String(body.parentSlug).trim();
    if (body.description !== undefined) update.description = String(body.description).trim();
    if (body.image !== undefined) update.image = String(body.image).trim();
    if (body.imagePublicId !== undefined) update.imagePublicId = String(body.imagePublicId).trim();
    if (body.order !== undefined) update.order = Number(body.order) || 0;

    const updated = await Category.findByIdAndUpdate(id, update, { new: true });
    if (!updated) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (err) {
    console.error("[PATCH /api/admin/categories]", err);
    return NextResponse.json({ error: "Failed to update category" }, { status: 500 });
  }
}
