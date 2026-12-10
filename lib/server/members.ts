import { User } from "@/models/user";
import { connectDB } from "./db";
import type { MemberRef } from "@/lib/types";

/** Miembros activos (no desactivados), para selects de dueño/poseedor y filtros. */
export async function listActiveMembers(): Promise<MemberRef[]> {
  await connectDB();
  const users = await User.find({ banned: { $ne: true } }, { name: 1 }).sort({ name: 1 }).lean();
  return users.map((u) => ({ id: String(u._id), name: u.name }));
}

export async function countUsers() {
  await connectDB();
  return User.countDocuments();
}
