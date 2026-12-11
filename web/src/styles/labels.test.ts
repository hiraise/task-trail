/// <reference types="node" />

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const css = readFileSync(resolve(process.cwd(), "src/styles/globals.css"), "utf8");
const lightBlock = css.match(/:root\s*\{([^}]*)\}/)?.[1];
const darkBlock = css.match(/:root\[data-theme="dark"\]\s*\{([^}]*)\}/)?.[1];

if (!lightBlock || !darkBlock) throw new Error("Both theme token blocks are required");

const LABEL_COLORS = ["gray", "red", "orange", "yellow", "green", "teal", "blue", "purple"] as const;

type Rgb = [number, number, number];

function parseTokens(block: string) {
  return new Map(
    Array.from(block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g), (match) => [match[1], match[2].trim()]),
  );
}

function parseColor(value: string): Rgb {
  const hex = value.match(/^#([\da-f]{6})$/i);

  if (hex) {
    return [0, 2, 4].map((offset) => Number.parseInt(hex[1].slice(offset, offset + 2), 16)) as Rgb;
  }

  const rgb = value.match(
    /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/,
  );

  if (!rgb || (rgb[4] !== undefined && Number(rgb[4]) !== 1)) {
    throw new Error(`Unsupported or non-opaque label color: ${value}`);
  }

  return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
}

function luminance(color: Rgb) {
  const [red, green, blue] = color.map((channel) => {
    const value = channel / 255;

    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(background: string, text: string) {
  const first = luminance(parseColor(background));
  const second = luminance(parseColor(text));
  const lighter = Math.max(first, second);
  const darker = Math.min(first, second);

  return (lighter + 0.05) / (darker + 0.05);
}

function token(tokens: Map<string, string>, name: string) {
  const value = tokens.get(name);

  if (!value) throw new Error(`Missing token ${name}`);

  return value;
}

describe.each([
  ["light", parseTokens(lightBlock)],
  ["dark", parseTokens(darkBlock)],
])("%s label palette", (_theme, tokens) => {
  it.each(LABEL_COLORS)("%s text has at least 5:1 contrast", (color) => {
    const background = token(tokens, `--label-${color}-bg`);
    const text = token(tokens, `--label-${color}-text`);

    expect(contrast(background, text)).toBeGreaterThanOrEqual(5);
  });
});
