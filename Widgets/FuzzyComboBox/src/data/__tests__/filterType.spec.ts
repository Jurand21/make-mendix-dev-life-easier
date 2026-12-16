import { buildSearchFilter } from "../buildFilter";
import { planLoad, useServerSearch } from "../useServerSearch";
import { act, renderHook } from "@testing-library/react";
import { attr, fakeBuilders, mockList } from "./helpers";

describe("buildSearchFilter with firstTokenStartsWith", () => {
    it("uses startsWith for the first word only", () => {
        expect(buildSearchFilter(fakeBuilders, "war bud", [attr("a")], 3, { firstTokenStartsWith: true })).toEqual({
            and: [{ startsWith: [{ attr: "a" }, { lit: "war" }] }, { contains: [{ attr: "a" }, { lit: "bud" }] }]
        });
    });

    it("ORs the attributes and the spelling variants of the first word", () => {
        const f = buildSearchFilter(fakeBuilders, "lo", [attr("a"), attr("b")], 3, {
            firstTokenStartsWith: true,
            diacriticVariants: true
        }) as { or: Array<{ startsWith: unknown }> };
        expect(f.or).toHaveLength(2 * 6);
        expect(f.or.every(c => "startsWith" in c)).toBe(true);
    });

    it("falls back to contains when the builders have no startsWith", () => {
        const without = { ...(fakeBuilders as unknown as Record<string, unknown>), startsWith: undefined };
        expect(buildSearchFilter(without as never, "war", [attr("a")], 3, { firstTokenStartsWith: true })).toEqual({
            contains: [{ attr: "a" }, { lit: "war" }]
        });
    });
});

describe("planLoad with filter types", () => {
    const base = {
        builders: fakeBuilders,
        kind: "association" as const,
        readOnly: false,
        mode: "server" as const,
        open: true,
        query: "warszwa",
        maxLoaded: 1000,
        pageSize: 100,
        pages: 0,
        tokenLength: 3,
        searchAttributes: [attr("name")]
    };
    it("starts with: server startsWith and a different key, so switching the type re-applies the filter", () => {
        const fuzzy = planLoad(base);
        const sw = planLoad({ ...base, filterType: "startsWith" });
        expect(sw.filter).toEqual({ startsWith: [{ attr: "name" }, { lit: "war" }] });
        expect(sw.key).not.toBe(fuzzy.key);
    });
    it("contains keeps the plain contains filter", () => {
        expect(planLoad({ ...base, filterType: "contains" }).filter).toEqual({
            contains: [{ attr: "name" }, { lit: "war" }]
        });
    });
    it("none never builds a filter, it only pages", () => {
        const plan = planLoad({ ...base, filterType: "none" });
        expect(plan.filter).toBeUndefined();
        expect(plan.limit).toBe(100);
    });
});

describe("useServerSearch with filter type none", () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it("pages in server mode without any search attribute (and without the console warning)", () => {
        const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
        const ds = mockList();
        const { result } = renderHook(() =>
            useServerSearch({
                builders: fakeBuilders,
                ds: ds as never,
                kind: "association",
                readOnly: false,
                loadingMode: "server",
                maxLoaded: 1000,
                pageSize: 100,
                debounceMs: 200,
                tokenLength: 3,
                searchAttributes: [],
                filterType: "none"
            })
        );
        act(() => result.current.onOpenChange(true));
        expect(result.current.mode).toBe("server");
        expect(result.current.paging).toBe(true);
        expect(ds.limit).toBe(100);
        expect(ds.setFilter).not.toHaveBeenCalled();
        expect(warn).not.toHaveBeenCalled();
        warn.mockRestore();
    });
});
