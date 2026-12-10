import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  bogotaDayRange,
  bogotaWeekday,
  dailySummaryNotice,
  holderChangedNotice,
  recipients,
  soldNotice,
  staleNotice,
} from "./notifications";

const clean = (s: string) => s.replace(/ /g, " ");

describe("recipients", () => {
  it("quita a quien hizo la acción, vacíos y repetidos", () => {
    assert.deepEqual(recipients(["a", "b", "a", null, undefined, "c"], "b"), ["a", "c"]);
  });
  it("sin destinatarios si el único es el mismo actor", () => {
    assert.deepEqual(recipients(["a"], "a"), []);
  });
});

describe("textos", () => {
  it("pasar producto", () => {
    const n = holderChangedNotice({ productId: "p1", title: "iPhone 16 Pro 128 GB", by: "Camila Ríos" });
    assert.equal(n.body, "Camila Ríos te pasó iPhone 16 Pro 128 GB. Ahora lo tienes tú.");
    assert.equal(n.url, "/productos/p1");
  });

  it("venta: el dueño ve la ganancia, quien lo tenía no", () => {
    const base = { productId: "p1", title: "iPhone 13 Pro", seller: "Andrés", total: 2_300_000, profit: 400_000, quantity: 1 };
    const owner = soldNotice({ ...base, isOwner: true });
    const holder = soldNotice({ ...base, isOwner: false });
    assert.equal(owner.title, "Vendieron tu iPhone 13 Pro");
    assert.match(clean(owner.body), /ganancia \$ 400\.000/);
    assert.equal(holder.title, "Vendieron el iPhone 13 Pro que tenías");
    assert.doesNotMatch(holder.body, /ganancia/);
  });

  it("venta de varias unidades", () => {
    const n = soldNotice({ productId: "p", title: "Cargador 20 W", seller: "Julián", total: 160_000, profit: 60_000, quantity: 2, isOwner: true });
    assert.match(n.body, /^Julián vendió 2 unidades de Cargador 20 W/);
  });

  it("estancados resume la lista después de 3", () => {
    const n = staleNotice({ holderId: "h", titles: ["A", "B", "C", "D", "E"], days: 15 });
    assert.equal(n.title, "Tienes 5 productos quietos");
    assert.equal(n.body, "Llevan más de 15 días sin venderse: A, B, C y 2 más.");
    assert.equal(n.url, "/inventario?poseedor=h");
  });

  it("resumen diario en singular y plural", () => {
    assert.match(dailySummaryNotice({ units: 1, revenue: 1, profit: 1 }).body, /^Hoy se vendió 1 producto/);
    assert.match(dailySummaryNotice({ units: 3, revenue: 1, profit: 1 }).body, /^Hoy se vendieron 3 productos/);
  });
});

describe("días en hora de Colombia", () => {
  it("a las 8 p. m. de Colombia (01:00 UTC del día siguiente) sigue siendo el mismo día", () => {
    const { start, end } = bogotaDayRange(new Date("2026-12-11T01:00:00Z"));
    assert.equal(start.toISOString(), "2026-12-10T05:00:00.000Z");
    assert.equal(end.toISOString(), "2026-12-11T05:00:00.000Z");
  });
  it("un apartado guardado al mediodía cae dentro de su día", () => {
    const { start, end } = bogotaDayRange(new Date("2026-12-12T13:00:00Z"));
    const until = new Date("2026-12-12T12:00:00-05:00");
    assert.ok(until >= start && until < end);
  });
  it("lunes en Colombia aunque en UTC ya sea martes", () => {
    assert.equal(bogotaWeekday(new Date("2026-12-15T02:00:00Z")), 1); // lunes 14, 9 p. m.
  });
});
