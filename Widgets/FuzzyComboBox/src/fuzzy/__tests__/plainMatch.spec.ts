import { plainMatch } from "../plainMatch";
import { rankPlain } from "../rank";

describe("plainMatch", () => {
    it("contains: finds the whole query anywhere, ignoring case and diacritics", () => {
        expect(plainMatch("LODZ", "Miasto Łódź", "contains")?.ranges).toEqual([[7, 11]]);
        expect(plainMatch("sto ł", "Miasto Łódź", "contains")?.ranges).toEqual([[3, 8]]);
    });

    it("contains: does not tolerate typos or gaps", () => {
        expect(plainMatch("wrszwa", "Warszawa", "contains")).toBeUndefined();
        expect(plainMatch("wa rs", "Warszawa", "contains")).toBeUndefined();
    });

    it("startsWith: the text itself must begin with the query", () => {
        expect(plainMatch("war", "Warszawa", "startsWith")?.ranges).toEqual([[0, 3]]);
        expect(plainMatch("szawa", "Warszawa", "startsWith")).toBeUndefined();
        // a word start in the middle does not count
        expect(plainMatch("pol", "New Poland", "startsWith")).toBeUndefined();
    });

    it("trims the query and treats runs of spaces as one", () => {
        expect(plainMatch("  new   po ", "New Poland", "startsWith")?.ranges).toEqual([[0, 6]]);
    });

    it("an empty query matches everything without a range", () => {
        expect(plainMatch("  ", "x", "contains")).toEqual({ score: 1, ranges: [] });
    });
});

describe("rankPlain", () => {
    const items = ["Poland", "Portugal", "New Poland", "Germany"];
    const text = (s: string): string => s;

    it("keeps the original order (no re-ranking)", () => {
        expect(rankPlain("pol", items, text, "contains", 10).map(r => r.item)).toEqual(["Poland", "New Poland"]);
        expect(rankPlain("po", items, text, "startsWith", 10).map(r => r.item)).toEqual(["Poland", "Portugal"]);
    });

    it("applies the limit and keeps everything for an empty query", () => {
        expect(rankPlain("", items, text, "contains", 2).map(r => r.item)).toEqual(["Poland", "Portugal"]);
    });
});

describe("plainMatch with German \u00df and Korean", () => {
    it("finds \u00df for a query written with ss, and ss for a query written with \u00df", () => {
        expect(plainMatch("strasse", "Hauptstra\u00dfe 5", "contains")).toEqual({ score: 1, ranges: [[5, 11]] });
        expect(plainMatch("stra\u00dfe", "Hauptstrasse 5", "contains")).toEqual({ score: 1, ranges: [[5, 12]] });
        expect(plainMatch("gross", "Gro\u00df", "startsWith")).toBeDefined();
    });
    it("does not treat ss as s in a text without \u00df", () => {
        expect(plainMatch("massa", "Masa", "contains")).toBeUndefined();
    });
    it("does not match Korean syllables that only share the first consonant", () => {
        expect(plainMatch("\ud55c", "\ud638\ub791\uc774", "contains")).toBeUndefined();
        expect(plainMatch("\ud55c\uad6d", "\ud55c\uad6d\uc5b4", "contains")).toBeDefined();
    });
});
