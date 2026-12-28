import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { Category } from "@/models/Category";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await connectDB();
    const list = await Category.find()
      .sort({ level: 1, order: 1, createdAt: 1 })
      .lean();
    return NextResponse.json({
      categories: list.map((c) => ({
        _id: String(c._id),
        name: c.name,
        slug: c.slug,
        level: c.level,
        parentSlug: c.parentSlug,
        description: c.description,
        image: c.image,
        order: c.order,
      })),
    });
  } catch (err) {
    console.error("[GET /api/categories]", err);
    return NextResponse.json({ categories: [] });
  }
}
