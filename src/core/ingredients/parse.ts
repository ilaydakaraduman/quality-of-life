/**
 * Deterministic ingredient-list parser (SPEC §5.2.1 `ParsedIngredient`).
 *
 * - Splits on commas/semicolons and sentence breaks (". ") at bracket depth 0.
 * - Text inside top-level brackets ( [ { becomes sub-ingredients, parsed recursively.
 * - Drops group labels ("contains 2% or less of:", "vitamins and minerals:") and
 *   stops at a trailing allergen statement ("Contains: wheat, soy.") or a cross-contact
 *   statement ("May contain peanuts.", "Made in a facility that processes milk.").
 * - Normalizes to lowercase, collapses whitespace, strips list noise ("and", "*", ".").
 */
import type { ParsedIngredient } from "@/core/types";
import { CONTAINS_START, CROSS_CONTACT_START } from "./statements";

const OPEN = new Set(["(", "[", "{"]);
const CLOSE = new Set([")", "]", "}"]);

/** Split at depth 0 on `,` `;` and `. ` (a period followed by whitespace). */
function splitTopLevel(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text.charAt(i);
    if (OPEN.has(ch)) depth++;
    else if (CLOSE.has(ch)) depth = Math.max(0, depth - 1);
    const sentenceBreak = ch === "." && /\s/.test(text.charAt(i + 1));
    if (depth === 0 && (ch === "," || ch === ";" || sentenceBreak)) {
      parts.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  parts.push(current);
  return parts;
}

/** Separate a segment into its name (outside brackets) and the inner text of its brackets. */
function splitNameAndInner(segment: string): { name: string; inner: string[] } {
  let depth = 0;
  let name = "";
  let buf = "";
  const inner: string[] = [];
  for (const ch of segment) {
    if (OPEN.has(ch)) {
      if (depth > 0) buf += ch;
      depth++;
    } else if (CLOSE.has(ch)) {
      depth = Math.max(0, depth - 1);
      if (depth === 0) {
        inner.push(buf);
        buf = "";
      } else buf += ch;
    } else if (depth > 0) buf += ch;
    else name += ch;
  }
  if (buf) inner.push(buf); // unclosed bracket: keep its content as sub-ingredients
  return { name, inner };
}

const LEADING_NOISE = /^(?:ingredients\s*:\s*|and\/or\s+|and\s+|or\s+)+/;

export function normalizeName(raw: string): string {
  let s = raw.toLowerCase().replace(/\s+/g, " ").trim();
  // Drop a group label such as "contains 2% or less of:" or "vitamins and minerals:".
  const colon = s.lastIndexOf(":");
  if (colon !== -1) s = s.slice(colon + 1).trim();
  s = s.replace(LEADING_NOISE, "");
  s = s.replace(/[\s.*†‡,;]+$/g, "").replace(/^[\s.*,;]+/g, "");
  return s.trim();
}

export function parseIngredients(text: string): ParsedIngredient[] {
  const result: ParsedIngredient[] = [];
  for (const segment of splitTopLevel(text)) {
    const trimmed = segment.trim().toLowerCase();
    // The rest is an allergen or cross-contact statement, not ingredients.
    if (CONTAINS_START.test(trimmed) || CROSS_CONTACT_START.test(trimmed)) break;
    const { name: rawName, inner } = splitNameAndInner(segment);
    const subIngredients = inner.flatMap((t) => parseIngredients(t));
    const name = normalizeName(rawName);
    if (name === "" && subIngredients.length === 0) continue;
    if (name === "") {
      // e.g. "(water, almonds)" with no outer name: lift the children
      result.push(...subIngredients);
      continue;
    }
    result.push({ name, subIngredients });
  }
  return result;
}

/** All ingredient names, depth-first, including sub-ingredients. */
export function flattenIngredients(list: ParsedIngredient[]): string[] {
  return list.flatMap((i) => [i.name, ...flattenIngredients(i.subIngredients)]);
}
