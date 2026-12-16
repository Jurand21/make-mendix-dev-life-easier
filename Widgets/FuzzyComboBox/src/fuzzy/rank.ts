import { fuzzyMatch, FuzzinessLevel, Range } from "./fuzzyMatch";
import { plainMatch, PlainMode } from "./plainMatch";

export interface RankedItem<T> {
    item: T;
    score: number;
    ranges: Range[];
}

/**
 * Ranks items against the query. Empty query keeps the original order. Ties are broken by shorter text,
 * then by original index.
 */
export function rank<T>(
    query: string,
    items: readonly T[],
    getText: (item: T) => string,
    level: FuzzinessLevel,
    limit: number
): Array<RankedItem<T>> {
    const max = Math.max(0, Math.floor(limit));
    if (query.trim() === "") {
        return items.slice(0, max).map(item => ({ item, score: 1, ranges: [] }));
    }
    const matched: Array<RankedItem<T> & { length: number; index: number }> = [];
    for (let index = 0; index < items.length; index++) {
        const item = items[index];
        const text = getText(item);
        const m = fuzzyMatch(query, text, level);
        if (m) {
            matched.push({ item, score: m.score, ranges: m.ranges, length: text.length, index });
        }
    }
    matched.sort((a, b) => b.score - a.score || a.length - b.length || a.index - b.index);
    return matched.slice(0, max).map(({ item, score, ranges }) => ({ item, score, ranges }));
}

/**
 * Plain filtering ("contains" / "starts with"): keeps the original order of the items that match (no re-ranking),
 * up to `limit`. An empty query keeps every item.
 */
export function rankPlain<T>(
    query: string,
    items: readonly T[],
    getText: (item: T) => string,
    mode: PlainMode,
    limit: number
): Array<RankedItem<T>> {
    const max = Math.max(0, Math.floor(limit));
    const result: Array<RankedItem<T>> = [];
    for (const item of items) {
        if (result.length >= max) {
            break;
        }
        const m = plainMatch(query, getText(item), mode);
        if (m) {
            result.push({ item, score: m.score, ranges: m.ranges });
        }
    }
    return result;
}
