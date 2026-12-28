import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { Certificate } from "@/models/Certificate";
import { requireAdminSession } from "@/lib/admin-api";

export async function GET() {
  const { error } = await requireAdminSession();
  if (error) return error;

  try {
    await connectDB();
    const certificates = await Certificate.find().sort({ createdAt: -1 }).lean();
    return NextResponse.json({ certificates });
  } catch (err) {
    console.error("[GET /api/admin/certificates]", err);
    return NextResponse.json({ error: "Failed to load certificates" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const { error } = await requireAdminSession();
  if (error) return error;

  try {
    const body = await request.json();
    if (!body.name || !body.fileUrl) {
      return NextResponse.json(
        { error: "Name and file upload are required" },
        { status: 400 }
      );
    }

    await connectDB();
    const cert = await Certificate.create({
      name: String(body.name).trim(),
      issuingBody: String(body.issuingBody || "Alamdaar Engineering Concern").trim(),
      year: String(body.year || new Date().getFullYear()).trim(),
      fileUrl: String(body.fileUrl).trim(),
      filePublicId: String(body.filePublicId || ""),
      fileType: body.fileType === "pdf" ? "pdf" : "image",
      variant: ["iso", "ce", "isi", "msme"].includes(body.variant)
        ? body.variant
        : "iso",
    });

    return NextResponse.json(cert, { status: 201 });
  } catch (err) {
    console.error("[POST /api/admin/certificates]", err);
    return NextResponse.json({ error: "Failed to create certificate" }, { status: 500 });
  }
}
