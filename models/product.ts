import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { CATEGORY_VALUES, CONDITION_VALUES, STATUS_VALUES } from "@/lib/constants";

const productSchema = new Schema(
  {
    category: { type: String, enum: CATEGORY_VALUES, required: true, default: "celular" },
    brand: { type: String, trim: true, default: "" },
    model: { type: String, trim: true, required: true },
    storage: { type: String, trim: true, default: "" }, // "128 GB"
    color: { type: String, trim: true, default: "" },
    imei: { type: String, trim: true }, // único cuando existe (ver índice abajo)
    batteryHealth: { type: Number, min: 0, max: 100 },
    condition: { type: String, enum: CONDITION_VALUES, default: "usado" },
    checks: {
      icloudFree: { type: Boolean, default: null },
      faceId: { type: Boolean, default: null },
      originalScreen: { type: Boolean, default: null },
      originalBattery: { type: Boolean, default: null },
    },
    details: { type: String, trim: true, default: "" },
    accessories: { type: [String], default: [] },
    photos: { type: [String], default: [] },

    // Pesos colombianos, enteros
    costPrice: { type: Number, min: 0, default: 0 },
    askingPrice: { type: Number, min: 0, default: 0 },
    minPrice: { type: Number, min: 0 },

    owner: { type: Schema.Types.ObjectId, ref: "User", required: true }, // quien puso la plata
    holder: { type: Schema.Types.ObjectId, ref: "User", required: true }, // quien lo tiene físicamente
    stock: { type: Number, min: 0, default: 1 },
    status: { type: String, enum: STATUS_VALUES, default: "disponible", index: true },

    reservation: {
      forName: String,
      phone: String,
      until: Date,
      by: { type: Schema.Types.ObjectId, ref: "User" },
    },

    purchasedFrom: { type: String, trim: true, default: "" },
    purchasedAt: Date,
    soldAt: Date, // última venta que dejó el stock en 0
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

productSchema.index(
  { imei: 1 },
  { unique: true, partialFilterExpression: { imei: { $type: "string", $gt: "" } } },
);
productSchema.index({ holder: 1, status: 1 });
productSchema.index({ updatedAt: -1 });

export type ProductDoc = InferSchemaType<typeof productSchema>;

export const Product: Model<ProductDoc> =
  (models.Product as Model<ProductDoc>) ?? model("Product", productSchema);
