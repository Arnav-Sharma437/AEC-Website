import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { Certificate } from "@/models/Certificate";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await connectDB();
    const list = await Certificate.find().sort({ createdAt: -1 }).lean();
    return NextResponse.json({
      certificates: list.map((c) => ({
        id: String(c._id),
        name: c.name,
        issuingBody: c.issuingBody,
        year: c.year,
        fileUrl: c.fileUrl,
        fileType: c.fileType,
        variant: c.variant,
      })),
    });
  } catch (err) {
    console.error("[GET /api/certificates]", err);
    return NextResponse.json({ certificates: [] });
  }
}
