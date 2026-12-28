import mongoose, { Schema, type Model, type Document } from "mongoose";

export type CategoryLevel = "main" | "sub_main" | "sub";

export interface ICategory extends Document {
  name: string;
  slug: string;
  level: CategoryLevel;
  parentSlug: string;
  description: string;
  image: string;
  imagePublicId: string;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

const CategorySchema = new Schema<ICategory>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true },
    level: { type: String, enum: ["main", "sub_main", "sub"], required: true },
    parentSlug: { type: String, default: "", trim: true },
    description: { type: String, default: "", trim: true },
    image: { type: String, default: "", trim: true },
    imagePublicId: { type: String, default: "", trim: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

CategorySchema.index({ level: 1, parentSlug: 1, order: 1 });

export const Category: Model<ICategory> =
  mongoose.models.Category ||
  mongoose.model<ICategory>("Category", CategorySchema);
