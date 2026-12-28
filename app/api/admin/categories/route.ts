import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { Category } from "@/models/Category";
import { requireAdminSession } from "@/lib/admin-api";
import { slugify } from "@/lib/slug";

export async function GET() {
  const { error } = await requireAdminSession();
  if (error) return error;

  try {
    await connectDB();
    const categories = await Category.find()
      .sort({ level: 1, order: 1, createdAt: 1 })
      .lean();
    return NextResponse.json({ categories });
  } catch (err) {
    console.error("[GET /api/admin/categories]", err);
    return NextResponse.json({ error: "Failed to load categories" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const { error } = await requireAdminSession();
  if (error) return error;

  try {
    const body = await request.json();
    const name = String(body.name || "").trim();
    const level = body.level as "main" | "sub_main" | "sub";
    const parentSlug = String(body.parentSlug || "").trim();

    if (!name || !["main", "sub_main", "sub"].includes(level)) {
      return NextResponse.json(
        { error: "Name and valid level (main, sub_main, sub) are required" },
        { status: 400 }
      );
    }

    if (level !== "main" && !parentSlug) {
      return NextResponse.json(
        { error: "Parent category is required for sub-main and sub categories" },
        { status: 400 }
      );
    }

    await connectDB();
    let slug = body.slug ? slugify(String(body.slug)) : slugify(name);
    const existing = await Category.findOne({ slug, level, parentSlug });
    if (existing) {
      slug = `${slug}-${Date.now()}`;
    }

    const created = await Category.create({
      name,
      slug,
      level,
      parentSlug: level === "main" ? "" : parentSlug,
      description: String(body.description || "").trim(),
      image: String(body.image || "").trim(),
      imagePublicId: String(body.imagePublicId || "").trim(),
      order: Number(body.order) || 0,
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("[POST /api/admin/categories]", err);
    return NextResponse.json({ error: "Failed to create category" }, { status: 500 });
  }
}
