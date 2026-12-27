import type { Range } from "./fuzzyMatch";
import { normalize, sharpSSpelling } from "./normalize";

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
    const typed = query.trim().replace(/\s+/g, " ");
    const q = normalize(typed);
    if (q === "") {
        return { score: 1, ranges: [] };
    }
    const t = normalize(text);
    // The second spelling covers ß written as "ss" (and the other way round).
    for (const spelling of [q, sharpSSpelling(typed, text)]) {
        if (spelling === undefined) {
            continue;
        }
        const index = mode === "startsWith" ? (t.startsWith(spelling) ? 0 : -1) : t.indexOf(spelling);
        if (index >= 0) {
            return { score: 1, ranges: [[index, index + spelling.length]] };
        }
    }
    return undefined;
}
