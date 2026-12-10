import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatCOP } from "./format";
import { buildShareText, parseListing, type ShareableProduct } from "./whatsapp";

describe("parseListing: ejemplos del grupo", () => {
  it("16 pro 128gb 88%", () => {
    assert.deepEqual(parseListing("16 pro 128gb 88%"), {
      category: "celular",
      brand: "Apple",
      model: "iPhone 16 Pro",
      storage: "128 GB",
      batteryHealth: 88,
    });
  });

  it("iphone 13 pro max 256 bateria 91 3.2m", () => {
    assert.deepEqual(parseListing("iphone 13 pro max 256 bateria 91 3.2m"), {
      category: "celular",
      brand: "Apple",
      model: "iPhone 13 Pro Max",
      storage: "256 GB",
      batteryHealth: 91,
      askingPrice: 3_200_000,
    });
  });

  it("Samsung S23 Ultra 512gb 2.800.000 como nuevo", () => {
    assert.deepEqual(parseListing("Samsung S23 Ultra 512gb 2.800.000 como nuevo"), {
      category: "celular",
      brand: "Samsung",
      model: "Galaxy S23 Ultra",
      storage: "512 GB",
      askingPrice: 2_800_000,
      condition: "como_nuevo",
    });
  });

  it("mensaje de varias líneas con emojis", () => {
    const d = parseListing("📱iPhone 14 Pro📱\n✅128GB\n✅Batería 87%\n✅Face ID ok\n💰2.800.000");
    assert.equal(d.model, "iPhone 14 Pro");
    assert.equal(d.storage, "128 GB");
    assert.equal(d.batteryHealth, 87);
    assert.equal(d.askingPrice, 2_800_000);
    assert.equal(d.details, "Face ID ok");
  });

  it("lo que sobra queda en details, sin lo ya usado", () => {
    const d = parseListing("16 pro 128gb 88% 3.2m cambio de pantalla, Face ID ok");
    assert.equal(d.details, "cambio de pantalla, Face ID ok");
    assert.equal(d.condition, "con_detalles");
    assert.equal(d.askingPrice, 3_200_000);
  });
});

describe("parseListing: precio", () => {
  const cases: Array<[string, number]> = [
    ["iphone 15 $2,500,000", 2_500_000],
    ["iphone 15 2.500.000", 2_500_000],
    ["iphone 15 2'500.000", 2_500_000],
    ["iphone 15 2’500.000", 2_500_000],
    ["13 128 precio 1.9", 1_900_000],
    ["13 128gb 1.9 millones", 1_900_000],
    ["13 128gb 1,9m", 1_900_000],
    ["13 128gb en 2.1", 2_100_000],
    ["iphone 13 2.1 palos", 2_100_000],
    ["iphone 11 700 mil", 700_000],
    ["iphone 11 850k", 850_000],
    ["iphone 11 2500000", 2_500_000],
    ["iphone 13 2 millones y medio", 2_500_000],
    ["iphone 13 2 millones 800 mil", 2_800_000],
    ["iphone 13 1.9", 1_900_000],
    ["precio: $ 3.200.000 pesos", 3_200_000],
  ];
  for (const [text, price] of cases) {
    it(text, () => assert.equal(parseListing(text).askingPrice, price));
  }

  it("no confunde almacenamiento ni batería con precio", () => {
    const d = parseListing("iphone 12 128 90%");
    assert.equal(d.askingPrice, undefined);
    assert.equal(d.storage, "128 GB");
    assert.equal(d.batteryHealth, 90);
  });

  it("no toma el tamaño de pantalla ni la versión de iOS como precio", () => {
    assert.equal(parseListing("iphone 11 64gb pantalla 6.1").askingPrice, undefined);
    assert.equal(parseListing("ios 17.2 iphone 13").askingPrice, undefined);
  });

  it("no toma el IMEI ni un celular de contacto como precio", () => {
    assert.equal(parseListing("iphone 12 356938035643809").askingPrice, undefined);
    assert.equal(parseListing("3001234567 iphone 13 pro 128gb").askingPrice, undefined);
  });

  it("solo el precio", () => {
    assert.deepEqual(parseListing("3.200.000"), { askingPrice: 3_200_000 });
    assert.deepEqual(parseListing("$2.500.000"), { askingPrice: 2_500_000 });
  });
});

describe("parseListing: batería", () => {
  const cases: Array<[string, number]> = [
    ["13 pro 88%", 88],
    ["13 pro bat 88", 88],
    ["13 pro bat88", 88],
    ["13 pro batería 88", 88],
    ["13 pro bateria: 88%", 88],
    ["13 pro batería al 89%", 89],
    ["13 pro condición 88", 88],
    ["13 pro salud 88", 88],
    ["13 pro salud de batería 88%", 88],
    ["13 pro 128gb 80 bat", 80],
    ["13 pro 128 88", 88],
    ["13 pro 100%", 100],
  ];
  for (const [text, battery] of cases) {
    it(text, () => assert.equal(parseListing(text).batteryHealth, battery));
  }

  it("solo acepta 50–100", () => {
    assert.equal(parseListing("13 pro bat 40").batteryHealth, undefined);
    assert.equal(parseListing("13 pro 20%").batteryHealth, undefined);
  });

  it("batería nueva no es un número de batería ni la condición del equipo", () => {
    const d = parseListing("iphone 13 128gb bateria nueva 2.1m");
    assert.equal(d.batteryHealth, undefined);
    assert.equal(d.condition, undefined);
    assert.equal(d.details, "bateria nueva");
  });
});

describe("parseListing: almacenamiento", () => {
  const cases: Array<[string, string]> = [
    ["iphone 12 32gb", "32 GB"],
    ["iphone 12 64", "64 GB"],
    ["iphone 12 128 gb", "128 GB"],
    ["iphone 12 256g", "256 GB"],
    ["iphone 15 512GB", "512 GB"],
    ["iphone 15 pro 1tb", "1 TB"],
    ["iphone 15 pro 1 tb", "1 TB"],
  ];
  for (const [text, storage] of cases) {
    it(text, () => assert.equal(parseListing(text).storage, storage));
  }

  it("con RAM y almacenamiento gana el almacenamiento", () => {
    const d = parseListing("samsung s24 ultra 12gb 256gb");
    assert.equal(d.storage, "256 GB");
    assert.equal(d.details, "12gb");
  });
});

describe("parseListing: iPhone en abreviado", () => {
  const cases: Array<[string, string]> = [
    ["13 128gb 88%", "iPhone 13"],
    ["14 plus 128", "iPhone 14 Plus"],
    ["13 mini 128gb", "iPhone 13 Mini"],
    ["15 max 256", "iPhone 15 Pro Max"],
    ["11 promax 64", "iPhone 11 Pro Max"],
    ["vendo 12 pro 128", "iPhone 12 Pro"],
    ["Buenos días grupo! 15 pro 256 92%", "iPhone 15 Pro"],
    ["88% 128gb 16", "iPhone 16"],
    ["xr 64gb", "iPhone XR"],
    ["xs max 256", "iPhone XS Max"],
    ["se 2020 64gb", "iPhone SE 2020"],
    ["iphone 16e 128gb", "iPhone 16e"],
    ["iPhone 12 mini", "iPhone 12 Mini"],
    ["iphone x 64gb", "iPhone X"],
    ["iphone se 2022", "iPhone SE 2022"],
    ["iphone air 256gb", "iPhone Air"],
    ["i phone 13 pro 128", "iPhone 13 Pro"],
  ];
  for (const [text, model] of cases) {
    it(text, () => {
      const d = parseListing(text);
      assert.equal(d.model, model);
      assert.equal(d.brand, "Apple");
      assert.equal(d.category, "celular");
    });
  }

  it("un número al inicio que no es un modelo no se vuelve iPhone", () => {
    assert.equal(parseListing("12 meses de garantía").model, undefined);
    assert.equal(parseListing("5 cargadores 20w").model, undefined);
  });
});

describe("parseListing: otros productos Apple", () => {
  const cases: Array<[string, string, string]> = [
    ["ipad pro 11 256gb", "tablet", "iPad Pro 11"],
    ["ipad 9 64gb wifi", "tablet", "iPad 9"],
    ["ipad air 5 m1 256gb", "tablet", "iPad Air 5 M1"],
    ["macbook air m2 8gb 256gb", "portatil", "MacBook Air M2"],
    ["macbook pro 14 m3 pro 512gb", "portatil", "MacBook Pro 14 M3 Pro"],
    ["airpods pro 2da gen", "audio", "AirPods Pro 2"],
    ["airpods max azul", "audio", "AirPods Max"],
    ["apple watch series 9 45mm", "reloj", "Apple Watch Series 9"],
    ["watch series 9", "reloj", "Apple Watch Series 9"],
    ["apple watch ultra 2", "reloj", "Apple Watch Ultra 2"],
  ];
  for (const [text, category, model] of cases) {
    it(text, () => {
      const d = parseListing(text);
      assert.equal(d.category, category);
      assert.equal(d.brand, "Apple");
      assert.equal(d.model, model);
    });
  }
});

describe("parseListing: otras marcas", () => {
  const cases: Array<[string, string, string, string]> = [
    ["samsung a54 128gb", "celular", "Samsung", "Galaxy A54"],
    ["s22 ultra 256", "celular", "Samsung", "Galaxy S22 Ultra"],
    ["samsung galaxy s24+ 256gb", "celular", "Samsung", "Galaxy S24+"],
    ["s23 fe 128gb", "celular", "Samsung", "Galaxy S23 FE"],
    ["z fold 5 512gb", "celular", "Samsung", "Galaxy Z Fold 5"],
    ["Galaxy Z Flip 5 256gb", "celular", "Samsung", "Galaxy Z Flip 5"],
    ["galaxy note 20 ultra", "celular", "Samsung", "Galaxy Note 20 Ultra"],
    ["galaxy tab s9 256gb", "tablet", "Samsung", "Galaxy Tab S9"],
    ["galaxy watch 6 classic", "reloj", "Samsung", "Galaxy Watch 6 Classic"],
    ["galaxy buds 2 pro", "audio", "Samsung", "Galaxy Buds 2 Pro"],
    ["Redmi Note 12 Pro 128gb", "celular", "Xiaomi", "Redmi Note 12 Pro"],
    ["redmi 12 128gb", "celular", "Xiaomi", "Redmi 12"],
    ["poco x5 pro 256gb", "celular", "Xiaomi", "POCO X5 Pro"],
    ["Xiaomi 13T Pro 512gb", "celular", "Xiaomi", "Xiaomi 13T Pro"],
    ["Motorola Edge 40 256gb", "celular", "Motorola", "Motorola Edge 40"],
    ["moto g84 256gb", "celular", "Motorola", "Moto G84"],
    ["moto g 84 256gb", "celular", "Motorola", "Moto G84"],
    ["huawei p30 pro 128gb", "celular", "Huawei", "Huawei P30 Pro"],
    ["Google Pixel 8 Pro 128gb", "celular", "Google", "Pixel 8 Pro"],
    ["pixel 7a", "celular", "Google", "Pixel 7a"],
    ["oppo reno 8 256gb", "celular", "Oppo", "Oppo Reno 8"],
    ["ps5 slim 1tb", "consola", "Sony", "PlayStation 5 Slim"],
    ["xbox series x", "consola", "Microsoft", "Xbox Series X"],
    ["nintendo switch oled", "consola", "Nintendo", "Nintendo Switch OLED"],
  ];
  for (const [text, category, brand, model] of cases) {
    it(text, () => {
      const d = parseListing(text);
      assert.equal(d.category, category);
      assert.equal(d.brand, brand);
      assert.equal(d.model, model);
    });
  }

  it("solo la marca: marca y categoría, sin inventar modelo", () => {
    assert.deepEqual(parseListing("samsung 128gb 700 mil"), {
      category: "celular",
      brand: "Samsung",
      storage: "128 GB",
      askingPrice: 700_000,
    });
  });

  it("no confunde 'redmi note 12 pro' con un iPhone 12 Pro", () => {
    assert.equal(parseListing("redmi note 12 pro").brand, "Xiaomi");
  });

  it("'a 2.1' no es un Galaxy A2", () => {
    const d = parseListing("iphone 13 a 2.1");
    assert.equal(d.model, "iPhone 13");
    assert.equal(d.askingPrice, 2_100_000);
  });
});

describe("parseListing: accesorios", () => {
  it("un accesorio para un equipo no es el equipo", () => {
    const d = parseListing("forro iphone 13 pro 30 mil");
    assert.equal(d.category, "accesorio");
    assert.equal(d.model, undefined);
    assert.equal(d.askingPrice, 30_000);
    assert.equal(d.details, "forro iphone 13 pro");
  });

  it("cargador de marca conserva la marca", () => {
    const d = parseListing("cargador 20w apple original 80.000");
    assert.equal(d.category, "accesorio");
    assert.equal(d.brand, "Apple");
    assert.equal(d.askingPrice, 80_000);
  });

  it("'con caja y cargador' no cambia la categoría del equipo", () => {
    const d = parseListing("iphone 12 pro 128gb con caja y cargador, batería 85%, 1.700.000");
    assert.equal(d.category, "celular");
    assert.equal(d.details, "con caja y cargador");
  });
});

describe("parseListing: color", () => {
  const cases: Array<[string, string]> = [
    ["iphone 13 negro", "Negro"],
    ["iphone 13 BLANCO", "Blanco"],
    ["iphone 13 azul", "Azul"],
    ["iphone 14 pro morado", "Morado"],
    ["iphone 13 rojo", "Rojo"],
    ["iphone 11 verde", "Verde"],
    ["iphone 13 rosado", "Rosado"],
    ["iphone 14 pro dorado", "Dorado"],
    ["iphone 13 pro plateado", "Plateado"],
    ["iphone 15 pro titanio natural", "Titanio natural"],
    ["iphone 15 pro titanio negro", "Titanio negro"],
    ["iphone 15 pro titanio blanco", "Titanio blanco"],
    ["16 pro max titanio desierto", "Titanio desierto"],
    ["iphone 12 pro grafito", "Grafito"],
    ["iphone 13 medianoche", "Medianoche"],
    ["iphone 13 blanco estelar", "Blanco estelar"],
    ["11 pro max verde medianoche", "Verde medianoche"],
    ["iphone 14 pro morado intenso", "Morado intenso"],
    ["iphone 15 púrpura", "Púrpura"],
    ["iphone 15 pro natural titanium", "Titanio natural"],
  ];
  for (const [text, color] of cases) {
    it(text, () => assert.equal(parseListing(text).color, color));
  }
});

describe("parseListing: condición", () => {
  const cases: Array<[string, string | undefined]> = [
    ["iphone 15 nuevo", "nuevo"],
    ["iphone 15 sellado", "nuevo"],
    ["nuevo sellado iphone 15 pro", "nuevo"],
    ["iphone 13 como nuevo", "como_nuevo"],
    ["iphone 13 impecable", "como_nuevo"],
    ["iphone 13 10/10", "como_nuevo"],
    ["iphone 13 sin detalles", "como_nuevo"],
    ["iphone 13 detalle en la esquina", "con_detalles"],
    ["iphone 13 rayón en la tapa", "con_detalles"],
    ["iphone 13 un golpe pequeño", "con_detalles"],
    ["iphone 13 cambio de pantalla", "con_detalles"],
    ["iphone 13 usado", "usado"],
    ["iphone 13 128gb", undefined],
    ["iphone 13 sin rayones", undefined],
    ["iphone 13 poco usado", undefined],
    ["iphone 13 cargador nuevo", undefined],
  ];
  for (const [text, condition] of cases) {
    it(text, () => assert.equal(parseListing(text).condition, condition));
  }

  it("'como nuevo' explícito gana sobre un detalle mencionado", () => {
    assert.equal(parseListing("iphone 13 como nuevo, cambio de pantalla original").condition, "como_nuevo");
  });
});

describe("parseListing: IMEI", () => {
  it("15 dígitos son IMEI y no quedan en details", () => {
    const d = parseListing("15 pro 256 imei: 356938035643809 3.9m");
    assert.equal(d.imei, "356938035643809");
    assert.equal(d.askingPrice, 3_900_000);
    assert.equal(d.details, undefined);
  });

  it("14 o 16 dígitos no son IMEI", () => {
    assert.equal(parseListing("35693803564380").imei, undefined);
    assert.equal(parseListing("3569380356438091").imei, undefined);
  });
});

describe("parseListing: bordes", () => {
  it("texto vacío o solo espacios", () => {
    assert.deepEqual(parseListing(""), {});
    assert.deepEqual(parseListing("   \n  "), {});
  });

  it("solo emojis", () => {
    assert.deepEqual(parseListing("🔥🔥📱💰"), {});
  });

  it("mayúsculas, tildes y espacios de más", () => {
    assert.deepEqual(parseListing("   ÍPHONE 13 PRÓ    128GB   BATERÍA 91%   MORADO  "), {
      category: "celular",
      brand: "Apple",
      model: "iPhone 13 Pro",
      storage: "128 GB",
      batteryHealth: 91,
      color: "Morado",
    });
  });

  it("emojis pegados a los datos", () => {
    const d = parseListing("📱 iPhone 16 Pro Max 256GB 🔋92% Titanio natural 💰4.100.000");
    assert.equal(d.model, "iPhone 16 Pro Max");
    assert.equal(d.batteryHealth, 92);
    assert.equal(d.color, "Titanio natural");
    assert.equal(d.askingPrice, 4_100_000);
    assert.equal(d.details, undefined);
  });

  it("los saludos no quedan en details", () => {
    assert.equal(parseListing("Hola, vendo iphone 12 64gb en 1.4").details, undefined);
  });

  it("texto sin nada reconocible queda entero en details", () => {
    assert.deepEqual(parseListing("pregunten por inbox"), { details: "pregunten por inbox" });
  });

  it("nunca lanza", () => {
    const weird: unknown[] = [null, undefined, 42, {}, "%%%$$$,,,...", "9".repeat(5000), "a".repeat(20_000), "\u0000\u0001"];
    for (const input of weird) {
      assert.doesNotThrow(() => parseListing(input as string));
      assert.equal(typeof parseListing(input as string), "object");
    }
  });
});

describe("buildShareText", () => {
  const product: ShareableProduct = {
    brand: "Apple",
    model: "iPhone 16 Pro",
    storage: "128 GB",
    color: "Titanio natural",
    batteryHealth: 88,
    condition: "como_nuevo",
    details: "cambio de pantalla original, Face ID ok",
    accessories: ["caja", "cable"],
    askingPrice: 3_200_000,
    category: "celular",
  };

  it("arma el texto del grupo", () => {
    assert.equal(
      buildShareText(product),
      [
        "📱 *iPhone 16 Pro 128 GB*",
        "Titanio natural",
        "🔋 Batería 88%",
        "✨ Como nuevo",
        "📝 Cambio de pantalla original, Face ID ok",
        "📦 Incluye: caja, cable",
        `💰 ${formatCOP(3_200_000)}`,
      ].join("\n"),
    );
  });

  it("se salta los campos vacíos", () => {
    const text = buildShareText({
      ...product,
      color: "",
      batteryHealth: null,
      details: "  ",
      accessories: [],
      askingPrice: 0,
    });
    assert.equal(text, "📱 *iPhone 16 Pro 128 GB*\n✨ Como nuevo");
  });

  it("nunca pasa de 8 líneas", () => {
    assert.ok(buildShareText({ ...product, details: "línea 1\nlínea 2\nlínea 3" }).split("\n").length <= 8);
  });

  it("los saltos de línea de details quedan en una sola línea", () => {
    const text = buildShareText({ ...product, details: "Face ID ok\ncambio de batería" });
    assert.match(text, /📝 Face ID ok, cambio de batería/);
  });

  it("no repite la marca cuando el modelo ya la trae", () => {
    const base = { ...product, storage: "", color: "", batteryHealth: null, details: "", accessories: [], askingPrice: 0 };
    assert.match(buildShareText({ ...base, brand: "Xiaomi", model: "Xiaomi 13T Pro" }), /^📱 \*Xiaomi 13T Pro\*/);
    assert.match(buildShareText({ ...base, brand: "Apple", model: "iPad Pro 11", category: "tablet" }), /^📱 \*iPad Pro 11\*/);
    assert.match(buildShareText({ ...base, brand: "Samsung", model: "Galaxy S23 Ultra" }), /^📱 \*Samsung Galaxy S23 Ultra\*/);
  });

  it("emoji según la categoría", () => {
    const base = { ...product, storage: "", model: "X", brand: "" };
    const first = (category: ShareableProduct["category"]) => buildShareText({ ...base, category }).split(" ")[0];
    assert.equal(first("celular"), "📱");
    assert.equal(first("tablet"), "📱");
    assert.equal(first("portatil"), "💻");
    assert.equal(first("reloj"), "⌚");
    assert.equal(first("audio"), "🎧");
    assert.equal(first("consola"), "🎮");
    assert.equal(first("accesorio"), "🔌");
    assert.equal(first("otro"), "📦");
  });

  it("sin marca ni modelo usa el nombre de la categoría", () => {
    const text = buildShareText({ ...product, brand: "", model: "", storage: "", category: "accesorio" });
    assert.match(text, /^🔌 \*Accesorio\*/);
  });

  it("los asteriscos del modelo no rompen la negrita", () => {
    assert.match(buildShareText({ ...product, model: "iPhone *16* Pro" }), /^📱 \*iPhone 16 Pro 128 GB\*/);
  });

  it("lo que comparte se puede volver a leer con parseListing", () => {
    const d = parseListing(buildShareText(product));
    assert.equal(d.model, "iPhone 16 Pro");
    assert.equal(d.storage, "128 GB");
    assert.equal(d.color, "Titanio natural");
    assert.equal(d.batteryHealth, 88);
    assert.equal(d.condition, "como_nuevo");
    assert.equal(d.askingPrice, 3_200_000);
  });
});
