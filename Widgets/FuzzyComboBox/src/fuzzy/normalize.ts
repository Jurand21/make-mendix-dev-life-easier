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
