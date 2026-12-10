import { connectDB } from "@/lib/server/db";
import { Product } from "@/models/product";
import { User } from "@/models/user";

/** Fila de la lista de miembros. Objeto plano: pasa a Client Components. */
export type MemberRow = {
  id: string;
  name: string;
  username: string;
  phone: string;
  isAdmin: boolean;
  banned: boolean;
  /** Productos que tiene en la mano ahora (todo lo que no está vendido). */
  holding: number;
};

function isAdminRole(role: unknown) {
  // Better Auth guarda varios roles como "admin,user".
  return typeof role === "string" && role.split(",").map((r) => r.trim()).includes("admin");
}

/** Activos primero, desactivados al final; dentro de cada grupo, por nombre. */
export async function getMembers(): Promise<MemberRow[]> {
  await connectDB();
  const [users, holdings] = await Promise.all([
    User.find({}, { name: 1, username: 1, displayUsername: 1, phone: 1, role: 1, banned: 1 })
      .collation({ locale: "es", strength: 1 })
      .sort({ name: 1 })
      .lean(),
    Product.aggregate<{ _id: unknown; count: number }>([
      { $match: { status: { $ne: "vendido" } } },
      { $group: { _id: "$holder", count: { $sum: 1 } } },
    ]),
  ]);

  const holdingBy = new Map(holdings.map((h) => [String(h._id), h.count]));

  const rows = users.map<MemberRow>((u) => ({
    id: String(u._id),
    name: u.name,
    username: u.displayUsername || u.username || "",
    phone: u.phone ?? "",
    isAdmin: isAdminRole(u.role),
    banned: u.banned === true,
    holding: holdingBy.get(String(u._id)) ?? 0,
  }));

  // sort estable: conserva el orden por nombre dentro de cada grupo.
  return rows.sort((a, b) => Number(a.banned) - Number(b.banned));
}
