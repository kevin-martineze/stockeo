import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatPriceTyping, formatThousands, parseCOP } from "./format";

/** Simula escribir: `|` marca el cursor en el texto que deja el navegador. */
function type(withCaret: string, previous = "") {
  const caret = withCaret.indexOf("|");
  const next = formatPriceTyping(withCaret.replace("|", ""), caret, previous);
  return next.value.slice(0, next.caret) + "|" + next.value.slice(next.caret);
}

describe("formatThousands", () => {
  it("pone punto de miles desde 4 cifras", () => {
    assert.equal(formatThousands(5000), "5.000");
    assert.equal(formatThousands(2_900_000), "2.900.000");
  });
});

describe("formatPriceTyping", () => {
  it("formatea mientras se escribe al final", () => {
    assert.equal(type("2|"), "2|");
    assert.equal(type("2900|", "290"), "2.900|");
    assert.equal(type("2.9000|", "2.900"), "29.000|");
    assert.equal(type("2.900.0000|", "2.900.000"), "29.000.000|");
  });

  it("mantiene el cursor cuando se escribe en medio", () => {
    assert.equal(type("25|.900.000", "2.900.000"), "25|.900.000");
    assert.equal(type("2.91|00.000", "2.900.000"), "29.1|00.000");
  });

  it("al borrar un punto borra el dígito anterior", () => {
    assert.equal(type("2|900.000", "2.900.000"), "|900.000");
    assert.equal(type("2.900|000", "2.900.000"), "290|.000");
  });

  it("borra dígitos normalmente", () => {
    assert.equal(type("2.90.000|", "2.900.000"), "290.000|");
    assert.equal(type("|.900.000", "2.900.000"), "|900.000");
  });

  it("ignora letras, signos y ceros a la izquierda", () => {
    assert.equal(type("$ 3,200,000|"), "3.200.000|");
    assert.equal(type("05|", "0"), "5|");
    assert.equal(type("0|"), "0|");
    assert.equal(type("|"), "|");
  });

  it("no pasa de 12 cifras", () => {
    assert.equal(type("1234567890123|").replace("|", ""), "123.456.789.012");
  });

  it("lo que muestra se vuelve a leer igual", () => {
    assert.equal(parseCOP(formatPriceTyping("3200000", 7).value), 3_200_000);
  });
});
