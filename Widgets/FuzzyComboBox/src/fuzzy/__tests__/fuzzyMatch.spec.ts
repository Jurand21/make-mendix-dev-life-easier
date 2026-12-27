import { fuzzyMatch, osaDistance } from "../fuzzyMatch";

function highlighted(text: string, ranges: Array<[number, number]>): string[] {
    return ranges.map(([s, e]) => text.slice(s, e));
}

describe("osaDistance", () => {
    it("counts substitutions, insertions, deletions and adjacent transpositions", () => {
        expect(osaDistance("abc", "abc", 3)).toBe(0);
        expect(osaDistance("abc", "abd", 3)).toBe(1);
        expect(osaDistance("abc", "abcd", 3)).toBe(1);
        expect(osaDistance("abcd", "abc", 3)).toBe(1);
        expect(osaDistance("ab", "ba", 3)).toBe(1);
    });
});

describe("fuzzyMatch", () => {
    it("matches without diacritics: lodz -> Łódź", () => {
        const r = fuzzyMatch("lodz", "Łódź", "normal");
        expect(r).not.toBeNull();
        expect(r!.score).toBeGreaterThan(1);
        expect(highlighted("Łódź", r!.ranges)).toEqual(["Łódź"]);
    });

    it("tolerates a missing letter: warszwa -> Warszawa (normal yes, strict no)", () => {
        const normal = fuzzyMatch("warszwa", "Warszawa", "normal");
        expect(normal).not.toBeNull();
        expect(highlighted("Warszawa", normal!.ranges)).toEqual(["Warszawa"]);
        expect(fuzzyMatch("warszwa", "Warszawa", "strict")).toBeNull();
    });

    it("tolerates a transposition: gdasnk -> Gdańsk", () => {
        const r = fuzzyMatch("gdasnk", "Gdańsk", "normal");
        expect(r).not.toBeNull();
        expect(highlighted("Gdańsk", r!.ranges)).toEqual(["Gdańsk"]);
    });

    it("matches an abbreviation as subsequence: wrsw", () => {
        const r = fuzzyMatch("wrsw", "Warszawa", "normal");
        expect(r).not.toBeNull();
        expect(r!.ranges.length).toBeGreaterThan(1);
        expect(highlighted("Warszawa", r!.ranges).join("")).toBe("Wrsw");
        expect(fuzzyMatch("wrsw", "Warszawa", "strict")).toBeNull();
    });

    it("matches every token: kra sp -> Kraków Sp. z o.o. with two ranges", () => {
        const text = "Kraków Sp. z o.o.";
        const r = fuzzyMatch("kra sp", text, "normal");
        expect(r).not.toBeNull();
        expect(r!.ranges).toHaveLength(2);
        expect(highlighted(text, r!.ranges)).toEqual(["Kra", "Sp"]);
    });

    it("requires all tokens (AND)", () => {
        expect(fuzzyMatch("kra gdansk", "Kraków Sp. z o.o.", "normal")).toBeNull();
    });

    it("returns null for unrelated queries: xyz", () => {
        expect(fuzzyMatch("xyz", "Warszawa", "normal")).toBeNull();
        expect(fuzzyMatch("xyz", "Warszawa", "loose")).toBeNull();
    });

    it("empty query matches with score 1 and no ranges", () => {
        expect(fuzzyMatch("   ", "Anything", "normal")).toEqual({ score: 1, ranges: [] });
    });

    it("gives a word prefix typo match while typing: warsz", () => {
        const r = fuzzyMatch("warsa", "Warszawa", "normal");
        expect(r).not.toBeNull();
        expect(highlighted("Warszawa", r!.ranges)).toEqual(["Warsz"]);
    });

    it("scores start of text > word start > inside a word", () => {
        const start = fuzzyMatch("war", "Warszawa", "normal")!.score;
        const wordStart = fuzzyMatch("war", "Nowa Warka", "normal")!.score;
        const inside = fuzzyMatch("war", "Stwarzam", "normal")!.score;
        expect(start).toBeGreaterThan(wordStart);
        expect(wordStart).toBeGreaterThan(inside);
    });

    it("gives a small bonus when tokens match in query order", () => {
        const ordered = fuzzyMatch("kra sp", "Kraków Sp.", "normal")!.score;
        const reversed = fuzzyMatch("sp kra", "Kraków Sp.", "normal")!.score;
        expect(ordered).toBeGreaterThan(reversed);
    });

    it("ranges always point at the right original characters", () => {
        const cases: Array<[string, string]> = [
            ["lodz", "Łódź Centrum"],
            ["gdansk", "Nowy Gdańsk"],
            ["zolc", "Żółć"],
            ["muller", "Hans Müller GmbH"]
        ];
        for (const [q, text] of cases) {
            const r = fuzzyMatch(q, text, "normal");
            expect(r).not.toBeNull();
            for (const [s, e] of r!.ranges) {
                expect(s).toBeGreaterThanOrEqual(0);
                expect(e).toBeLessThanOrEqual(text.length);
                expect(e).toBeGreaterThan(s);
            }
        }
        const r = fuzzyMatch("gdansk", "Nowy Gdańsk", "normal")!;
        expect(highlighted("Nowy Gdańsk", r.ranges)).toEqual(["Gdańsk"]);
    });

    it("loose tolerates one more edit than normal", () => {
        expect(fuzzyMatch("warzsawa", "Warszawa", "strict")).toBeNull();
        // two substitutions in a 8-letter word: allowed in normal (2), a third needs loose
        expect(fuzzyMatch("warxxawa", "Warszawa", "normal")).not.toBeNull();
        expect(fuzzyMatch("warxxxwa", "Warszawa", "normal")).toBeNull();
        expect(fuzzyMatch("warxxxwa", "Warszawa", "loose")).not.toBeNull();
    });
});

describe("fuzzyMatch with German \u00df and Korean", () => {
    it("matches \u00df and ss as the same spelling, also in strict mode", () => {
        expect(fuzzyMatch("strasse", "Hauptstra\u00dfe 5", "normal")).not.toBeNull();
        expect(fuzzyMatch("strasse", "Stra\u00dfe", "strict")?.score).toBe(1.05);
        expect(fuzzyMatch("stra\u00dfe", "Strasse", "strict")?.score).toBe(1.05);
    });
    it("does not match Korean syllables that only share the first consonant", () => {
        expect(fuzzyMatch("\ud55c", "\ud638\ub791\uc774", "normal")).toBeNull();
        expect(fuzzyMatch("\ud55c\uad6d", "\ud55c\uad6d\uc5b4", "normal")).not.toBeNull();
    });
});
