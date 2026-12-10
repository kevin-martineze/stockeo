import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { CATEGORY_VALUES, PAYMENT_METHOD_VALUES } from "@/lib/constants";

/**
 * Una venta. Un celular (stock 1) genera una; un accesorio con stock 5 puede generar varias.
 * Guarda una foto del producto al momento de vender para que el historial no cambie si luego se edita.
 */
const saleSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    snapshot: {
      title: { type: String, required: true }, // "iPhone 16 Pro 128 GB"
      category: { type: String, enum: CATEGORY_VALUES },
      photo: String,
      imei: String,
    },
    quantity: { type: Number, min: 1, default: 1 },
    unitPrice: { type: Number, min: 0, required: true },
    unitCost: { type: Number, min: 0, default: 0 },
    total: { type: Number, min: 0, required: true }, // unitPrice * quantity
    profit: { type: Number, required: true }, // total - unitCost * quantity

    owner: { type: Schema.Types.ObjectId, ref: "User", required: true },
    holder: { type: Schema.Types.ObjectId, ref: "User", required: true }, // quien lo tenía al vender
    soldBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    buyerName: { type: String, trim: true, default: "" },
    buyerPhone: { type: String, trim: true, default: "" },
    method: { type: String, enum: PAYMENT_METHOD_VALUES, default: "efectivo" },
    warrantyDays: { type: Number, min: 0, default: 0 },
    note: { type: String, trim: true, default: "" },
    soldAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true },
);

export type SaleDoc = InferSchemaType<typeof saleSchema>;

export const Sale: Model<SaleDoc> = (models.Sale as Model<SaleDoc>) ?? model("Sale", saleSchema);
