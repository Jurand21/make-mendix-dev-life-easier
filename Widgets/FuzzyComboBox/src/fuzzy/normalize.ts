const EXTRA: Record<string, string> = {
    ł: "l",
    đ: "d",
    ø: "o",
    ß: "s",
    æ: "a",
    œ: "o",
    ı: "i"
};

const COMBINING_MARKS = /[\u0300-\u036f]/g;

/**
 * Normalises a single UTF-16 code unit to exactly one character (lower case, no diacritics),
 * so that indices in the normalised string equal indices in the original string.
 */
export function normalizeChar(c: string): string {
    const lower = c.toLowerCase();
    const extra = EXTRA[lower];
    if (extra !== undefined) {
        return extra;
    }
    // Korean syllables stay whole. NFD cuts a syllable into its parts, and only the first consonant would be left.
    if (lower >= "\uac00" && lower <= "\ud7a3") {
        return lower;
    }
    const stripped = lower.normalize("NFD").replace(COMBINING_MARKS, "");
    if (stripped.length === 0) {
        return lower.charAt(0) || c;
    }
    const first = stripped.charAt(0);
    return EXTRA[first] ?? first;
}

/** Maps every UTF-16 code unit with normalizeChar, so normalize(s).length === s.length. */
export function normalize(s: string): string {
    let out = "";
    for (let i = 0; i < s.length; i++) {
        out += normalizeChar(s.charAt(i));
    }
    return out;
}

/**
 * German ß is also written "ss". One character has to stay one character in `normalize`, so ß becomes "s" there
 * and the query gets a second spelling here: "strasse" is also tried as "strase" for a text with ß, and "straße"
 * as "strasse". Returns the second normalised spelling of the query, or undefined when there is none.
 */
export function sharpSSpelling(query: string, text: string): string | undefined {
    const q = query.toLowerCase();
    if (q.includes("ss") && /[\u00df\u1e9e]/.test(text)) {
        return normalize(q.replace(/ss/g, "s"));
    }
    if (q.includes("\u00df")) {
        return normalize(q.replace(/\u00df/g, "ss"));
    }
    return undefined;
}
