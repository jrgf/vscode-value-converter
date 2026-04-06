export type ValueKind = "decimal" | "float" | "hex" | "binary" | "string" | "unknown";

export interface IEEE754Result {
  sign: number;
  signBit: string;
  exponentBits: string;
  mantissaBits: string;
  biasedExponent: number;
  actualExponent: number;
  isSpecial: boolean;
  specialName?: string;
}

export interface ConversionResult {
  kind: ValueKind;
  decimal: string | null;
  hex: string | null;
  binary: string | null;
  ascii: string | null;
  float32Hex: string | null;
  ieee754: IEEE754Result | null;
  original: string;
}

export function detectKind(raw: string): ValueKind {
  const s = raw.trim();
  if (/^0b[01]+$/i.test(s)) return "binary";
  if (/^0x[0-9a-f]+$/i.test(s)) return "hex";
  if (/^-?\d+$/.test(s)) return "decimal";
  if (/^-?\d+\.\d*([eE][+-]?\d+)?$/.test(s) || /^-?\d+[eE][+-]?\d+$/.test(s)) return "float";
  if (/^["'`].*["'`]$/.test(s) || /^[a-zA-Z_]\w*$/.test(s)) return "string";
  return "unknown";
}

export function analyzeIEEE754(n: number): IEEE754Result {
  const buf = new ArrayBuffer(4);
  const view = new DataView(buf);
  view.setFloat32(0, n, false);
  const bits = view.getUint32(0, false);

  const sign = (bits >>> 31) & 1;
  const exponentBiased = (bits >>> 23) & 0xff;
  const mantissa = bits & 0x7fffff;

  const signBit = sign.toString();
  const exponentBits = exponentBiased.toString(2).padStart(8, "0");
  const mantissaBits = mantissa.toString(2).padStart(23, "0");

  let isSpecial = false;
  let specialName: string | undefined;

  if (exponentBiased === 255) {
    isSpecial = true;
    specialName = mantissa === 0 ? (sign ? "-Infinity" : "+Infinity") : "NaN";
  } else if (exponentBiased === 0 && mantissa === 0) {
    isSpecial = true;
    specialName = sign ? "-0" : "+0";
  }

  return {
    sign,
    signBit,
    exponentBits,
    mantissaBits,
    biasedExponent: exponentBiased,
    actualExponent: exponentBiased - 127,
    isSpecial,
    specialName,
  };
}

function numToAll(
  n: number,
  kind: ValueKind
): Pick<ConversionResult, "decimal" | "hex" | "binary" | "ascii" | "float32Hex" | "ieee754"> {
  const isInt = Number.isInteger(n) && kind !== "float";
  const u32 = n >>> 0;

  const buf = new ArrayBuffer(4);
  const view = new DataView(buf);
  view.setFloat32(0, n, false);
  const f32bits = view.getUint32(0, false);
  const float32Hex = "0x" + f32bits.toString(16).toUpperCase().padStart(8, "0");

  return {
    decimal: n.toString(10),
    hex: isInt ? "0x" + u32.toString(16).toUpperCase() : float32Hex + " (f32)",
    binary: isInt ? "0b" + u32.toString(2) : null,
    ascii: isInt && n >= 0 && n <= 0x10ffff ? tryToAscii(n) : null,
    float32Hex: kind === "float" ? float32Hex : null,
    ieee754: kind === "float" ? analyzeIEEE754(n) : null,
  };
}

function tryToAscii(codePoint: number): string | null {
  try {
    if (codePoint < 32 && codePoint !== 9 && codePoint !== 10 && codePoint !== 13) {
      return `<ctrl: 0x${codePoint.toString(16).toUpperCase()}>`;
    }
    return `"${String.fromCodePoint(codePoint)}"`;
  } catch {
    return null;
  }
}

function stringToAll(
  s: string
): Pick<ConversionResult, "decimal" | "hex" | "binary" | "ascii" | "float32Hex" | "ieee754"> {
  const unquoted = s.replace(/^["'`]|["'`]$/g, "");
  const codePoints = Array.from(unquoted).map((c) => c.codePointAt(0)!);

  if (codePoints.length === 0) {
    return { decimal: null, hex: null, binary: null, ascii: `"${unquoted}"`, float32Hex: null, ieee754: null };
  }

  return {
    decimal: codePoints.map((b) => b.toString(10)).join(" "),
    hex: codePoints.map((b) => "0x" + b.toString(16).toUpperCase()).join(" "),
    binary: codePoints.map((b) => "0b" + b.toString(2)).join(" "),
    ascii: `"${unquoted}"`,
    float32Hex: null,
    ieee754: null,
  };
}

export function convert(raw: string): ConversionResult {
  const s = raw.trim();
  const kind = detectKind(s);

  const base: ConversionResult = {
    kind,
    original: s,
    decimal: null,
    hex: null,
    binary: null,
    ascii: null,
    float32Hex: null,
    ieee754: null,
  };

  switch (kind) {
    case "decimal": {
      const n = parseInt(s, 10);
      return { ...base, ...numToAll(n, "decimal") };
    }
    case "float": {
      const n = parseFloat(s);
      return { ...base, ...numToAll(n, "float"), decimal: s };
    }
    case "hex": {
      const n = parseInt(s, 16);
      return { ...base, ...numToAll(n, "decimal") };
    }
    case "binary": {
      const n = parseInt(s.replace(/^0b/i, ""), 2);
      return { ...base, ...numToAll(n, "decimal") };
    }
    case "string": {
      return { ...base, ...stringToAll(s) };
    }
    default:
      return base;
  }
}

export function toMarkdown(result: ConversionResult): string {
  if (result.kind === "unknown") {
    return `**Value Converter**\n\nCould not parse \`${result.original}\``;
  }

  const rows: string[] = [];
  const add = (label: string, value: string | null, isCurrent: boolean) => {
    if (value === null) return;
    const marker = isCurrent ? " (current)" : "";
    rows.push(`| ${label} | \`${value}\`${marker} |`);
  };

  add("Decimal", result.decimal, result.kind === "decimal");
  add("Hexadecimal", result.hex, result.kind === "hex");
  add("Binary", result.binary, result.kind === "binary");
  add("ASCII / String", result.ascii, result.kind === "string");

  if (result.float32Hex) {
    add("Float32 bits (hex)", result.float32Hex, false);
  }

  let table = "";
  if (rows.length > 0) {
    table = ["| Format | Value |", "|--------|-------|", ...rows].join("\n") + "\n\n";
  }

  let ieee = "";
  if (result.ieee754 && !result.ieee754.isSpecial) {
    const f = result.ieee754;
    ieee =
      `**IEEE 754 (float32)**\n\n` +
      `\`[${f.signBit}] [${f.exponentBits}] [${f.mantissaBits}]\`\n\n` +
      `| Field | Bits | Value |\n` +
      `|-------|------|-------|\n` +
      `| Sign | \`${f.signBit}\` | ${f.sign === 0 ? "+" : "-"} |\n` +
      `| Exponent | \`${f.exponentBits}\` | ${f.biasedExponent} - 127 = **${f.actualExponent}** |\n` +
      `| Mantissa | \`${f.mantissaBits}\` | 1.mantissa |\n`;
  } else if (result.ieee754?.isSpecial) {
    ieee = `**IEEE 754:** \`${result.ieee754.specialName}\`\n\n`;
  }

  const minWidth = computeMinWidth(result);
  const sizer = `\n\n<div style="min-width:${minWidth}px"></div>`;

  return `**Value Converter** — \`${result.original}\`\n\n${table}${ieee}${sizer}`;
}

function computeMinWidth(result: ConversionResult): number {
  const ieee754Bits = result.ieee754 && !result.ieee754.isSpecial
    ? `[${result.ieee754.signBit}] [${result.ieee754.exponentBits}] [${result.ieee754.mantissaBits}]`
    : null;

  const candidates = [
    result.decimal,
    result.hex,
    result.binary,
    result.ascii,
    result.float32Hex,
    ieee754Bits,
  ].filter((v): v is string => v !== null);

  const longestValue = candidates.reduce((max, v) => Math.max(max, v.length), 0);
  const estimatedWidth = (longestValue + 24) * 8;
  return Math.min(Math.max(estimatedWidth, 320), 640);
}
