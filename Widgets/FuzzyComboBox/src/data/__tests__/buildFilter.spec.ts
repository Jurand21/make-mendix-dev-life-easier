import {
    buildLookupFilter,
    buildSearchFilter,
    buildWholeWordFilter,
    filterableAttributes,
    filterKey,
    searchTokens,
    tokenVariants,
    wordPieces
} from "../buildFilter";
import { attr, fakeBuilders } from "./helpers";

describe("searchTokens", () => {
    it("lower-cases, splits on whitespace and cuts words", () => {
        expect(searchTokens("  Warszwa  Bud ", 3)).toEqual(["war", "bud"]);
    });
    it("uses the whole word when the length is 0", () => {
        expect(searchTokens("Warszwa", 0)).toEqual(["warszwa"]);
    });
    it("drops duplicates after cutting", () => {
        expect(searchTokens("warszawa warsaw", 3)).toEqual(["war"]);
    });
    it("returns nothing for an empty query", () => {
        expect(searchTokens("   ", 3)).toEqual([]);
    });
});

describe("buildSearchFilter", () => {
    it("passes a single condition directly (one token, one attribute)", () => {
        expect(buildSearchFilter(fakeBuilders, "war", [attr("a")], 3)).toEqual({
            contains: [{ attr: "a" }, { lit: "war" }]
        });
    });

    it("uses or across attributes for one token", () => {
        expect(buildSearchFilter(fakeBuilders, "war", [attr("a"), attr("b")], 3)).toEqual({
            or: [{ contains: [{ attr: "a" }, { lit: "war" }] }, { contains: [{ attr: "b" }, { lit: "war" }] }]
        });
    });

    it("uses and across tokens for one attribute", () => {
        expect(buildSearchFilter(fakeBuilders, "war bud", [attr("a")], 3)).toEqual({
            and: [{ contains: [{ attr: "a" }, { lit: "war" }] }, { contains: [{ attr: "a" }, { lit: "bud" }] }]
        });
    });

    it("builds and(or(...), or(...)) for many tokens and attributes", () => {
        const f = buildSearchFilter(fakeBuilders, "War Bud", [attr("a"), attr("b")], 3) as { and: unknown[] };
        expect(f.and).toHaveLength(2);
        expect(f.and[1]).toEqual({
            or: [{ contains: [{ attr: "a" }, { lit: "bud" }] }, { contains: [{ attr: "b" }, { lit: "bud" }] }]
        });
    });

    it("skips attributes that are not filterable", () => {
        expect(filterableAttributes([attr("a"), attr("b", false)])).toEqual([attr("a")]);
        expect(buildSearchFilter(fakeBuilders, "war", [attr("a"), attr("b", false)], 3)).toEqual({
            contains: [{ attr: "a" }, { lit: "war" }]
        });
    });

    it("returns undefined without usable attributes or tokens", () => {
        expect(buildSearchFilter(fakeBuilders, "war", [attr("b", false)], 3)).toBeUndefined();
        expect(buildSearchFilter(fakeBuilders, " ", [attr("a")], 3)).toBeUndefined();
    });
});

describe("buildLookupFilter", () => {
    it("builds equals(attribute, literal)", () => {
        expect(buildLookupFilter(fakeBuilders, "v", "PL")).toEqual({ equals: [{ attr: "v" }, { lit: "PL" }] });
    });
});

describe("filterKey", () => {
    it("is empty for no filter and equal for equal filters", () => {
        expect(filterKey(undefined)).toBe("");
        expect(filterKey({ a: 1 })).toBe(filterKey({ a: 1 }));
        expect(filterKey({ a: 1 })).not.toBe(filterKey({ a: 2 }));
    });
});

describe("tokenVariants", () => {
    it("expands every letter with its accented forms, plain spelling first", () => {
        const v = tokenVariants("lod");
        expect(v[0]).toBe("lod");
        expect(v).toEqual(expect.arrayContaining(["lod", "łod", "lód", "łód"]));
        expect(v).toHaveLength(2 * 3 * 2);
        expect(new Set(v).size).toBe(v.length);
    });
    it("covers Polish letters for 'sla'", () => {
        expect(tokenVariants("sla")).toEqual(expect.arrayContaining(["sla", "śla", "słą", "śłą", "šlá"]));
    });
    it("does not expand a letter that was typed with a diacritic", () => {
        expect(tokenVariants("łód")).toEqual(["łód", "łóď"]);
    });
    it("keeps unknown characters and digits as they are", () => {
        expect(tokenVariants("b1")).toEqual(["b1"]);
    });
    it("never returns more than 32 variants and shortens the prefix to fit", () => {
        const v = tokenVariants("azazaza");
        expect(v.length).toBeLessThanOrEqual(32);
        expect(v.length).toBeGreaterThan(1);
        expect(v.every(x => Array.from(x).length >= 2)).toBe(true);
        expect(Array.from(v[0]).length).toBeLessThan(7);
        expect(tokenVariants("zzzz", 8).length).toBeLessThanOrEqual(8);
    });
    it("only varies the first letters when even 2 characters are too many", () => {
        const v = tokenVariants("zu", 8);
        expect(v.length).toBeLessThanOrEqual(8);
        expect(v.every(x => x.endsWith("u"))).toBe(true);
    });
});

describe("buildSearchFilter with diacritic variants", () => {
    const lits = (f: unknown): string[] =>
        (f as { or: Array<{ contains: [unknown, { lit: string }] }> }).or.map(c => c.contains[1].lit);

    it("is the old filter when variants are off or not given", () => {
        const old = buildSearchFilter(fakeBuilders, "lodz", [attr("a")], 3);
        expect(old).toEqual({ contains: [{ attr: "a" }, { lit: "lod" }] });
        expect(buildSearchFilter(fakeBuilders, "lodz", [attr("a")], 3, { diacriticVariants: false })).toEqual(old);
    });
    it("ORs the variants of one token on one attribute", () => {
        const f = buildSearchFilter(fakeBuilders, "lodz", [attr("a")], 3, { diacriticVariants: true });
        expect(lits(f)).toEqual(expect.arrayContaining(["lod", "łod", "lód", "łód"]));
    });
    it("ORs variants x attributes and ANDs the tokens, never with a single argument", () => {
        const f = buildSearchFilter(fakeBuilders, "slaskie wr", [attr("a"), attr("b")], 3, {
            diacriticVariants: true
        }) as { and: Array<{ or: unknown[] }> };
        expect(f.and).toHaveLength(2);
        expect(f.and[0].or).toHaveLength(tokenVariants("sla").length * 2);
        expect(f.and[1].or).toHaveLength(tokenVariants("wr").length * 2);
    });
    it("passes a single condition directly when a token has no variants and one attribute", () => {
        expect(buildSearchFilter(fakeBuilders, "1", [attr("a")], 3, { diacriticVariants: true })).toEqual({
            contains: [{ attr: "a" }, { lit: "1" }]
        });
    });
    it("keeps a typed diacritic", () => {
        const f = buildSearchFilter(fakeBuilders, "łod", [attr("a")], 3, { diacriticVariants: true });
        expect(lits(f).every(l => l.startsWith("ł"))).toBe(true);
    });
});

describe("buildWholeWordFilter", () => {
    it("searches the whole words when variants are off", () => {
        expect(buildWholeWordFilter(fakeBuilders, "Warszawa", [attr("a")])).toEqual({
            contains: [{ attr: "a" }, { lit: "warszawa" }]
        });
        expect(buildWholeWordFilter(fakeBuilders, "nowy targ", [attr("a"), attr("b")])).toEqual({
            and: [
                {
                    or: [{ contains: [{ attr: "a" }, { lit: "nowy" }] }, { contains: [{ attr: "b" }, { lit: "nowy" }] }]
                },
                { or: [{ contains: [{ attr: "a" }, { lit: "targ" }] }, { contains: [{ attr: "b" }, { lit: "targ" }] }] }
            ]
        });
    });
    it("returns undefined when there is nothing to search", () => {
        expect(buildWholeWordFilter(fakeBuilders, "  ", [attr("a")])).toBeUndefined();
        expect(buildWholeWordFilter(fakeBuilders, "abc", [attr("a", false)])).toBeUndefined();
    });
    it("cuts a word into pieces that stay within the variant budget and keeps every letter", () => {
        for (const word of ["warszawa", "lodzkie", "zzzzzz", "x", "konstantynopolitanczykowianeczka"]) {
            const pieces = wordPieces(word);
            expect(pieces.join("")).toBe(word);
            for (const piece of pieces) {
                expect(tokenVariants(piece).length).toBeLessThanOrEqual(32);
                // No letter is dropped from a piece.
                expect(tokenVariants(piece).every(v => Array.from(v).length === Array.from(piece).length)).toBe(true);
            }
        }
    });
    it("with variants: the attribute must contain a spelling of every piece of the word", () => {
        const f = buildWholeWordFilter(fakeBuilders, "lodzkie", [attr("a")], { diacriticVariants: true }) as {
            and: Array<{ or?: Array<{ contains: [unknown, { lit: string }] }> }>;
        };
        const pieces = wordPieces("lodzkie");
        expect(pieces.length).toBeGreaterThan(1);
        expect(f.and).toHaveLength(pieces.length);
        const first = (f.and[0].or ?? []).map(c => c.contains[1].lit);
        expect(first).toEqual(expect.arrayContaining(["lod", "\u0142\u00f3d"]));
    });
    it("starts with: only the first piece of the first word uses startsWith", () => {
        const f = buildWholeWordFilter(fakeBuilders, "nowy targ", [attr("a")], { firstTokenStartsWith: true });
        expect(f).toEqual({
            and: [{ startsWith: [{ attr: "a" }, { lit: "nowy" }] }, { contains: [{ attr: "a" }, { lit: "targ" }] }]
        });
    });
});
