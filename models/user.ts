import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/**
 * Vista de SOLO LECTURA de la colección `user` que administra Better Auth.
 * Sirve para `populate` (dueño, poseedor, vendedor) y listados.
 * Para crear, editar o desactivar usuarios usa `auth.api.*` (plugin admin), nunca este modelo.
 */
const userSchema = new Schema(
  {
    name: { type: String, required: true },
    username: String,
    displayUsername: String,
    email: String,
    role: { type: String, default: "member" },
    banned: { type: Boolean, default: false },
    phone: String,
    image: String,
  },
  { collection: "user", strict: false, timestamps: true },
);

export type UserDoc = InferSchemaType<typeof userSchema>;

export const User: Model<UserDoc> = (models.User as Model<UserDoc>) ?? model("User", userSchema);
