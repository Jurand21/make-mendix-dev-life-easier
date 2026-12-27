/**
 * Pure builders for the server-side filter trees. The Mendix filter builders are injected so this file
 * never imports "mendix" (unit tests and the standalone demo pass their own builders).
 */

/** Minimal shape of an attribute that can be searched (a `ListAttributeValue` fits). */
export interface SearchableAttribute {
    id: string;
    filterable: boolean;
}

/** The subset of `mendix/filters/builders` the widget uses. `C` is the condition type. */
export interface FilterBuilders<C = unknown> {
    attribute: (id: never) => unknown;
    literal: (value: never) => unknown;
    contains: (attribute: never, literal: never) => C;
    /** Optional: when missing, the "starts with" server filter falls back to `contains`. */
    startsWith?: (attribute: never, literal: never) => C;
    equals: (a: never, b: never) => C;
    and: (...args: never[]) => C;
    or: (...args: never[]) => C;
}

type AnyFn = (...args: unknown[]) => unknown;

function call<C>(fn: unknown, ...args: unknown[]): C {
    return (fn as AnyFn)(...args) as C;
}

/** Splits the query into lower-case words and cuts each one to `tokenLength` characters (0 = whole word). */
export function searchTokens(query: string, tokenLength: number): string[] {
    const result: string[] = [];
    for (const word of query.toLowerCase().split(/\s+/)) {
        if (word === "") {
            continue;
        }
        const cut = tokenLength > 0 ? Array.from(word).slice(0, tokenLength).join("") : word;
        if (!result.includes(cut)) {
            result.push(cut);
        }
    }
    return result;
}

/** Accented forms per ASCII letter (lower case): Polish first, then common Central-European letters. */
export const DIACRITIC_FORMS: Readonly<Record<string, string>> = {
    a: "ąáä",
    c: "ćč",
    d: "ď",
    e: "ęéě",
    i: "í",
    l: "ł",
    n: "ńň",
    o: "óö",
    r: "ř",
    s: "śš",
    t: "ť",
    u: "úůü",
    y: "ý",
    z: "źżž"
};

/** At most this many spelling variants are generated per token. */
export const MAX_VARIANTS = 32;

/** The letter itself plus its accented forms. A letter that is not in the map (or already accented) stays alone. */
function letterForms(letter: string): string[] {
    const forms = DIACRITIC_FORMS[letter];
    return forms === undefined ? [letter] : [letter, ...Array.from(forms)];
}

/**
 * Spelling variants of one (lower-case) token prefix: every ASCII letter is replaced by itself and its accented
 * forms, so "lod" gives "lod", "łod", "lód", "łód", ... Letters the user already typed with a diacritic are kept.
 * When the product would exceed `max`, the prefix is shortened (never below 2 characters); if it is still too many,
 * only the first letters are varied.
 */
export function tokenVariants(token: string, max: number = MAX_VARIANTS): string[] {
    const chars = Array.from(token);
    const count = (n: number): number => chars.slice(0, n).reduce((p, c) => p * letterForms(c).length, 1);
    let length = chars.length;
    while (length > 2 && count(length) > max) {
        length--;
    }
    let budget = 1;
    const lists = chars.slice(0, length).map(c => {
        const forms = letterForms(c);
        if (budget * forms.length <= max) {
            budget *= forms.length;
            return forms;
        }
        return [c];
    });
    return lists.reduce<string[]>((acc, forms) => acc.flatMap(prefix => forms.map(f => prefix + f)), [""]);
}

/** Attributes that the server can filter on. */
export function filterableAttributes<T extends SearchableAttribute>(attributes: readonly T[]): T[] {
    return attributes.filter(a => a.filterable);
}

/** `and`/`or` need at least two arguments, so a single condition is returned as is. */
function join<C>(fn: unknown, conditions: C[]): C | undefined {
    if (conditions.length === 0) {
        return undefined;
    }
    return conditions.length === 1 ? conditions[0] : call<C>(fn, ...conditions);
}

export interface SearchFilterOptions {
    /** OR over diacritic spelling variants of every token (see `tokenVariants`). Default false. */
    diacriticVariants?: boolean;
    /**
     * Filter type "starts with": the first word of the query uses the server `startsWith` builder (a strict prefix of
     * the attribute value), the other words still use `contains`. Needs `builders.startsWith`, otherwise it is ignored.
     */
    firstTokenStartsWith?: boolean;
}

/**
 * Builds `and(or(contains(a1, t1), ..., contains(am, t1)), ...)` for the tokens of the query.
 * AND across words, OR across attributes (and across spelling variants when `diacriticVariants` is on).
 * Returns undefined when there is nothing to search for.
 */
export function buildSearchFilter<C>(
    builders: FilterBuilders<C>,
    query: string,
    attributes: readonly SearchableAttribute[],
    tokenLength: number,
    options: SearchFilterOptions = {}
): C | undefined {
    const usable = filterableAttributes(attributes);
    const tokens = searchTokens(query, tokenLength);
    if (usable.length === 0 || tokens.length === 0) {
        return undefined;
    }
    const perToken = tokens.map((token, index) => {
        const literals = options.diacriticVariants ? tokenVariants(token) : [token];
        const fn =
            index === 0 && options.firstTokenStartsWith && builders.startsWith
                ? builders.startsWith
                : builders.contains;
        const conditions = literals.flatMap(literal =>
            usable.map(a => call<C>(fn, call(builders.attribute, a.id), call(builders.literal, literal)))
        );
        return join<C>(builders.or, conditions) as C;
    });
    return join<C>(builders.and, perToken);
}

/**
 * Cuts a word into pieces that each stay within the variant budget. A long word can then be searched whole:
 * every piece gets its own spelling variants, and the row must contain all pieces.
 */
export function wordPieces(token: string, max: number = MAX_VARIANTS): string[] {
    const pieces: string[] = [];
    let piece = "";
    let count = 1;
    for (const c of Array.from(token)) {
        const forms = letterForms(c).length;
        if (piece !== "" && count * forms > max) {
            pieces.push(piece);
            piece = "";
            count = 1;
        }
        piece += c;
        count *= forms;
    }
    if (piece !== "") {
        pieces.push(piece);
    }
    return pieces;
}

/**
 * The narrow filter for whole words. It is used when the short prefix filter finds more rows than can be loaded.
 * Per word: OR across attributes of `contains(attribute, word)`. With `diacriticVariants` the word is cut into
 * pieces (see `wordPieces`) and the attribute must contain a spelling variant of every piece. Every row that
 * contains the whole word (in any accented spelling) passes, so no exact match is lost.
 */
export function buildWholeWordFilter<C>(
    builders: FilterBuilders<C>,
    query: string,
    attributes: readonly SearchableAttribute[],
    options: SearchFilterOptions = {}
): C | undefined {
    const usable = filterableAttributes(attributes);
    const tokens = searchTokens(query, 0);
    if (usable.length === 0 || tokens.length === 0) {
        return undefined;
    }
    const perToken = tokens.map((token, tokenIndex) => {
        const pieces = options.diacriticVariants ? wordPieces(token) : [token];
        const perAttribute = usable.map(a => {
            const perPiece = pieces.map((piece, pieceIndex) => {
                const literals = options.diacriticVariants ? tokenVariants(piece) : [piece];
                const fn =
                    tokenIndex === 0 && pieceIndex === 0 && options.firstTokenStartsWith && builders.startsWith
                        ? builders.startsWith
                        : builders.contains;
                const conditions = literals.map(literal =>
                    call<C>(fn, call(builders.attribute, a.id), call(builders.literal, literal))
                );
                return join<C>(builders.or, conditions) as C;
            });
            return join<C>(builders.and, perPiece) as C;
        });
        return join<C>(builders.or, perAttribute) as C;
    });
    return join<C>(builders.and, perToken);
}

/** `equals(attribute(id), literal(value))`, used to find the current value of a database source. */
export function buildLookupFilter<C>(
    builders: FilterBuilders<C>,
    attributeId: string,
    value: string | { toString(): string }
): C {
    return call<C>(builders.equals, call(builders.attribute, attributeId), call(builders.literal, value));
}

/** A string that is equal for equal filters; used to avoid calling `setFilter` again with the same filter. */
export function filterKey(filter: unknown): string {
    if (filter === undefined || filter === null) {
        return "";
    }
    try {
        return JSON.stringify(filter);
    } catch {
        return String(filter);
    }
}
