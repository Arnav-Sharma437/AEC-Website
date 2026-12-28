import mongoose, { Schema, type Model, type Document } from "mongoose";

export interface ICertificate extends Document {
  name: string;
  issuingBody: string;
  year: string;
  fileUrl: string;
  filePublicId?: string;
  fileType: "pdf" | "image";
  variant: "iso" | "ce" | "isi" | "msme";
  createdAt: Date;
  updatedAt: Date;
}

const CertificateSchema = new Schema<ICertificate>(
  {
    name: { type: String, required: true, trim: true },
    issuingBody: { type: String, default: "Alamdaar Engineering Concern", trim: true },
    year: { type: String, default: () => String(new Date().getFullYear()), trim: true },
    fileUrl: { type: String, required: true, trim: true },
    filePublicId: { type: String, default: "" },
    fileType: { type: String, enum: ["pdf", "image"], default: "image" },
    variant: { type: String, enum: ["iso", "ce", "isi", "msme"], default: "iso" },
  },
  { timestamps: true }
);

export const Certificate: Model<ICertificate> =
  mongoose.models.Certificate ||
  mongoose.model<ICertificate>("Certificate", CertificateSchema);
