import { rank } from "../rank";

const id = (s: string): string => s;

describe("rank", () => {
    it("orders exact > word start > inside word > typo > subsequence", () => {
        const items = ["Lobdaz", "Lodx", "Zalodzenie", "Nowa Łódź", "Łódź Centrum"];
        const result = rank("lodz", items, id, "normal", 10).map(r => r.item);
        expect(result).toEqual(["Łódź Centrum", "Nowa Łódź", "Zalodzenie", "Lodx", "Lobdaz"]);
    });

    it("breaks ties by shorter text, then original order (stable)", () => {
        const items = ["Warszawa Centralna", "Warszawa", "Warszawa Wschodnia", "Warszawa"];
        const result = rank("warszawa", items, id, "normal", 10);
        expect(result.map(r => r.item)).toEqual(["Warszawa", "Warszawa", "Warszawa Centralna", "Warszawa Wschodnia"]);
        const idx = rank("war", ["war b", "war a", "war c"], id, "normal", 10).map(r => r.item);
        expect(idx).toEqual(["war b", "war a", "war c"]);
    });

    it("keeps the original order for an empty query and honours the limit", () => {
        const items = ["c", "a", "b", "d"];
        expect(rank("", items, id, "normal", 10).map(r => r.item)).toEqual(items);
        expect(rank("  ", items, id, "normal", 2).map(r => r.item)).toEqual(["c", "a"]);
        expect(rank("", items, id, "normal", 2).every(r => r.ranges.length === 0)).toBe(true);
    });

    it("honours the limit for non-empty queries", () => {
        const items = Array.from({ length: 20 }, (_, i) => `item ${i}`);
        expect(rank("item", items, id, "normal", 5)).toHaveLength(5);
    });

    it("drops items that do not match", () => {
        expect(rank("xyz", ["Warszawa", "Łódź"], id, "normal", 10)).toEqual([]);
    });

    it("uses getText for searching", () => {
        const items = [
            { code: "PL-WAW", name: "Warszawa" },
            { code: "PL-LDZ", name: "Łódź" }
        ];
        const result = rank("ldz", items, i => `${i.code} ${i.name}`, "normal", 10);
        expect(result[0].item.name).toBe("Łódź");
    });

    it("ranks 5,000 options quickly", () => {
        const words = ["Warszawa", "Kraków", "Łódź", "Gdańsk", "Poznań", "Wrocław", "Szczecin", "Lublin"];
        const items = Array.from(
            { length: 5000 },
            (_, i) => `${words[i % words.length]} ${words[(i * 3 + 1) % words.length]} ${i}`
        );
        rank("warszwa kra", items, id, "normal", 50); // warm up
        const t0 = performance.now();
        const result = rank("warszwa kra", items, id, "normal", 50);
        const ms = performance.now() - t0;
        expect(result.length).toBeGreaterThan(0);
        expect(ms).toBeLessThan(200);
    });
});
