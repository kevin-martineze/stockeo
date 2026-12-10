import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/** Un navegador o celular donde un miembro activó las notificaciones. Un miembro puede tener varios. */
const pushSubscriptionSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    endpoint: { type: String, required: true, unique: true },
    keys: {
      p256dh: { type: String, required: true },
      auth: { type: String, required: true },
    },
    userAgent: { type: String, default: "" },
  },
  { timestamps: true },
);

export type PushSubscriptionDoc = InferSchemaType<typeof pushSubscriptionSchema>;

export const PushSubscriptionModel: Model<PushSubscriptionDoc> =
  (models.PushSubscription as Model<PushSubscriptionDoc>) ??
  model("PushSubscription", pushSubscriptionSchema);
