import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatCOP } from "./format";
import { buildMarketplaceListing, type MarketplaceProduct } from "./marketplace";

const base: MarketplaceProduct = {
  brand: "Apple",
  model: "iPhone 16 Pro",
  storage: "128 GB",
  color: "Titanio desierto",
  batteryHealth: 88,
  condition: "usado",
  checks: {},
  details: "",
  accessories: [],
  askingPrice: 3_300_000,
};

describe("buildMarketplaceListing", () => {
  it("arma título, precio en dígitos y estado de Marketplace", () => {
    const l = buildMarketplaceListing(base);
    assert.equal(l.title, "iPhone 16 Pro 128 GB titanio desierto");
    assert.equal(l.price, "3300000");
    assert.equal(l.priceLabel, formatCOP(3_300_000));
    assert.equal(l.condition, "Usado - Buen estado");
    assert.equal(l.description, "iPhone 16 Pro 128 GB, titanio desierto.\nBatería al 88 %.");
  });

  it("incluye revisiones confirmadas, detalles y accesorios, una frase por línea", () => {
    const l = buildMarketplaceListing({
      ...base,
      condition: "con_detalles",
      checks: { icloudFree: true, faceId: true, originalScreen: false, originalBattery: null },
      details: "punto en pantalla\nbatería con 827 ciclos",
      accessories: ["caja", " cable "],
    });
    assert.equal(l.condition, "Usado - Aceptable");
    assert.deepEqual(l.description.split("\n"), [
      "iPhone 16 Pro 128 GB, titanio desierto.",
      "Batería al 88 %.",
      "Revisado: cuenta libre (iCloud / Google), Face ID o huella funciona.",
      "Punto en pantalla. Batería con 827 ciclos.",
      "Incluye caja, cable.",
    ]);
  });

  it("no repite el punto si el detalle ya cierra la frase", () => {
    const l = buildMarketplaceListing({ ...base, details: "Precio de ejemplo: ajústalo antes de publicarlo." });
    assert.equal(l.description.split("\n").at(-1), "Precio de ejemplo: ajústalo antes de publicarlo.");
  });

  it("muestra la marca cuando no es Apple y omite lo que falta", () => {
    const l = buildMarketplaceListing({
      ...base,
      brand: "Samsung",
      model: "Galaxy S24",
      storage: "",
      color: "",
      batteryHealth: null,
      condition: "nuevo",
      askingPrice: 0,
    });
    assert.equal(l.title, "Samsung Galaxy S24");
    assert.equal(l.price, "");
    assert.equal(l.priceLabel, "");
    assert.equal(l.condition, "Nuevo");
    assert.equal(l.description, "Samsung Galaxy S24.");
  });

  it("recorta títulos muy largos", () => {
    const l = buildMarketplaceListing({ ...base, model: "X".repeat(150) });
    assert.ok(l.title.length <= 99);
  });
});
