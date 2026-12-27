import { normalize, sharpSSpelling } from "./normalize";

export type FuzzinessLevel = "strict" | "normal" | "loose";
/** Part of the text to highlight. The end is not included. */
export type Range = [start: number, endExclusive: number];
export interface FuzzyResult {
    score: number;
    ranges: Range[];
}

interface TokenMatch {
    score: number;
    ranges: Range[];
    start: number;
}

interface Word {
    start: number;
    end: number;
    text: string;
}

const ALNUM = /[\p{L}\p{N}]/u;
const WORD = /[\p{L}\p{N}]+/gu;

const isAlnum = (c: string | undefined): boolean => c !== undefined && c !== "" && ALNUM.test(c);

/** Optimal string alignment distance (Damerau-Levenshtein with adjacent transpositions). Returns max + 1 when above max. */
export function osaDistance(a: string, b: string, max: number): number {
    const la = a.length;
    const lb = b.length;
    if (Math.abs(la - lb) > max) {
        return max + 1;
    }
    if (la === 0) {
        return lb;
    }
    if (lb === 0) {
        return la;
    }
    let prev2: number[] = new Array<number>(lb + 1).fill(0);
    let prev: number[] = new Array<number>(lb + 1);
    let cur: number[] = new Array<number>(lb + 1);
    for (let j = 0; j <= lb; j++) {
        prev[j] = j;
    }
    for (let i = 1; i <= la; i++) {
        cur[0] = i;
        let rowMin = cur[0];
        for (let j = 1; j <= lb; j++) {
            const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
            let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
            if (
                i > 1 &&
                j > 1 &&
                a.charCodeAt(i - 1) === b.charCodeAt(j - 2) &&
                a.charCodeAt(i - 2) === b.charCodeAt(j - 1)
            ) {
                v = Math.min(v, prev2[j - 2] + 1);
            }
            cur[j] = v;
            if (v < rowMin) {
                rowMin = v;
            }
        }
        if (rowMin > max) {
            return max + 1;
        }
        const t = prev2;
        prev2 = prev;
        prev = cur;
        cur = t;
    }
    return prev[lb];
}

/** How many typos are allowed. Short words get fewer, because almost everything would match them. */
export function allowedEdits(tokenLength: number, level: FuzzinessLevel): number {
    if (level === "strict") {
        return 0;
    }
    const base = tokenLength <= 3 ? 0 : tokenLength <= 6 ? 1 : 2;
    return level === "loose" ? base + 1 : base;
}

/** Splits the text into words and keeps their positions. */
function findWords(nt: string): Word[] {
    const words: Word[] = [];
    WORD.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = WORD.exec(nt)) !== null) {
        words.push({ start: m.index, end: m.index + m[0].length, text: m[0] });
    }
    return words;
}

/** Joins ranges that touch or overlap. */
function mergeRanges(ranges: Range[]): Range[] {
    if (ranges.length === 0) {
        return ranges;
    }
    const sorted = ranges.map(r => [r[0], r[1]] as Range).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const out: Range[] = [sorted[0]];
    for (let i = 1; i < sorted.length; i++) {
        const last = out[out.length - 1];
        const r = sorted[i];
        if (r[0] <= last[1]) {
            last[1] = Math.max(last[1], r[1]);
        } else {
            out.push(r);
        }
    }
    return out;
}

/** Exact match. The best place is the start of the text, then the start of a word, then anywhere. */
function substringMatch(token: string, nt: string, wordStart: boolean[]): TokenMatch | null {
    let idx = nt.indexOf(token);
    if (idx < 0) {
        return null;
    }
    let bestIdx = idx;
    let best = 0;
    while (idx >= 0) {
        const s = idx === 0 ? 1 : wordStart[idx] ? 0.95 : 0.85;
        if (s > best) {
            best = s;
            bestIdx = idx;
            if (s === 1) {
                break;
            }
        }
        idx = nt.indexOf(token, idx + 1);
    }
    return { score: best, ranges: [[bestIdx, bestIdx + token.length]], start: bestIdx };
}

/** Match with typos, against whole words and against the start of longer words. */
function typoMatch(token: string, words: Word[], maxEdits: number): TokenMatch | null {
    if (maxEdits <= 0) {
        return null;
    }
    const len = token.length;
    let best: TokenMatch | null = null;
    for (const w of words) {
        const wl = w.end - w.start;
        if (Math.abs(wl - len) <= maxEdits) {
            const d = osaDistance(token, w.text, maxEdits);
            if (d <= maxEdits) {
                const score = 0.7 - 0.1 * d;
                if (!best || score > best.score) {
                    best = { score, ranges: [[w.start, w.end]], start: w.start };
                }
            }
        }
        if (wl > len) {
            const d = osaDistance(token, w.text.slice(0, len), maxEdits);
            if (d <= maxEdits) {
                const score = 0.65 - 0.1 * d;
                if (!best || score > best.score) {
                    best = { score, ranges: [[w.start, w.start + len]], start: w.start };
                }
            }
        }
    }
    return best;
}

/** Finds the letters in the right order with gaps between them, for example "wsz" in "Warszawa". */
function subsequenceVariant(
    token: string,
    nt: string,
    wordStart: boolean[],
    preferWordStart: boolean
): TokenMatch | null {
    const positions: number[] = [];
    let p = 0;
    for (let i = 0; i < token.length; i++) {
        const c = token.charAt(i);
        let found = -1;
        if (preferWordStart) {
            for (let k = p; k < nt.length; k++) {
                if (wordStart[k] && nt.charAt(k) === c) {
                    found = k;
                    break;
                }
            }
        }
        if (found < 0) {
            found = nt.indexOf(c, p);
        }
        if (found < 0) {
            return null;
        }
        positions.push(found);
        p = found + 1;
    }
    const first = positions[0];
    const span = positions[positions.length - 1] - first + 1;
    let score = 0.3 + 0.3 * (token.length / span);
    if (wordStart[first]) {
        score += 0.05;
    }
    return { score, ranges: mergeRanges(positions.map(i => [i, i + 1] as Range)), start: first };
}

/** Tries two ways to pick the letters and keeps the better score. */
function subsequenceMatch(token: string, nt: string, wordStart: boolean[]): TokenMatch | null {
    if (token.length < 2) {
        return null;
    }
    const a = subsequenceVariant(token, nt, wordStart, true);
    const b = subsequenceVariant(token, nt, wordStart, false);
    if (a && b) {
        return b.score > a.score ? b : a;
    }
    return a ?? b;
}

/** Matches one word of the query: exact first, then typos, then letters in order. */
function matchToken(
    token: string,
    nt: string,
    words: Word[],
    wordStart: boolean[],
    level: FuzzinessLevel
): TokenMatch | null {
    const sub = substringMatch(token, nt, wordStart);
    if (sub) {
        // 0.85 beats any typo/subsequence score, so nothing else can win.
        return sub;
    }
    const typo = typoMatch(token, words, allowedEdits(token.length, level));
    if (typo) {
        // A typo match is the more specific interpretation (and highlights a whole word), so it takes
        // precedence over a subsequence match even when the subsequence formula would score slightly higher.
        return typo;
    }
    return level === "strict" ? null : subsequenceMatch(token, nt, wordStart);
}

/**
 * Fuzzy-matches a query (whitespace separated tokens, all must match) against a text.
 * Returned ranges index into the original text.
 */
export function fuzzyMatch(query: string, text: string, level: FuzzinessLevel): FuzzyResult | null {
    const first = matchNormalized(normalize(query), text, level);
    // ß written as "ss" (or the other way round): try that spelling too and keep the better result.
    const spelling = sharpSSpelling(query, text);
    const second = spelling === undefined ? null : matchNormalized(spelling, text, level);
    return second && (!first || second.score > first.score) ? second : first;
}

function matchNormalized(normalizedQuery: string, text: string, level: FuzzinessLevel): FuzzyResult | null {
    const tokens = normalizedQuery
        .trim()
        .split(/\s+/)
        .filter(t => t.length > 0);
    if (tokens.length === 0) {
        return { score: 1, ranges: [] };
    }
    const nt = normalize(text);
    const words = findWords(nt);
    const wordStart: boolean[] = new Array<boolean>(nt.length);
    for (let i = 0; i < nt.length; i++) {
        wordStart[i] = isAlnum(nt.charAt(i)) && (i === 0 || !isAlnum(nt.charAt(i - 1)));
    }
    let total = 0;
    let inOrder = true;
    let lastStart = -1;
    const ranges: Range[] = [];
    for (const token of tokens) {
        const m = matchToken(token, nt, words, wordStart, level);
        if (!m) {
            return null;
        }
        total += m.score;
        if (m.start < lastStart) {
            inOrder = false;
        }
        lastStart = m.start;
        ranges.push(...m.ranges);
    }
    let score = total / tokens.length;
    // Small bonus when the words are in the same order as in the text.
    if (inOrder) {
        score += 0.05;
    }
    return { score: Math.round(score * 1e6) / 1e6, ranges: mergeRanges(ranges) };
}
