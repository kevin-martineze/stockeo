/**
 * Datos de prueba para desarrollo. Uso: pnpm seed
 * Crea 4 cuentas (si no existen) y ~12 productos con ventas e historial.
 * Contraseña de todas las cuentas demo: vitrina123
 */
import mongoose from "mongoose";
import type { ProductStatus } from "../lib/constants";
import { auth, internalEmail } from "../lib/server/auth";
import { connectDB } from "../lib/server/db";
import { Movement } from "../models/movement";
import { Product, type ProductDoc } from "../models/product";
import { Sale } from "../models/sale";
import { User } from "../models/user";

const PASSWORD = "vitrina123";
const MEMBERS = [
  { name: "Admin Demo", username: "admin", role: "admin" as const, phone: "3001112233" },
  { name: "Andrés Gómez", username: "andres", role: "user" as const, phone: "3104445566" },
  { name: "Camila Ríos", username: "camila", role: "user" as const, phone: "3157778899" },
  { name: "Julián Peña", username: "julian", role: "user" as const, phone: "3209990011" },
];

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);

async function main() {
  // Solo datos de prueba en una base local: nunca llenar producción con productos falsos.
  const uri = process.env.MONGODB_URI ?? "";
  if (!/^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(uri)) {
    console.error("pnpm seed solo corre contra una base local (mongodb://127.0.0.1 o localhost).");
    process.exit(1);
  }
  await connectDB();

  const ids: Record<string, string> = {};
  for (const m of MEMBERS) {
    const existing = await User.findOne({ username: m.username }).lean();
    if (existing) {
      ids[m.username] = String(existing._id);
      continue;
    }
    const { user } = await auth.api.createUser({
      body: {
        email: internalEmail(m.username),
        password: PASSWORD,
        name: m.name,
        role: m.role,
        data: { username: m.username, displayUsername: m.username, phone: m.phone },
      },
    });
    ids[m.username] = user.id;
    console.log(`Cuenta creada: ${m.username}`);
  }

  if (await Product.exists({})) {
    console.log("Ya hay productos; no se agregan más.");
    return;
  }

  const { admin, andres, camila, julian } = ids as Record<string, string>;
  const products = [
    { category: "celular", brand: "Apple", model: "iPhone 16 Pro", storage: "128 GB", color: "Titanio natural", batteryHealth: 88, condition: "como_nuevo", costPrice: 2_900_000, askingPrice: 3_350_000, owner: admin, holder: andres, imei: "356789101234567", checks: { icloudFree: true, faceId: true, originalScreen: true, originalBattery: true }, accessories: ["caja", "cable"], createdAt: daysAgo(3) },
    { category: "celular", brand: "Apple", model: "iPhone 13", storage: "128 GB", color: "Medianoche", batteryHealth: 84, condition: "usado", costPrice: 1_350_000, askingPrice: 1_650_000, owner: camila, holder: camila, details: "Rayón leve en la esquina inferior.", createdAt: daysAgo(22) },
    { category: "celular", brand: "Apple", model: "iPhone 15 Pro Max", storage: "256 GB", color: "Titanio azul", batteryHealth: 91, condition: "como_nuevo", costPrice: 3_600_000, askingPrice: 4_100_000, minPrice: 3_900_000, owner: andres, holder: andres, createdAt: daysAgo(6) },
    { category: "celular", brand: "Samsung", model: "Galaxy S23 Ultra", storage: "512 GB", color: "Negro", batteryHealth: null, condition: "como_nuevo", costPrice: 2_400_000, askingPrice: 2_800_000, owner: julian, holder: julian, createdAt: daysAgo(30) },
    { category: "celular", brand: "Apple", model: "iPhone 14 Pro", storage: "256 GB", color: "Morado", batteryHealth: 79, condition: "con_detalles", costPrice: 1_900_000, askingPrice: 2_250_000, owner: admin, holder: camila, details: "Cambio de pantalla (genérica). Face ID funciona.", checks: { icloudFree: true, faceId: true, originalScreen: false, originalBattery: true }, status: "reparacion", createdAt: daysAgo(12) },
    { category: "celular", brand: "Apple", model: "iPhone 12", storage: "64 GB", color: "Blanco", batteryHealth: 86, condition: "usado", costPrice: 850_000, askingPrice: 1_100_000, owner: andres, holder: julian, status: "apartado", reservation: { forName: "Laura (prima de Julián)", phone: "3001234567", until: daysAgo(-2) }, createdAt: daysAgo(9) },
    { category: "reloj", brand: "Apple", model: "Apple Watch Series 9", storage: "45 mm", color: "Medianoche", batteryHealth: 97, condition: "como_nuevo", costPrice: 1_150_000, askingPrice: 1_400_000, owner: camila, holder: andres, createdAt: daysAgo(2) },
    { category: "audio", brand: "Apple", model: "AirPods Pro 2", storage: "", color: "Blanco", condition: "nuevo", costPrice: 650_000, askingPrice: 850_000, owner: admin, holder: admin, stock: 3, createdAt: daysAgo(18) },
    { category: "accesorio", brand: "Apple", model: "Cargador 20 W USB-C", storage: "", color: "Blanco", condition: "nuevo", costPrice: 45_000, askingPrice: 80_000, owner: julian, holder: julian, stock: 8, createdAt: daysAgo(40) },
    { category: "tablet", brand: "Apple", model: "iPad Air 5", storage: "64 GB", color: "Gris espacial", batteryHealth: 93, condition: "usado", costPrice: 1_700_000, askingPrice: 2_050_000, owner: andres, holder: camila, createdAt: daysAgo(1) },
  ];

  for (const p of products) {
    // Datos de prueba sueltos: Mongoose valida y castea al guardar.
    const doc = await Product.create({
      ...p,
      status: (p.status ?? "disponible") as ProductStatus,
      createdBy: p.owner,
    } as unknown as ProductDoc);
    await Movement.create({ product: doc._id, type: "creado", by: p.owner, summary: "Lo agregó al inventario", createdAt: p.createdAt });
  }

  // Dos vendidos con su venta registrada
  const sold = [
    { model: "iPhone 13 Pro", storage: "256 GB", color: "Grafito", batteryHealth: 87, cost: 1_900_000, price: 2_300_000, owner: camila, holder: andres, soldBy: andres, buyer: "Felipe", days: 4 },
    { model: "iPhone 11", storage: "128 GB", color: "Negro", batteryHealth: 82, cost: 700_000, price: 950_000, owner: admin, holder: admin, soldBy: admin, buyer: "Don Carlos", days: 15 },
  ];
  for (const s of sold) {
    const doc = await Product.create({
      category: "celular", brand: "Apple", model: s.model, storage: s.storage, color: s.color, batteryHealth: s.batteryHealth,
      condition: "usado", costPrice: s.cost, askingPrice: s.price, owner: s.owner, holder: s.holder, stock: 0,
      status: "vendido", soldAt: daysAgo(s.days), createdBy: s.owner, createdAt: daysAgo(s.days + 10),
    });
    await Sale.create({
      product: doc._id, snapshot: { title: `${s.model} ${s.storage}`, category: "celular" },
      quantity: 1, unitPrice: s.price, unitCost: s.cost, total: s.price, profit: s.price - s.cost,
      owner: s.owner, holder: s.holder, soldBy: s.soldBy, buyerName: s.buyer, method: "transferencia",
      warrantyDays: 15, soldAt: daysAgo(s.days),
    });
    await Movement.create({ product: doc._id, type: "creado", by: s.owner, summary: "Lo agregó al inventario", createdAt: daysAgo(s.days + 10) });
    await Movement.create({ product: doc._id, type: "vendido", by: s.soldBy, summary: `Vendido a ${s.buyer}`, createdAt: daysAgo(s.days) });
  }

  console.log(`Listo: ${products.length + sold.length} productos de prueba.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect().then(() => process.exit()));
