import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { Certificate } from "@/models/Certificate";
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
    const deleted = await Certificate.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json({ error: "Certificate not found" }, { status: 404 });
    }
    if (deleted.filePublicId) {
      await deleteFromCloudinary(deleted.filePublicId);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/admin/certificates]", err);
    return NextResponse.json({ error: "Failed to delete certificate" }, { status: 500 });
  }
}
