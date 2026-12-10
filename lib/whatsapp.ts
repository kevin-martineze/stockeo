import { CATEGORIES, CONDITIONS, labelOf, type Category, type Condition } from "./constants";
import { formatCOP } from "./format";

/** Campos que se pueden deducir de un mensaje de WhatsApp como "16 pro 128gb 88% 3.2m". */
export type ListingDraft = {
  category?: Category;
  brand?: string;
  model?: string;
  storage?: string; // "128 GB"
  color?: string;
  batteryHealth?: number; // 0–100
  askingPrice?: number; // pesos enteros
  condition?: Condition;
  imei?: string;
  details?: string; // lo que sobró del texto
};

/** Datos mínimos de un producto para armar el texto que se comparte en el grupo. */
export type ShareableProduct = {
  brand: string;
  model: string;
  storage: string;
  color: string;
  batteryHealth: number | null;
  condition: Condition;
  details: string;
  accessories: string[];
  askingPrice: number;
  category: Category;
};

/* ────────────────────────────────────────────────────────────────────────────
 * Infraestructura de texto
 *
 * Todo el análisis corre sobre una copia "normalizada" del mensaje (minúsculas,
 * sin tildes, sin emojis) que conserva EXACTAMENTE la longitud original. Así los
 * índices de la copia sirven para marcar como "usado" el texto original y, al
 * final, lo que no se usó es el `details`.
 *
 * Nota: no se usa lookbehind (`(?<!…)`) porque Safari < 16.4 no lo parsea y este
 * módulo se empaqueta para el navegador. En su lugar cada patrón empieza con un
 * grupo de "borde" (`W` / `N`) que `hits()` descarta del resultado.
 * ──────────────────────────────────────────────────────────────────────────── */

const MAX_INPUT = 4000;

const EMOJI_RE =
  /[\u{1F000}-\u{1FAFF}\u{E0020}-\u{E007F}←-⇿⌀-⏿■-◿☀-➿⤀-⥿⬀-⯿〰〽㊗㊙️‍⃣]/gu;

/** Borde de palabra por la izquierda. */
const W = String.raw`(^|[^a-z0-9])`;
/** Borde de número por la izquierda: tampoco puede venir pegado a `.` `,` `'` (parte de otro número). */
const N = String.raw`(^|[^a-z0-9.,'])`;

const STORAGE_GB = [32, 64, 128, 256, 512];
/** Un número que NO sea un tamaño de almacenamiento (para no tragarse "128" como parte de un modelo). */
const NOT_STORAGE = String.raw`(?!(?:32|64|128|256|512)(?![0-9a-z]))`;

const rx = (src: string) => new RegExp(src, "g");

/** minúsculas + sin tildes + emojis y símbolos → espacio, misma longitud que la entrada. */
function normalize(text: string): string {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text.charAt(i);
    if (ch.charCodeAt(0) < 128) {
      out += /\s/.test(ch) ? " " : ch.toLowerCase();
      continue;
    }
    const base = ch.normalize("NFD").charAt(0).toLowerCase();
    if (/[a-z]/.test(base)) out += base;
    else if ("’‘´`".includes(ch)) out += "'";
    else if ("–—−".includes(ch)) out += "-";
    else if (ch === "º" || ch === "°") out += "o";
    else if (ch === "ª") out += "a";
    else out += " ";
  }
  return out;
}

type Hit = { start: number; end: number; g: string[] };

/** Todas las coincidencias de `re` (que debe empezar con W o N); `g` son los grupos tras el borde. */
function hits(w: string, re: RegExp): Hit[] {
  const out: Hit[] = [];
  re.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(w))) {
    const lead = m[1] ?? "";
    out.push({
      start: m.index + lead.length,
      end: m.index + m[0].length,
      g: m.slice(2).map((x) => x ?? ""),
    });
    if (m[0].length === 0) re.lastIndex++;
  }
  re.lastIndex = 0;
  return out;
}

/** Lee tokens opcionales seguidos desde `pos`, en cualquier orden, cada tipo una sola vez. */
function tail(
  w: string,
  pos: number,
  specs: Record<string, RegExp>,
): { end: number; got: Record<string, string[]> } {
  const got: Record<string, string[]> = {};
  let end = pos;
  for (let guard = 0; guard < 8; guard++) {
    const rest = w.slice(end);
    let advanced = false;
    for (const [name, re] of Object.entries(specs)) {
      if (got[name]) continue;
      const m = re.exec(rest);
      if (m && m[0].length > 0) {
        got[name] = m.slice(1).map((x) => x ?? "");
        end += m[0].length;
        advanced = true;
        break;
      }
    }
    if (!advanced) break;
  }
  return { end, got };
}

class Scan {
  /** Original con emojis en blanco (misma longitud que `w`). */
  readonly orig: string;
  /** Copia normalizada que se va "gastando" a medida que se reconocen cosas. */
  w: string;
  private readonly used: boolean[];

  constructor(text: string) {
    this.orig = text.replace(EMOJI_RE, (m) => " ".repeat(m.length));
    this.w = normalize(this.orig);
    this.used = new Array(this.w.length).fill(false);
  }

  take(start: number, end: number) {
    for (let i = start; i < end && i < this.w.length; i++) this.used[i] = true;
    this.w = this.w.slice(0, start) + " ".repeat(Math.max(0, end - start)) + this.w.slice(end);
  }

  /** Texto original no usado (lo usado queda como espacio). */
  remaining(): string {
    let out = "";
    for (let i = 0; i < this.orig.length; i++) out += this.used[i] ? " " : this.orig.charAt(i);
    return out;
  }

  /**
   * Amplía `start` hacia la izquierda sobre lo que case con `re` (debe terminar en `$`), solo si
   * la ampliación empieza en borde de palabra: "precio 1.9" absorbe "precio", "tien 1.9" no absorbe "en".
   */
  extendLeft(start: number, re: RegExp): number {
    const m = re.exec(this.w.slice(0, start));
    if (!m || !m[0]) return start;
    const from = start - m[0].length;
    const before = from > 0 ? this.w.charAt(from - 1) : "";
    if (/[a-z0-9]/.test(before) && /^[a-z0-9]/.test(m[0])) return start;
    return from;
  }

  extendRight(end: number, re: RegExp): number {
    const m = re.exec(this.w.slice(end));
    return m ? end + m[0].length : end;
  }
}

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

function prevWord(w: string, start: number): string {
  const m = /([a-z]+)\s*$/.exec(w.slice(0, start));
  return m ? m[1] : "";
}

/* ────────────────────────────────────────────────────────────────────────────
 * Familias de producto: categoría + marca + modelo
 * ──────────────────────────────────────────────────────────────────────────── */

type Family = {
  start: number;
  end: number;
  category?: Category;
  brand?: string;
  model?: string;
  /** La categoría es solo una suposición (marca de celulares sin modelo); una palabra clave la puede cambiar. */
  weak?: boolean;
};
type Matcher = (w: string) => Family | null;

const SUFFIX_LABEL: Record<string, string> = {
  pro: "Pro",
  max: "Max",
  plus: "Plus",
  ultra: "Ultra",
  lite: "Lite",
  neo: "Neo",
  fe: "FE",
  xl: "XL",
  prime: "Prime",
  power: "Power",
  play: "Play",
  stylus: "Stylus",
  fusion: "Fusion",
  pure: "Pure",
  fast: "Fast",
  classic: "Classic",
  fold: "Fold",
  mini: "Mini",
};

/** "pro max" → " Pro Max"; "pro+" → " Pro+". */
function fmtSuffix(raw: string): string {
  const tokens = raw.match(/pro|max|plus|ultra|lite|neo|fe|xl|prime|power|play|stylus|fusion|pure|fast|classic|fold|mini|\+/g) ?? [];
  let out = "";
  for (const t of tokens) out += t === "+" ? "+" : ` ${SUFFIX_LABEL[t] ?? cap(t)}`;
  return out;
}

const SUFFIX_LOOP = String.raw`((?:\s*(?:pro\s*\+|pro|plus|\+|ultra|lite|max|neo|fe|xl|prime|power|play|stylus|fusion|pure|fast))*)`;

/* ── Apple ── */

const IPHONE_EXPLICIT = rx(
  W +
    String.raw`((?:i\s?phone|iphon|ifon|aifon)(?![a-z]))\s*(?:(xs\s*max|xs|xr|x)(?![a-z0-9])|(se)(?![a-z])(?:\s*(20\d\d|[123])(?![0-9a-z]))?|(air)(?![a-z])|(\d{1,2})([es](?![a-z]))?(?:\s*(pro\s*max|promax|pro|plus|mini|max|air)(?![a-z]))?(?![0-9]))?`,
);

function iphoneSuffix(raw: string): string {
  const s = raw.replace(/\s+/g, "");
  if (s === "promax" || s === "max") return " Pro Max";
  if (!s) return "";
  return ` ${cap(s)}`;
}

const SE_YEARS: Record<string, string> = { "1": "2016", "2": "2020", "3": "2022" };

const iphoneExplicit: Matcher = (w) => {
  for (const h of hits(w, IPHONE_EXPLICIT)) {
    const [word, xx, se, seYear, air, num, letter, suf] = h.g;
    const base = { category: "celular" as const, brand: "Apple", start: h.start };
    if (xx) {
      const label = xx.replace(/\s+/g, " ").replace("xs max", "XS Max").replace("xs", "XS").replace("xr", "XR");
      return { ...base, end: h.end, model: `iPhone ${label === "x" ? "X" : label}` };
    }
    if (se) {
      const year = seYear ? (SE_YEARS[seYear] ?? seYear) : "";
      return { ...base, end: h.end, model: `iPhone SE${year ? ` ${year}` : ""}` };
    }
    if (air) return { ...base, end: h.end, model: "iPhone Air" };
    if (num) {
      const n = Number(num);
      if (n >= 4 && n <= 19) {
        return { ...base, end: h.end, model: `iPhone ${n}${letter ? letter.charAt(0) : ""}${iphoneSuffix(suf)}` };
      }
    }
    return { ...base, end: h.start + word.length };
  }
  return null;
};

/** iPads: "ipad pro 11", "ipad air 5", "ipad mini 6", "ipad 9na gen", "ipad pro m4". */
const IPAD = rx(W + String.raw`(ipad)(?![a-z])`);
const IPAD_TAIL = {
  line: /^\s*(pro|air|mini)(?![a-z])/,
  num: /^\s*(\d{1,2}(?:[.,]\d)?)(?![0-9]|[.,']\d)(?:\s*(?:o|a|da|ra|ta|va|na|ma|er|th|nd|rd|st)(?![a-z0-9]))?(?:\s*(?:gen|generacion)(?![a-z]))?(?:\s*(?:pulgadas?|in(?![a-z])|"))?(?!\s*(?:gb|tb|g(?![a-z])|mil|k(?![a-z])|m(?![a-z0-9])|millon|palo|%))(?![a-z])/,
  chip: /^\s*(m\d)(?![a-z0-9])/,
  gen: /^\s*gen(?:eracion)?\s*(\d{1,2})(?![0-9])/,
};
const ipad: Matcher = (w) => {
  const h = hits(w, IPAD)[0];
  if (!h) return null;
  const { end, got } = tail(w, h.end, IPAD_TAIL);
  const parts = ["iPad"];
  if (got.line) parts.push(cap(got.line[0]));
  const num = got.num?.[0] ?? got.gen?.[0];
  if (num) parts.push(num.replace(",", "."));
  if (got.chip) parts.push(got.chip[0].toUpperCase());
  return { start: h.start, end, category: "tablet", brand: "Apple", model: parts.join(" ") };
};

const MACBOOK = rx(W + String.raw`(macbook|mac\s*book)(?![a-z])`);
const MACBOOK_TAIL = {
  line: /^\s*(air|pro)(?![a-z])/,
  size: /^\s*(1[3-6])(?![0-9]|[.,']\d)(?:\s*(?:pulgadas?|in(?![a-z])|"))?(?![a-z])/,
  chip: /^\s*(m[1-9])(?![a-z0-9])(?:\s*(pro|max|ultra)(?![a-z]))?/,
};
const macbook: Matcher = (w) => {
  const h = hits(w, MACBOOK)[0];
  if (!h) return null;
  const { end, got } = tail(w, h.end, MACBOOK_TAIL);
  const parts = ["MacBook"];
  if (got.line) parts.push(cap(got.line[0]));
  if (got.size) parts.push(got.size[0]);
  if (got.chip) parts.push([got.chip[0].toUpperCase(), cap(got.chip[1] ?? "")].filter(Boolean).join(" "));
  return { start: h.start, end, category: "portatil", brand: "Apple", model: parts.join(" ") };
};

const AIRPODS = rx(W + String.raw`(air\s*pods?)(?![a-z])`);
const AIRPODS_TAIL = {
  line: /^\s*(pro|max)(?![a-z])/,
  num: /^\s*([1-4])(?![0-9]|[.,']\d)(?:\s*(?:o|a|da|ra|ta|na|ma|nd|rd|th|st)(?![a-z0-9]))?(?:\s*(?:gen|generacion)(?![a-z]))?(?![a-z])/,
  gen: /^\s*gen(?:eracion)?\s*([1-4])(?![0-9])/,
};
const airpods: Matcher = (w) => {
  const h = hits(w, AIRPODS)[0];
  if (!h) return null;
  const { end, got } = tail(w, h.end, AIRPODS_TAIL);
  const parts = ["AirPods"];
  if (got.line) parts.push(cap(got.line[0]));
  const num = got.num?.[0] ?? got.gen?.[0];
  if (num) parts.push(num);
  return { start: h.start, end, category: "audio", brand: "Apple", model: parts.join(" ") };
};

const APPLE_WATCH = rx(W + String.raw`(?:(apple)\s*)?((?:i\s*)?watch)(?![a-z])`);
const WATCH_TAIL = {
  series: /^\s*(?:series|serie|s)\s*(\d{1,2})(?![0-9]|[.,']\d)/,
  ultra: /^\s*(ultra)(?![a-z])(?:\s*([123])(?![0-9]))?/,
  se: /^\s*(se)(?![a-z])(?!\s+vende)(?:\s*([123])(?![0-9]))?/,
  num: /^\s*(\d{1,2})(?![0-9]|[.,']\d)(?!\s*(?:mm|gb|tb|mil|k(?![a-z])|m(?![a-z0-9])|millon|palo|%))(?![a-z])/,
};
const appleWatch: Matcher = (w) => {
  for (const h of hits(w, APPLE_WATCH)) {
    const [apple] = h.g;
    const { end, got } = tail(w, h.end, WATCH_TAIL);
    const hasModel = Boolean(got.series || got.ultra || got.se || got.num);
    if (!apple && !hasModel) continue;
    let model = "Apple Watch";
    if (got.series) model += ` Series ${got.series[0]}`;
    else if (got.ultra) model += ` Ultra${got.ultra[1] ? ` ${got.ultra[1]}` : ""}`;
    else if (got.se) model += ` SE${got.se[1] ? ` ${got.se[1]}` : ""}`;
    else if (got.num) model += ` Series ${got.num[0]}`;
    return { start: h.start, end, category: "reloj", brand: "Apple", model };
  }
  return null;
};

/* iPhone "a lo WhatsApp": "16 pro", "13 128gb", "xr", "se 2020". Solo si no hay otra familia. */
const IPHONE_START = new RegExp(
  String.raw`^((?:[^a-z0-9]*(?:vendo|vende|venta|se|en|disponible|oferta|mi|el|un|apple|nuevo|usado|hola|buenas|buenos|buen|dias|dia|tardes|noches|grupo|saludos)(?![a-z0-9])){0,4}[^a-z0-9]*)(\d{1,2})(e(?![a-z]))?(?:\s*(pro\s*max|promax|pro|plus|mini|max)(?![a-z]))?(?![a-z0-9]|[.,']\d|\s*(?:meses|mes|dias|dia|anos|ano|cuotas|mil|k(?![a-z])|m(?![a-z0-9])|millon|palo|%|pulgadas|horas|hora|semanas|veces))`,
);
const IPHONE_SUFFIXED = rx(N + String.raw`(\d{1,2})(e(?![a-z]))?\s*(pro\s*max|promax|pro|plus|mini|max)(?![a-z0-9])`);
const IPHONE_XR = rx(W + String.raw`(xs\s*max|xs|xr)(?![a-z0-9])`);
const IPHONE_SE = rx(W + String.raw`se\s*(2020|2022|2da|3ra|2nd|3rd)(?![0-9a-z])`);
const NOT_AN_IPHONE_NUMBER = new Set([
  "note", "nova", "reno", "magic", "narzo", "mate", "edge", "razr", "find", "honor", "tab", "series", "spark",
  "camon", "hot", "pova", "zenfone", "rog", "xperia", "ace", "nord", "galaxy", "redmi", "poco", "moto", "watch",
  "ipad", "macbook", "pixel", "mi", "xiaomi", "huawei", "samsung", "oppo", "realme", "vivo", "infinix", "tecno",
  "oneplus", "p", "y", "x", "g", "a", "s", "m", "f", "z", "c", "v", "k", "t", "ps", "xbox",
]);

function iphoneShorthand(w: string): Family | null {
  const make = (start: number, end: number, n: number, letter: string, suf: string): Family | null => {
    if (n < 7 || n > 17) return null;
    return {
      start,
      end,
      category: "celular",
      brand: "Apple",
      model: `iPhone ${n}${letter ? "e" : ""}${iphoneSuffix(suf)}`,
    };
  };
  const m = IPHONE_START.exec(w);
  if (m) {
    const start = m[1].length;
    const f = make(start, m[0].length, Number(m[2]), m[3] ?? "", m[4] ?? "");
    if (f) return f;
  }
  for (const h of hits(w, IPHONE_SUFFIXED)) {
    if (NOT_AN_IPHONE_NUMBER.has(prevWord(w, h.start))) continue;
    const f = make(h.start, h.end, Number(h.g[0]), h.g[1], h.g[2]);
    if (f) return f;
  }
  const x = hits(w, IPHONE_XR)[0];
  if (x) {
    const label = x.g[0].replace(/\s+/g, " ").replace("xs max", "XS Max").replace("xs", "XS").replace("xr", "XR");
    return { start: x.start, end: x.end, category: "celular", brand: "Apple", model: `iPhone ${label}` };
  }
  const se = hits(w, IPHONE_SE)[0];
  if (se) {
    const g = se.g[0];
    const year = g.startsWith("2") ? "2020" : "2022";
    const label = /^20\d\d$/.test(g) ? g : year;
    return { start: se.start, end: se.end, category: "celular", brand: "Apple", model: `iPhone SE ${label}` };
  }
  return null;
}

/* ── Samsung ── */

const SAM_PREFIX = String.raw`((?:(?:samsung|galaxy)\s*)*)`;
const SAMSUNG_TAB = rx(
  W +
    String.raw`(?:(?:samsung\s*)?galaxy\s*tab|tab(?=\s*[sa]\s*\d))\s*(s|a|active)?\s*(\d{1,2})?([es])?((?:\s*(?:ultra|plus|\+|fe|lite))*)(?![a-z0-9])`,
);
const SAMSUNG_WATCH = rx(
  W + String.raw`(?:samsung\s*)?galaxy\s*watch\s*(\d{1,2})?\s*(classic|pro|fe|ultra)?(?![a-z0-9])`,
);
const SAMSUNG_BUDS = rx(
  W + String.raw`(?:samsung\s*)?galaxy\s*buds((?:\s*(?:live|pro|fe|plus|\+|[1-4](?![0-9]|[.,']\d)))*)(?![a-z0-9])`,
);
const SAMSUNG_FOLD = rx(W + SAM_PREFIX + String.raw`(z\s*)?(fold|flip)\s*(\d{1,2})?(?![a-z0-9])`);
const SAMSUNG_SERIES = rx(
  W +
    SAM_PREFIX +
    String.raw`(?:(s|a|m|f)(\s*)(\d{1,3})([es])?|note\s*(\d{1,2}))((?:\s*(?:ultra|plus|\+|fe|lite))*)(?![a-z0-9])`,
);

function samsungSuffix(raw: string): string {
  return fmtSuffix(raw).replace(" Plus", "+");
}

const samsungTab: Matcher = (w) => {
  const h = hits(w, SAMSUNG_TAB)[0];
  if (!h) return null;
  const [line, num, letter, suf] = h.g;
  const model = `Galaxy Tab${line ? ` ${line === "active" ? "Active" : line.toUpperCase()}` : ""}${num ? `${line ? "" : " "}${num}` : ""}${letter}${samsungSuffix(suf)}`;
  return { start: h.start, end: h.end, category: "tablet", brand: "Samsung", model: model.replace(/\s+/g, " ").trim() };
};
const samsungWatch: Matcher = (w) => {
  const h = hits(w, SAMSUNG_WATCH)[0];
  if (!h) return null;
  const [num, variant] = h.g;
  const model = ["Galaxy Watch", num, cap(variant)].filter(Boolean).join(" ");
  return { start: h.start, end: h.end, category: "reloj", brand: "Samsung", model };
};
const samsungBuds: Matcher = (w) => {
  const h = hits(w, SAMSUNG_BUDS)[0];
  if (!h) return null;
  const tokens = (h.g[0].match(/live|pro|fe|plus|\+|\d/g) ?? []).map((t) => (/\d|\+/.test(t) ? t : cap(t)));
  return {
    start: h.start,
    end: h.end,
    category: "audio",
    brand: "Samsung",
    model: ["Galaxy Buds", ...tokens].join(" "),
  };
};
const samsungFold: Matcher = (w) => {
  for (const h of hits(w, SAMSUNG_FOLD)) {
    const [prefix, z, kind, num] = h.g;
    if (!prefix.trim() && !z && !num) continue;
    return {
      start: h.start,
      end: h.end,
      category: "celular",
      brand: "Samsung",
      model: `Galaxy Z ${cap(kind)}${num ? ` ${num}` : ""}`,
    };
  }
  return null;
};
const samsungSeries: Matcher = (w) => {
  for (const h of hits(w, SAMSUNG_SERIES)) {
    const [prefix, letter, space, num, variant, noteNum, suf] = h.g;
    const hasPrefix = Boolean(prefix.trim());
    if (noteNum) {
      return {
        start: h.start,
        end: h.end,
        category: "celular",
        brand: "Samsung",
        model: `Galaxy Note ${noteNum}${samsungSuffix(suf)}`,
      };
    }
    if (!hasPrefix && space) continue; // "a 2.1" no es un Galaxy A2
    if (!hasPrefix && (letter === "m" || letter === "f")) continue;
    if (!hasPrefix && letter === "a" && num.length !== 2) continue;
    if (!hasPrefix && letter === "s" && num.length > 2) continue;
    if (hasPrefix && space && STORAGE_GB.includes(Number(num))) continue;
    return {
      start: h.start,
      end: h.end,
      category: "celular",
      brand: "Samsung",
      model: `Galaxy ${letter.toUpperCase()}${num}${variant}${samsungSuffix(suf)}`,
    };
  }
  return null;
};

/* ── Xiaomi / Redmi / Poco ── */

const REDMI = rx(
  W + String.raw`(?:xiaomi\s*)?redmi\s*(note\s*)?(?:(` + NOT_STORAGE + String.raw`[a-z]?\d{1,3}[a-z]?)(?![a-z0-9]))?` + SUFFIX_LOOP + String.raw`(?![a-z0-9])`,
);
const POCO = rx(
  W + String.raw`(?:xiaomi\s*)?poco(?![a-z])\s*(?:([a-z]\s?` + NOT_STORAGE + String.raw`\d{1,3}[a-z]?)(?![a-z0-9]))?` + SUFFIX_LOOP + String.raw`(?![a-z0-9])`,
);
const XIAOMI_NUM = rx(
  W + String.raw`xiaomi\s*(mi\s*)?(` + NOT_STORAGE + String.raw`\d{1,2}[a-z]?)(?![a-z0-9])` + SUFFIX_LOOP + String.raw`(?![a-z0-9])`,
);
const XIAOMI_PAD = rx(W + String.raw`(xiaomi|redmi)\s*pad\s*(\d{1,2})?\s*(pro|se)?(?![a-z0-9])`);
const XIAOMI_BAND = rx(W + String.raw`(?:xiaomi\s*)?mi\s*(?:smart\s*)?band\s*(\d{1,2})(?![0-9])`);

const redmi: Matcher = (w) => {
  const h = hits(w, REDMI)[0];
  if (!h) return null;
  const [note, token, suf] = h.g;
  const model = `Redmi${note ? " Note" : ""}${token ? ` ${token.toUpperCase()}` : ""}${fmtSuffix(suf)}`;
  return { start: h.start, end: h.end, category: "celular", brand: "Xiaomi", model };
};
const poco: Matcher = (w) => {
  const h = hits(w, POCO)[0];
  if (!h) return null;
  const [token, suf] = h.g;
  const model = `POCO${token ? ` ${token.replace(/\s+/g, "").toUpperCase()}` : ""}${fmtSuffix(suf)}`;
  return { start: h.start, end: h.end, category: "celular", brand: "Xiaomi", model };
};
const xiaomiNum: Matcher = (w) => {
  const h = hits(w, XIAOMI_NUM)[0];
  if (!h) return null;
  const [mi, token, suf] = h.g;
  const model = `Xiaomi ${mi ? "Mi " : ""}${token.toUpperCase()}${fmtSuffix(suf)}`;
  return { start: h.start, end: h.end, category: "celular", brand: "Xiaomi", model };
};
const xiaomiPad: Matcher = (w) => {
  const h = hits(w, XIAOMI_PAD)[0];
  if (!h) return null;
  const [brand, num, variant] = h.g;
  const model = [cap(brand), "Pad", num, cap(variant)].filter(Boolean).join(" ");
  return { start: h.start, end: h.end, category: "tablet", brand: "Xiaomi", model };
};
const xiaomiBand: Matcher = (w) => {
  const h = hits(w, XIAOMI_BAND)[0];
  if (!h) return null;
  return { start: h.start, end: h.end, category: "reloj", brand: "Xiaomi", model: `Xiaomi Smart Band ${h.g[0]}` };
};

/* ── Motorola ── */

const MOTO = rx(
  W +
    String.raw`(motorola|moto)(?![a-z])\s*(?:(?:(g|e|z|one)(?:(\d{1,3}[a-z]?)|\s+` +
    NOT_STORAGE +
    String.raw`(\d{1,3}[a-z]?))?|(edge)\s*(` +
    NOT_STORAGE +
    String.raw`\d{2,3}[a-z]?)?|(razr)\s*(\d{2}[a-z]?)?)(?![a-z0-9]))?` +
    SUFFIX_LOOP +
    String.raw`(?![a-z0-9])`,
);
const RAZR = rx(W + String.raw`razr\s*(\d{2}[a-z]?)(?![a-z0-9])` + SUFFIX_LOOP + String.raw`(?![a-z0-9])`);

const motorola: Matcher = (w) => {
  for (const h of hits(w, MOTO)) {
    const [word, series, glued, spaced, edge, edgeNum, razr, razrNum, suf] = h.g;
    const num = glued || spaced;
    if (series) {
      const model = `Moto ${series === "one" ? "One" : series.toUpperCase()}${num ? (series === "one" ? ` ${num.toUpperCase()}` : num.toUpperCase()) : ""}${fmtSuffix(suf)}`;
      return { start: h.start, end: h.end, category: "celular", brand: "Motorola", model };
    }
    if (edge) {
      return { start: h.start, end: h.end, category: "celular", brand: "Motorola", model: `Motorola Edge${edgeNum ? ` ${edgeNum.toUpperCase()}` : ""}${fmtSuffix(suf)}` };
    }
    if (razr) {
      return { start: h.start, end: h.end, category: "celular", brand: "Motorola", model: `Motorola Razr${razrNum ? ` ${razrNum}` : ""}${fmtSuffix(suf)}` };
    }
    if (word === "motorola") return { start: h.start, end: h.start + word.length, category: "celular", brand: "Motorola", weak: true };
  }
  const r = hits(w, RAZR)[0];
  if (r) {
    return { start: r.start, end: r.end, category: "celular", brand: "Motorola", model: `Motorola Razr ${r.g[0]}${fmtSuffix(r.g[1])}` };
  }
  return null;
};

/* ── Huawei, Honor, Google, otras marcas ── */

const HUAWEI = rx(
  W +
    String.raw`huawei(?![a-z])\s*(?:(?:(p|y)(\d{1,3}[a-z]?)|(mate|nova)\s*(` +
    NOT_STORAGE +
    String.raw`\d{1,3}[a-z]?))(?![a-z0-9]))?((?:\s*(?:pro|plus|\+|lite|prime|max|ultra|pura|art|rs))*)(?![a-z0-9])`,
);
const huawei: Matcher = (w) => {
  const h = hits(w, HUAWEI)[0];
  if (!h) return null;
  const [l1, n1, l2, n2, suf] = h.g;
  const letter = l1 || l2;
  const num = n1 || n2;
  if (!letter) {
    const next = /^\s*(watch|band|matepad|matebook|freebuds|buds|pad|tab|tablet)/.exec(w.slice(h.end));
    return { start: h.start, end: h.start + "huawei".length, brand: "Huawei", category: next ? undefined : "celular", weak: true };
  }
  const label = l1 ? `${letter.toUpperCase()}${num.toUpperCase()}` : `${cap(letter)} ${num.toUpperCase()}`;
  const tokens = suf.match(/pro|plus|\+|lite|prime|max|ultra|pura|art|rs/g) ?? [];
  const sfx = tokens.map((t) => (t === "+" ? "+" : t === "rs" ? " RS" : ` ${cap(t)}`)).join("");
  return { start: h.start, end: h.end, category: "celular", brand: "Huawei", model: `Huawei ${label}${sfx}` };
};

const PIXEL = rx(
  W +
    String.raw`(?:google\s*)?pixel(?![a-z])\s*(?:(watch|buds|tablet)\s*(\d)?|(\d{1,2})\s?(a)?(?![a-z0-9]))?((?:\s*(?:pro\s*xl|pro\s*fold|pro|xl|fold))*)(?![a-z0-9])`,
);
const pixel: Matcher = (w) => {
  const h = hits(w, PIXEL)[0];
  if (!h) return null;
  const [kind, kindNum, num, a, suf] = h.g;
  if (kind) {
    const category: Category = kind === "watch" ? "reloj" : kind === "buds" ? "audio" : "tablet";
    return { start: h.start, end: h.end, category, brand: "Google", model: `Pixel ${cap(kind)}${kindNum ? ` ${kindNum}` : ""}` };
  }
  return {
    start: h.start,
    end: h.end,
    category: "celular",
    brand: "Google",
    model: `Pixel${num ? ` ${num}${a}` : ""}${fmtSuffix(suf)}`,
  };
};

const OTHER_BRANDS: Record<string, string> = {
  oneplus: "OnePlus",
  oppo: "Oppo",
  realme: "Realme",
  honor: "Honor",
  tecno: "Tecno",
  infinix: "Infinix",
  vivo: "Vivo",
  nokia: "Nokia",
  zte: "ZTE",
};
const OTHER_BRAND = rx(W + String.raw`(one\s*plus|oneplus|oppo|realme|honor|tecno|infinix|vivo|nokia|zte)(?![a-z0-9])`);
const OTHER_TOKEN =
  /^\s+(?:(?:reno|nord|narzo|magic|hot|spark|camon|note|find|pova|phantom|pro|plus|max|ultra|lite|neo|gt|ace|turbo|prime|fe|se|nfc|x|y|v|c|t)(?![a-z0-9])|[a-z]{0,2}\d{1,3}[a-z]?(?![a-z0-9]))/;
const otherBrand: Matcher = (w) => {
  const h = hits(w, OTHER_BRAND)[0];
  if (!h) return null;
  const brand = OTHER_BRANDS[h.g[0].replace(/\s+/g, "")];
  let end = h.end;
  const tokens: string[] = [];
  let hasNumber = false;
  for (let i = 0; i < 4; i++) {
    const m = OTHER_TOKEN.exec(w.slice(end));
    if (!m) break;
    const token = m[0].trim();
    if (/^\d+$/.test(token) && STORAGE_GB.includes(Number(token))) break;
    if (/\d/.test(token)) hasNumber = true;
    tokens.push(/\d/.test(token) || token.length <= 2 ? token.toUpperCase() : cap(token));
    end += m[0].length;
  }
  if (!hasNumber) return { start: h.start, end: h.end, category: "celular", brand, weak: true };
  return { start: h.start, end, category: "celular", brand, model: `${brand} ${tokens.join(" ")}` };
};

/* ── Consolas ── */

const PLAYSTATION = rx(W + String.raw`(?:play\s*station|ps)\s*([2-5])(?![0-9])`);
const PS_TAIL = { variant: /^\s*(slim|pro)(?![a-z])/ };
const XBOX = rx(W + String.raw`xbox(?![a-z])\s*(?:(series\s*(x|s)|one\s*(x|s)?|360)(?![a-z0-9]))?`);
const SWITCH = rx(W + String.raw`(nintendo\s*)?switch(?![a-z])(?:\s*(oled|lite|2)(?![a-z0-9]))?`);
const STEAM_DECK = rx(W + String.raw`steam\s*deck(?![a-z])(?:\s*(oled|lcd)(?![a-z]))?`);
const ROG_ALLY = rx(W + String.raw`(?:asus\s*)?rog\s*ally(?![a-z])(?:\s*(x)(?![a-z]))?`);

const consoles: Matcher = (w) => {
  const ps = hits(w, PLAYSTATION)[0];
  const xbox = hits(w, XBOX)[0];
  const sw = hits(w, SWITCH).find((h) => h.g[0] || h.g[1]);
  const deck = hits(w, STEAM_DECK)[0];
  const ally = hits(w, ROG_ALLY)[0];
  const candidates: Family[] = [];
  if (ps) {
    const { end, got } = tail(w, ps.end, PS_TAIL);
    candidates.push({
      start: ps.start,
      end,
      category: "consola",
      brand: "Sony",
      model: `PlayStation ${ps.g[0]}${got.variant ? ` ${cap(got.variant[0])}` : ""}`,
    });
  }
  if (xbox) {
    const [series, sx, ox] = xbox.g;
    const label = !series
      ? ""
      : series.startsWith("series")
        ? ` Series ${sx.toUpperCase()}`
        : series.startsWith("one")
          ? ` One${ox ? ` ${ox.toUpperCase()}` : ""}`
          : " 360";
    candidates.push({ start: xbox.start, end: xbox.end, category: "consola", brand: "Microsoft", model: `Xbox${label}` });
  }
  if (sw) {
    const v = sw.g[1];
    candidates.push({
      start: sw.start,
      end: sw.end,
      category: "consola",
      brand: "Nintendo",
      model: `Nintendo Switch${v === "2" ? " 2" : v ? ` ${v === "oled" ? "OLED" : "Lite"}` : ""}`,
    });
  }
  if (deck) {
    candidates.push({
      start: deck.start,
      end: deck.end,
      category: "consola",
      brand: "Valve",
      model: `Steam Deck${deck.g[0] ? ` ${deck.g[0].toUpperCase()}` : ""}`,
    });
  }
  if (ally) {
    candidates.push({
      start: ally.start,
      end: ally.end,
      category: "consola",
      brand: "Asus",
      model: `ROG Ally${ally.g[0] ? " X" : ""}`,
    });
  }
  candidates.sort((a, b) => a.start - b.start);
  return candidates[0] ?? null;
};

/* ── Audio ── */

const AUDIO_BRAND = rx(W + String.raw`(jbl|bose|beats|marshall|sennheiser|soundcore|harman\s*kardon)(?![a-z])`);
const AUDIO_BRAND_LABEL: Record<string, string> = {
  jbl: "JBL",
  bose: "Bose",
  beats: "Beats",
  marshall: "Marshall",
  sennheiser: "Sennheiser",
  soundcore: "Soundcore",
  harmankardon: "Harman Kardon",
};
const audioBrand: Matcher = (w) => {
  const h = hits(w, AUDIO_BRAND)[0];
  if (!h) return null;
  const key = h.g[0].replace(/\s+/g, "");
  return {
    start: h.start,
    end: h.end,
    category: "audio",
    brand: AUDIO_BRAND_LABEL[key] ?? cap(key),
  };
};

/* ── Solo marca ── */

const BRAND_ONLY: Array<{ re: RegExp; brand: string; category?: Category }> = [
  { re: rx(W + String.raw`(samsung)(?![a-z])`), brand: "Samsung", category: "celular" },
  { re: rx(W + String.raw`(xiaomi)(?![a-z])`), brand: "Xiaomi", category: "celular" },
  { re: rx(W + String.raw`(huawei)(?![a-z])`), brand: "Huawei", category: "celular" },
  { re: rx(W + String.raw`(apple)(?![a-z])`), brand: "Apple" },
];
const LAPTOP_BRAND = rx(
  W +
    String.raw`(lenovo|dell|hp|acer|msi|razer|alienware|asus|thinkpad|ideapad|legion|vivobook|zenbook|inspiron|latitude|pavilion|omen|nitro|aspire|predator|xps|elitebook|probook)(?![a-z0-9])`,
);
const LAPTOP_BRAND_OF: Record<string, string> = {
  thinkpad: "Lenovo",
  ideapad: "Lenovo",
  legion: "Lenovo",
  vivobook: "Asus",
  zenbook: "Asus",
  inspiron: "Dell",
  latitude: "Dell",
  xps: "Dell",
  pavilion: "HP",
  omen: "HP",
  elitebook: "HP",
  probook: "HP",
  nitro: "Acer",
  aspire: "Acer",
  predator: "Acer",
  hp: "HP",
  msi: "MSI",
};

/** Marca de portátil: solo si hay una pista de que es un portátil (palabra clave o línea de producto). */
function laptopBrand(w: string): Family | null {
  const h = hits(w, LAPTOP_BRAND)[0];
  if (!h) return null;
  const word = h.g[0];
  const isLine = word in LAPTOP_BRAND_OF && !["hp", "msi"].includes(word);
  const hasKeyword = /(?:^|[^a-z0-9])(?:portatil|laptop|notebook|computador|computadora)(?![a-z])/.test(w);
  if (word === "asus" && !hasKeyword) return null;
  const brand = LAPTOP_BRAND_OF[word] ?? cap(word);
  // La línea (ThinkPad, Vivobook…) es parte del modelo: se deja en el texto para que quede en `details`.
  return { start: h.start, end: isLine ? h.start : h.end, category: "portatil", brand };
}

const FAMILY_MATCHERS: Matcher[] = [
  samsungTab,
  samsungWatch,
  samsungBuds,
  samsungFold,
  samsungSeries,
  xiaomiPad,
  xiaomiBand,
  redmi,
  poco,
  xiaomiNum,
  motorola,
  huawei,
  pixel,
  otherBrand,
  iphoneExplicit,
  ipad,
  macbook,
  airpods,
  appleWatch,
  consoles,
  audioBrand,
];

/** El primer match más a la izquierda; a igualdad gana el que esté antes en la lista. */
function pickFamily(w: string): Family | null {
  let best: Family | null = null;
  for (const matcher of FAMILY_MATCHERS) {
    const f = matcher(w);
    if (f && (!best || f.start < best.start)) best = f;
  }
  return best;
}

function brandOnly(w: string): Family | null {
  let best: Family | null = null;
  for (const { re, brand, category } of BRAND_ONLY) {
    const h = hits(w, re)[0];
    if (h && (!best || h.start < best.start)) {
      best = { start: h.start, end: h.end, brand, category, weak: Boolean(category) };
    }
  }
  return best;
}

const CATEGORY_KEYWORDS: Array<{ re: RegExp; category: Category }> = [
  { re: rx(W + String.raw`(reloj|smartwatch|smart\s*watch|watch|band|garmin|amazfit|fitbit)(?![a-z])`), category: "reloj" },
  { re: rx(W + String.raw`(tablet|tableta|tab)(?![a-z])`), category: "tablet" },
  { re: rx(W + String.raw`(audifonos?|auriculares|earbuds?|buds|parlante|bocina|speaker|soundbar|headphones?|diadema|audio)(?![a-z])`), category: "audio" },
  { re: rx(W + String.raw`(portatil|laptop|notebook|computador|computadora)(?![a-z])`), category: "portatil" },
  { re: rx(W + String.raw`(consola|playstation|xbox|nintendo|videojuegos?)(?![a-z])`), category: "consola" },
  { re: rx(W + String.raw`(celular|telefono|smartphone|movil|cel)(?![a-z])`), category: "celular" },
  { re: rx(W + String.raw`(cargador|cable|forro|funda|protector|case|estuche|power\s*bank|adaptador|soporte|correa|manilla|magsafe)(?![a-z])`), category: "accesorio" },
];

const ACCESSORY_LEAD = rx(
  W +
    String.raw`(cargador|cable|forro|funda|protector|vidrio|templado|case|estuche|soporte|correa|manilla|power\s*bank|adaptador|base)(?![a-z])`,
);
const ACCESSORY_GAP = /^\s*(?:(?:para|de|del|el|la|original|compatible|tipo|templado|pantalla|magsafe|silicona|cuero)\s+){0,3}$/;

/** True si el texto empieza por un accesorio que nombra al equipo justo después ("forro para iphone 13"). */
function isAccessoryFor(w: string, family: Family): boolean {
  const h = hits(w, ACCESSORY_LEAD)[0];
  if (!h || h.start > family.start) return false;
  return ACCESSORY_GAP.test(w.slice(h.end, family.start));
}

function keywordCategory(w: string): Category | undefined {
  let best: { start: number; category: Category } | undefined;
  for (const { re, category } of CATEGORY_KEYWORDS) {
    const h = hits(w, re)[0];
    if (h && (!best || h.start < best.start)) best = { start: h.start, category };
  }
  return best?.category;
}

/* ────────────────────────────────────────────────────────────────────────────
 * Almacenamiento, batería, IMEI
 * ──────────────────────────────────────────────────────────────────────────── */

const IMEI_RE = rx(N + String.raw`(\d{15})(?![0-9]|[.,']\d)`);

const BATTERY_PREFIX = rx(
  W +
    String.raw`(?:bateria|bat|salud(?:\s+de\s+(?:la\s+)?bateria)?|condicion|health|bh|vida\s+util)\s*(?:de\s+la\s+|de\s+|del\s+|al\s+|en\s+|es\s+|:|=|-)?\s*(\d{2,3})(?:[.,]\d)?(?![0-9])(?!\s*(?:gb|tb|g(?![a-z])|giga))(?:\s*%)?`,
);
const BATTERY_PERCENT = rx(N + String.raw`(\d{2,3}(?:[.,]\d+)?)\s*%`);
const BATTERY_POSTFIX = rx(N + String.raw`(\d{2,3})\s*(?:de\s+)?(?:bateria|bat|salud)(?![a-z])`);

function findBattery(s: Scan): number | undefined {
  for (const re of [BATTERY_PREFIX, BATTERY_PERCENT, BATTERY_POSTFIX]) {
    for (const h of hits(s.w, re)) {
      const value = Math.round(parseFloat(h.g[0].replace(",", ".")));
      if (value >= 50 && value <= 100) {
        s.take(h.start, h.end);
        return value;
      }
    }
  }
  return undefined;
}

const STORAGE_EXPLICIT = rx(N + String.raw`(\d{1,4})\s*(gb|gigas?|g|tb|teras?)(?![a-z0-9])`);
const STORAGE_BARE = rx(N + String.raw`(32|64|128|256|512)(?![a-z0-9]|[.,']\d)`);

function storageLabel(n: number, unit: string): string | null {
  const isTb = unit.startsWith("t");
  if (isTb) return n === 1 || n === 2 || n === 4 ? `${n} TB` : null;
  if (STORAGE_GB.includes(n)) return `${n} GB`;
  if (n === 1024 || n === 2048 || n === 4096) return `${n / 1024} TB`;
  return null;
}

/** Devuelve el almacenamiento explícito ("128gb", "1 tb"); si hay varios gana el más grande (los otros suelen ser RAM). */
function findStorageExplicit(s: Scan): { label: string; start: number; end: number } | undefined {
  let best: { label: string; size: number; start: number; end: number } | undefined;
  for (const h of hits(s.w, STORAGE_EXPLICIT)) {
    const n = Number(h.g[0]);
    const label = storageLabel(n, h.g[1]);
    if (!label) continue;
    const size = label.endsWith("TB") ? parseInt(label) * 1024 : parseInt(label);
    if (!best || size > best.size) best = { label, size, start: h.start, end: h.end };
  }
  if (best) s.take(best.start, best.end);
  return best;
}

/* ────────────────────────────────────────────────────────────────────────────
 * Colores
 * ──────────────────────────────────────────────────────────────────────────── */

const COLOR_BASES = [
  "negro", "blanco", "azul", "morado", "rojo", "verde", "rosado", "rosa", "dorado", "plateado", "gris", "titanio",
  "amarillo", "naranja", "lila", "purpura", "violeta", "coral", "crema", "beige", "turquesa", "celeste", "grafito",
  "medianoche",
];
/** Palabras que afinan el tono: "verde alpino", "morado intenso", "verde medianoche", "azul grafito". */
const COLOR_QUALIFIERS = [
  "natural", "desierto", "estelar", "espacial", "sierra", "pacifico", "alpino", "noche", "oscuro", "claro", "menta",
  "intenso", "profundo", "brillante", "mate", "medianoche", "grafito",
];
const COLOR_ACCENTS: Record<string, string> = { purpura: "púrpura", pacifico: "pacífico" };
const COLOR_EN: Record<string, string> = {
  black: "negro",
  white: "blanco",
  blue: "azul",
  red: "rojo",
  green: "verde",
  pink: "rosa",
  purple: "morado",
  silver: "plateado",
  gold: "dorado",
  gray: "gris",
  grey: "gris",
  midnight: "medianoche",
  starlight: "blanco estelar",
};
const COLOR_RE = rx(
  W +
    String.raw`(` +
    [...COLOR_BASES, ...Object.keys(COLOR_EN)].join("|") +
    String.raw`)(?![a-z0-9])(?:\s+(` +
    [...COLOR_QUALIFIERS, ...COLOR_BASES].join("|") +
    String.raw`)(?![a-z0-9]))?`,
);
const COLOR_EN_PHRASES: Array<[RegExp, string]> = [
  [rx(W + String.raw`(space\s*gr[ae]y)(?![a-z])`), "Gris espacial"],
  [rx(W + String.raw`(space\s*black)(?![a-z])`), "Negro espacial"],
  [rx(W + String.raw`((?:natural|desert|black|white|blue)\s*titanium)(?![a-z])`), ""],
];
const TITANIUM_EN: Record<string, string> = {
  natural: "Titanio natural",
  desert: "Titanio desierto",
  black: "Titanio negro",
  white: "Titanio blanco",
  blue: "Titanio azul",
};

function findColor(s: Scan): string | undefined {
  let best: { start: number; end: number; label: string } | undefined;
  const consider = (start: number, end: number, label: string) => {
    if (!best || start < best.start || (start === best.start && end - start > best.end - best.start)) {
      best = { start, end, label };
    }
  };
  for (const h of hits(s.w, COLOR_RE)) {
    let base = COLOR_EN[h.g[0]] ?? h.g[0];
    let qualifier = h.g[1];
    let end = h.end;
    // "negro blanco" no es un color compuesto; solo "titanio <color>" y los calificadores de tono.
    const isToneQualifier = COLOR_QUALIFIERS.includes(qualifier);
    if (qualifier && !isToneQualifier && base !== "titanio") {
      end = h.start + h.g[0].length;
      qualifier = "";
    }
    if (COLOR_EN[h.g[0]] === "blanco estelar") {
      base = "blanco";
      qualifier = "estelar";
    }
    const words = [base, qualifier].filter(Boolean).map((x) => COLOR_ACCENTS[x] ?? x);
    consider(h.start, end, cap(words.join(" ")));
  }
  for (const [re, label] of COLOR_EN_PHRASES) {
    for (const h of hits(s.w, re)) {
      const first = h.g[0].split(/\s+/)[0];
      consider(h.start, h.end, label || TITANIUM_EN[first] || "");
    }
  }
  const found = best as { start: number; end: number; label: string } | undefined;
  if (!found || !found.label) return undefined;
  s.take(found.start, found.end);
  return found.label;
}

/* ────────────────────────────────────────────────────────────────────────────
 * Condición
 * ──────────────────────────────────────────────────────────────────────────── */

const COMO_NUEVO = rx(W + String.raw`(?:(?:como|casi|semi)\s*nuev[oa]|impecable|inmaculad[oa])(?![a-z])`);
const DIEZ_DIEZ = rx(N + String.raw`10\s*/\s*10(?![0-9])`);
const SIN_DETALLES = rx(W + String.raw`sin\s+(?:ningun\s+)?detalles?(?![a-z])`);
const NUEVO = rx(W + String.raw`(sellad[oa]|sin\s+abrir|nuevo)(?![a-z])`);
const USADO = rx(W + String.raw`(?:usad[oa]|segunda\s*mano)(?![a-z])`);
const DETALLES = rx(
  W +
    String.raw`(?:detalles?|rayon(?:es)?|rayad[oa]s?|golpes?|golpead[oa]s?|cambio\s+de\s+pantalla|pantalla\s+cambiad[oa]|quebrad[oa]|roto|rota|rotura|fisura|trizad[oa]|astillad[oa]|abolladura)(?![a-z])`,
);
/** Sustantivos a los que "nuevo" califica sin hablar del equipo ("cargador nuevo", "protector nuevo"). */
const NOT_THE_DEVICE = new Set([
  "cargador", "cable", "forro", "funda", "protector", "vidrio", "cristal", "case", "estuche", "audifonos",
  "adaptador", "bateria", "pantalla", "tapa", "display", "modulo", "flex", "sim", "camara", "marco", "chasis",
  "caja", "empaque",
]);
const NEGATORS = new Set(["sin", "ningun", "ninguna", "cero", "no"]);

function findCondition(s: Scan): Condition | undefined {
  let nuevo = false;
  let comoNuevo = false;
  let usado = false;

  for (const h of hits(s.w, COMO_NUEVO)) {
    comoNuevo = true;
    s.take(h.start, h.end);
  }
  for (const h of hits(s.w, DIEZ_DIEZ)) {
    comoNuevo = true;
    s.take(s.extendLeft(h.start, /(?:condicion|estado)\s*[:=-]?\s*$/), h.end);
  }
  for (const h of hits(s.w, SIN_DETALLES)) {
    comoNuevo = true;
    s.take(h.start, h.end);
  }
  for (const h of hits(s.w, NUEVO)) {
    if (h.g[0] === "nuevo" && NOT_THE_DEVICE.has(prevWord(s.w, h.start))) continue;
    nuevo = true;
    s.take(h.start, h.end);
  }
  for (const h of hits(s.w, USADO)) {
    if (["poco", "poquito", "casi", "nada", "semi", "muy"].includes(prevWord(s.w, h.start))) continue;
    usado = true;
    s.take(h.start, h.end);
  }

  const flawed = hits(s.w, DETALLES).some((h) => !NEGATORS.has(prevWord(s.w, h.start)));

  if (nuevo) return "nuevo";
  if (comoNuevo) return "como_nuevo";
  if (flawed) return "con_detalles";
  if (usado) return "usado";
  return undefined;
}

/* ────────────────────────────────────────────────────────────────────────────
 * Precio
 * ──────────────────────────────────────────────────────────────────────────── */

type PriceCandidate = { start: number; end: number; value: number; score: number };

const PRICE_KEYWORD_LEFT = /(?:precio|valor|vlr|pido|cuesta|por|en|a|ofrezco)\s*[:=-]?\s*\$?\s*$/;
const PRICE_DOLLAR_LEFT = /\$\s*$/;
const PRICE_SUFFIX_RIGHT = /^\s*(?:pesos|cop|mil\s+pesos)(?![a-z])/;

const PRICE_KEYED = rx(
  W +
    String.raw`(precio|valor|vlr|pido|cuesta|por|en|ofrezco)\s*[:=-]?\s*\$?\s*(\d{1,2}[.,]\d{1,2}|\d{1,2}|\d{3})(?![0-9]|[.,']\d)(?!\s*(?:gb|tb|g(?![a-z])|%|pulgadas|mm|cm|m(?![a-z0-9])|mil|k(?![a-z])|millon|palo))`,
);
const PRICE_SEPARATED = rx(N + String.raw`(\d{1,3}(?:[.,']\d{3})+)(?![0-9]|[.,']\d)`);
const PRICE_MILLIONS = rx(
  N +
    String.raw`(\d+(?:[.,]\d+)?)(?:\s*(?:millones|millon|mill|palos?)|m)(?![a-z0-9])(?:\s*y\s*medio(?![a-z]))?(?:\s*y?\s*(\d{2,3})(?:\s*(?:mil|k)(?![a-z]))?(?![0-9.,'a-z]))?`,
);
const PRICE_THOUSANDS = rx(N + String.raw`(\d{2,4}(?:[.,]\d)?)\s*(?:mil|k)(?![a-z0-9])`);
const PRICE_PLAIN = rx(N + String.raw`(\d{5,9})(?![0-9]|[.,']\d|[a-z])`);
const PRICE_DECIMAL = rx(
  N +
    String.raw`(\d{1,2}[.,]\d{1,2})(?![0-9]|[.,']\d)(?!\s*(?:gb|tb|g(?![a-z])|%|pulgadas?|"|in(?![a-z])|mp|mm|cm|ghz|hz|mah|v(?![a-z])|w(?![a-z])|x(?![a-z])))`,
);

const toNumber = (raw: string) => parseFloat(raw.replace(",", "."));

const NOT_A_PRICE_BEFORE = new Set([
  "pantalla", "display", "pulgadas", "ios", "android", "version", "v", "ram", "camara", "bluetooth", "usb",
]);

function priceCandidates(w: string): PriceCandidate[] {
  const out: PriceCandidate[] = [];
  const push = (start: number, end: number, value: number, score: number) => {
    const v = Math.round(value);
    if (v >= 5_000 && v <= 200_000_000) out.push({ start, end, value: v, score });
  };

  for (const h of hits(w, PRICE_KEYED)) {
    const [kw, raw] = h.g;
    const strong = ["precio", "valor", "vlr", "pido", "cuesta"].includes(kw);
    const n = toNumber(raw);
    if (/[.,]/.test(raw)) {
      if (n >= 0.1 && n <= 30) push(h.start, h.end, n * 1_000_000, 5);
    } else if (strong && raw.length < 3 && n >= 1 && n <= 15) {
      push(h.start, h.end, n * 1_000_000, 5);
    } else if (strong && raw.length === 3 && !STORAGE_GB.includes(n)) {
      push(h.start, h.end, n * 1_000, 5);
    }
  }
  for (const h of hits(w, PRICE_SEPARATED)) {
    let value = Number(h.g[0].replace(/[.,']/g, ""));
    if (value >= 100 && value < 10_000) value *= 1_000; // "1.900" → 1.900.000
    push(h.start, h.end, value, 4);
  }
  for (const h of hits(w, PRICE_MILLIONS)) {
    const [raw, extra] = h.g;
    const n = toNumber(raw);
    if (!(n >= 0.1 && n <= 30)) continue;
    let value = n * 1_000_000;
    if (/y\s*medio/.test(w.slice(h.start, h.end))) value += 500_000;
    if (extra && !(STORAGE_GB.includes(Number(extra)) && !/mil|k/.test(w.slice(h.start, h.end).slice(-4)))) {
      value += Number(extra) * 1_000;
    }
    push(h.start, h.end, value, 4);
  }
  for (const h of hits(w, PRICE_THOUSANDS)) push(h.start, h.end, toNumber(h.g[0]) * 1_000, 4);
  for (const h of hits(w, PRICE_PLAIN)) push(h.start, h.end, Number(h.g[0]), 3);
  for (const h of hits(w, PRICE_DECIMAL)) {
    // "pantalla 6.1", "ios 17.2": un decimal suelto solo es precio si no lo precede algo que lo explique.
    const before = w.slice(Math.max(0, h.start - 25), h.start).match(/[a-z]+/g) ?? [];
    if (before.slice(-2).some((word) => NOT_A_PRICE_BEFORE.has(word))) continue;
    const n = toNumber(h.g[0]);
    if (n >= 0.5 && n <= 9.9) push(h.start, h.end, n * 1_000_000, 1);
  }
  return out;
}

function findPrice(s: Scan): number | undefined {
  const candidates = priceCandidates(s.w);
  if (!candidates.length) return undefined;
  candidates.sort((a, b) => b.score - a.score || a.start - b.start);
  const best = candidates[0];
  let start = s.extendLeft(best.start, PRICE_KEYWORD_LEFT);
  if (start === best.start) start = s.extendLeft(best.start, PRICE_DOLLAR_LEFT);
  const end = s.extendRight(best.end, PRICE_SUFFIX_RIGHT);
  s.take(start, end);
  return best.value;
}

/* ────────────────────────────────────────────────────────────────────────────
 * Resto del texto → details
 * ──────────────────────────────────────────────────────────────────────────── */

const LEADING_NOISE = new Set([
  "vendo", "vende", "venta", "disponible", "oferta", "precio", "valor", "pido", "celular", "cel", "telefono",
  "movil", "equipo", "smartphone", "y", "e", "de", "en", "por", "a", "el", "la", "los", "las", "un", "una", "al",
  "del", "mi", "se",
  // saludos que no describen el producto
  "hola", "buenas", "buenos", "buen", "dia", "dias", "tardes", "noches", "saludos", "grupo", "parceros", "parce",
  "amigos", "hey", "ey",
]);
const TRAILING_NOISE = new Set([...LEADING_NOISE, "con", "o"]);
const EDGE_PUNCT = /^[\s\-–—.:;·•*_~/|!¡¿?"'()[\]]+|[\s\-–—.:;·•*_~/|!¡¿?"'()[\]]+$/g;

function cleanDetails(remaining: string): string | undefined {
  const segments = remaining.split(/[\n\r,;|•·]+|\s[-–—]+\s/);
  const kept: string[] = [];
  for (const raw of segments) {
    const text = raw.replace(/\s+/g, " ").replace(EDGE_PUNCT, "");
    if (!text) continue;
    const words = text.split(" ");
    const norm = words.map((x) => normalize(x).replace(/[^a-z0-9]/g, ""));
    let from = 0;
    let to = words.length;
    while (from < to) {
      if (norm[from] === "se" && norm[from + 1] === "vende") from += 2;
      else if (LEADING_NOISE.has(norm[from]) || norm[from] === "") from++;
      else break;
    }
    while (to > from && (TRAILING_NOISE.has(norm[to - 1]) || norm[to - 1] === "")) to--;
    const piece = words.slice(from, to).join(" ").replace(EDGE_PUNCT, "");
    if (!/[a-zA-ZÀ-ÿ]/.test(piece)) continue;
    kept.push(piece);
  }
  return kept.length ? kept.join(", ") : undefined;
}

/* ────────────────────────────────────────────────────────────────────────────
 * parseListing
 * ──────────────────────────────────────────────────────────────────────────── */

function parse(input: string): ListingDraft {
  const s = new Scan(input.slice(0, MAX_INPUT));
  const out: ListingDraft = {};

  // IMEI (15 dígitos), con su etiqueta si la tiene.
  const imei = hits(s.w, IMEI_RE)[0];
  if (imei) {
    out.imei = imei.g[0];
    s.take(s.extendLeft(imei.start, /imei\s*[:#=-]?\s*$/), imei.end);
  }

  // Batería con marcador ("88%", "bat 88", "salud 88") antes que nada: así no se confunde con almacenamiento ni precio.
  let battery = findBattery(s);

  // Almacenamiento explícito ("128gb", "1 tb").
  let storage = findStorageExplicit(s);

  // Familia: categoría + marca + modelo.
  let family = pickFamily(s.w) ?? iphoneShorthand(s.w) ?? brandOnly(s.w) ?? laptopBrand(s.w);
  let category: Category | undefined;
  // "forro iphone 13 pro", "correa para apple watch": se vende el accesorio, no el equipo.
  // El equipo al que sirve queda en `details`.
  // Si solo hay marca ("cargador samsung") la marca sí es del accesorio y se conserva.
  const accessoryForDevice = Boolean(family?.model && isAccessoryFor(s.w, family));
  if (accessoryForDevice) {
    family = null;
    category = "accesorio";
  }
  if (family) {
    s.take(family.start, family.end);
    if (family.brand) out.brand = family.brand;
    if (family.model) out.model = family.model;
    category = family.weak ? undefined : family.category;
    if (family.weak) category = keywordCategory(s.w) ?? family.category;
    // Palabras sueltas de la marca ("samsung", "apple") que quedaron fuera del modelo.
    if (family.brand) {
      const again = new RegExp(W + String.raw`(${family.brand.toLowerCase()})(?![a-z0-9])`, "g");
      for (const h of hits(s.w, again)) s.take(h.start, h.end);
    }
  } else if (!accessoryForDevice) {
    const apple = hits(s.w, rx(W + String.raw`(apple)(?![a-z])`))[0];
    if (apple) {
      out.brand = "Apple";
      s.take(apple.start, apple.end);
    }
  }
  if (!category) category = keywordCategory(s.w);
  if (category) out.category = category;

  const color = findColor(s);
  if (color) out.color = color;

  const condition = findCondition(s);
  if (condition) out.condition = condition;

  const price = findPrice(s);
  if (price !== undefined) out.askingPrice = price;

  // Almacenamiento suelto ("iphone 12 64", "s23 256") cuando no vino con "gb".
  if (!storage) {
    const bare = hits(s.w, STORAGE_BARE)[0];
    if (bare) {
      storage = { label: `${bare.g[0]} GB`, start: bare.start, end: bare.end };
      s.take(bare.start, bare.end);
    }
  }
  // "16 pro 128 88": un 70–100 pegado al almacenamiento y sin unidad se lee como batería.
  if (battery === undefined && storage) {
    const m = /^\s+(\d{2,3})(?![0-9]|[.,']\d)(?!\s*(?:gb|tb|g(?![a-z])|mil|k(?![a-z])|m(?![a-z0-9])|millon|palo|mm|%))(?![a-z])/.exec(
      s.w.slice(storage.end),
    );
    const value = m ? Number(m[1]) : 0;
    if (m && value >= 70 && value <= 100) {
      const start = storage.end + m[0].indexOf(m[1]);
      s.take(start, start + m[1].length);
      battery = value;
    }
  }

  if (storage) out.storage = storage.label;
  if (battery !== undefined) out.batteryHealth = battery;

  const details = cleanDetails(s.remaining());
  if (details) out.details = details;

  return out;
}

/** Lee un mensaje de WhatsApp ("16 pro 128gb 88% 3.2m") y devuelve solo los campos de los que está razonablemente seguro. Nunca lanza. */
export function parseListing(text: string): ListingDraft {
  try {
    if (typeof text !== "string") return {};
    return parse(text);
  } catch {
    return {};
  }
}

/* ────────────────────────────────────────────────────────────────────────────
 * buildShareText
 * ──────────────────────────────────────────────────────────────────────────── */

const CATEGORY_EMOJI: Record<Category, string> = {
  celular: "📱",
  tablet: "📱",
  portatil: "💻",
  reloj: "⌚",
  audio: "🎧",
  consola: "🎮",
  accesorio: "🔌",
  otro: "📦",
};

const CONDITION_EMOJI: Record<Condition, string> = {
  nuevo: "✨",
  como_nuevo: "✨",
  usado: "✅",
  con_detalles: "⚠️",
};

const APPLE_LINES = ["iphone", "ipad", "macbook", "airpods", "apple watch", "watch", "imac", "mac"];

const plain = (s: string) => normalize(s).trim();

/** "Apple" + "iPhone 16 Pro" → "iPhone 16 Pro"; "Samsung" + "Galaxy S23" → "Samsung Galaxy S23". */
function titleOf(brand: string, model: string): string {
  const b = brand.trim();
  const m = model.trim();
  if (!b) return m;
  if (!m) return b;
  const nb = plain(b);
  const nm = plain(m);
  if (nm === nb || nm.startsWith(`${nb} `)) return m;
  if (nb === "apple" && APPLE_LINES.some((line) => nm === line || nm.startsWith(`${line} `))) return m;
  return `${b} ${m}`;
}

const oneLine = (s: string) => s.replace(/\s*[\r\n]+\s*/g, ", ").replace(/\s+/g, " ").trim();

/** Texto listo para pegar en el grupo de WhatsApp: título en negrita y una línea por dato que exista. */
export function buildShareText(p: ShareableProduct): string {
  const lines: string[] = [];

  const title = [titleOf(p.brand ?? "", p.model ?? ""), (p.storage ?? "").trim()]
    .filter(Boolean)
    .join(" ")
    .replace(/\*/g, "")
    .trim();
  const emoji = CATEGORY_EMOJI[p.category] ?? CATEGORY_EMOJI.otro;
  lines.push(`${emoji} *${title || labelOf(CATEGORIES, p.category) || "Producto"}*`);

  const color = (p.color ?? "").trim();
  if (color) lines.push(cap(color));

  if (typeof p.batteryHealth === "number" && Number.isFinite(p.batteryHealth) && p.batteryHealth > 0) {
    lines.push(`🔋 Batería ${Math.round(p.batteryHealth)}%`);
  }

  if (p.condition) {
    lines.push(`${CONDITION_EMOJI[p.condition] ?? "✨"} ${labelOf(CONDITIONS, p.condition)}`);
  }

  const details = oneLine(p.details ?? "");
  if (details) lines.push(`📝 ${cap(details)}`);

  const accessories = (p.accessories ?? []).map((a) => a.trim()).filter(Boolean);
  if (accessories.length) lines.push(`📦 Incluye: ${accessories.join(", ")}`);

  if (typeof p.askingPrice === "number" && Number.isFinite(p.askingPrice) && p.askingPrice > 0) {
    lines.push(`💰 ${formatCOP(p.askingPrice)}`);
  }

  return lines.join("\n");
}
