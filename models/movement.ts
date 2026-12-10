import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { MOVEMENT_TYPES } from "@/lib/constants";

/** Historial de cada producto: quién hizo qué y cuándo. Solo se agregan, nunca se editan. */
const movementSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    type: { type: String, enum: MOVEMENT_TYPES, required: true },
    by: { type: Schema.Types.ObjectId, ref: "User", required: true },
    /** Texto listo para mostrar: "Pasó de Kevin a Saúl", "Precio: $3.200.000 → $3.000.000" */
    summary: { type: String, required: true },
    from: Schema.Types.Mixed,
    to: Schema.Types.Mixed,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

movementSchema.index({ createdAt: -1 });

export type MovementDoc = InferSchemaType<typeof movementSchema>;

export const Movement: Model<MovementDoc> =
  (models.Movement as Model<MovementDoc>) ?? model("Movement", movementSchema);
