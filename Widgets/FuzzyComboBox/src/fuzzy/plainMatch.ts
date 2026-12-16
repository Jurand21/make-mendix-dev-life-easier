import type { Range } from "./fuzzyMatch";
import { normalize } from "./normalize";

/** Plain (non-fuzzy) matching: "contains" = the whole query occurs in the text, "startsWith" = the text starts with it. */
export type PlainMode = "contains" | "startsWith";

export interface PlainResult {
    score: number;
    ranges: Range[];
}

/**
 * Case- and diacritic-insensitive plain match of the whole trimmed query (runs of white space count as one space).
 * Returns the matched range for highlighting, or undefined when the text does not match. An empty query matches.
 * `normalize` keeps the string length, so the range is valid for the original text.
 */
export function plainMatch(query: string, text: string, mode: PlainMode): PlainResult | undefined {
    const q = normalize(query.trim().replace(/\s+/g, " "));
    if (q === "") {
        return { score: 1, ranges: [] };
    }
    const t = normalize(text);
    const index = mode === "startsWith" ? (t.startsWith(q) ? 0 : -1) : t.indexOf(q);
    if (index < 0) {
        return undefined;
    }
    return { score: 1, ranges: [[index, index + q.length]] };
}
