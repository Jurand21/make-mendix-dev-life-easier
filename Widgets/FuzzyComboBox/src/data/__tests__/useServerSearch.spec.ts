import { act, renderHook } from "@testing-library/react";
import { planLoad, resetServerSearchWarning, ServerSearchParams, useServerSearch } from "../useServerSearch";
import { attr, fakeBuilders, finishLoad, mockList, MockList } from "./helpers";

function params(ds: MockList, over: Partial<ServerSearchParams> = {}): ServerSearchParams {
    return {
        builders: fakeBuilders,
        ds: ds as never,
        kind: "association",
        readOnly: false,
        loadingMode: "auto",
        maxLoaded: 1000,
        pageSize: 100,
        debounceMs: 200,
        tokenLength: 3,
        searchAttributes: [attr("name")],
        ...over
    };
}

function setup(ds: MockList, over: Partial<ServerSearchParams> = {}): SetupResult {
    const initial = params(ds, over);
    const hook = renderHook((p: ServerSearchParams) => useServerSearch(p), { initialProps: initial });
    return { result: hook.result, again: (o: Partial<ServerSearchParams> = {}) => hook.rerender({ ...initial, ...o }) };
}

interface SetupResult {
    result: { current: ReturnType<typeof useServerSearch> };
    again: (o?: Partial<ServerSearchParams>) => void;
}

beforeEach(() => {
    jest.useFakeTimers();
    resetServerSearchWarning();
});
afterEach(() => {
    jest.useRealTimers();
});

describe("planLoad", () => {
    const base = {
        builders: fakeBuilders,
        kind: "association" as const,
        readOnly: false,
        mode: "server" as const,
        open: true,
        query: "",
        maxLoaded: 1000,
        pageSize: 100,
        pages: 0,
        tokenLength: 3,
        searchAttributes: [attr("name")]
    };
    it("loads a page when browsing and maxLoaded candidates when searching", () => {
        expect(planLoad(base)).toMatchObject({ limit: 100, key: "" });
        expect(planLoad({ ...base, pages: 2 }).limit).toBe(300);
        const searching = planLoad({ ...base, query: "warszwa" });
        expect(searching.limit).toBe(1000);
        expect(searching.filter).toEqual({ contains: [{ attr: "name" }, { lit: "war" }] });
    });
    it("loads nothing when read-only", () => {
        expect(planLoad({ ...base, readOnly: true }).limit).toBe(0);
    });
    it("a lookup uses equals with limit 1 while a database list is closed", () => {
        const plan = planLoad({
            ...base,
            kind: "database",
            open: false,
            lookup: { attributeId: "code", value: "PL" }
        });
        expect(plan.limit).toBe(1);
        expect(plan.filter).toEqual({ equals: [{ attr: "code" }, { lit: "PL" }] });
    });
});

describe("planLoad with variants and fallback", () => {
    const base = {
        builders: fakeBuilders,
        kind: "association" as const,
        readOnly: false,
        mode: "server" as const,
        open: true,
        query: "wrclw",
        maxLoaded: 1000,
        pageSize: 100,
        pages: 0,
        tokenLength: 3,
        searchAttributes: [attr("name")]
    };
    const lits = (f: unknown): string[] =>
        (f as { or: Array<{ contains: [unknown, { lit: string }] }> }).or.map(c => c.contains[1].lit);
    it("adds variants and marks the key", () => {
        const plain = planLoad(base);
        const v = planLoad({ ...base, diacriticVariants: true });
        expect(plain.filter).toEqual({ contains: [{ attr: "name" }, { lit: "wrc" }] });
        expect(lits(v.filter)).toContain("wrc");
        expect(v.key).not.toBe(plain.key);
    });
    it("fallback uses 2 characters per word, still with variants", () => {
        const fb = planLoad({ ...base, diacriticVariants: true, fallback: true });
        expect(lits(fb.filter).every(l => Array.from(l).length === 2)).toBe(true);
        expect(lits(fb.filter)).toContain("wr");
        expect(lits(fb.filter)).toContain("wř");
        expect(fb.key).not.toBe(planLoad({ ...base, diacriticVariants: true }).key);
    });
});

describe("useServerSearch diacritic variants and fallback", () => {
    const typeQuery = (result: SetupResult["result"], q: string): void => {
        act(() => result.current.onQueryChange(q));
        act(() => {
            jest.advanceTimersByTime(300);
        });
    };
    const lits = (f: unknown): string[] =>
        (f as { or: Array<{ contains: [unknown, { lit: string }] }> }).or.map(c => c.contains[1].lit);

    it("sets a variant filter, then retries once with 2 characters on zero results", () => {
        const ds = mockList();
        const { result, again } = setup(ds, { loadingMode: "server", diacriticVariants: true });
        act(() => result.current.onOpenChange(true));
        typeQuery(result, "wrclw");
        expect(ds.setFilter).toHaveBeenCalledTimes(1);
        expect(lits(ds.filter)).toContain("wrc");
        // the server answers with nothing: one retry with the 2-character prefix
        finishLoad(ds, false);
        again();
        expect(ds.setFilter).toHaveBeenCalledTimes(2);
        expect(lits(ds.filter).every(l => Array.from(l).length === 2)).toBe(true);
        expect(lits(ds.filter)).toContain("wr");
        // still nothing: no loop
        finishLoad(ds, false);
        again();
        again();
        expect(ds.setFilter).toHaveBeenCalledTimes(2);
    });

    it("does not retry when the server found items", () => {
        const ds = mockList();
        const { result, again } = setup(ds, { loadingMode: "server", diacriticVariants: true });
        act(() => result.current.onOpenChange(true));
        typeQuery(result, "wrclw");
        ds.items = [{ id: "1" }];
        finishLoad(ds, false);
        again();
        expect(ds.setFilter).toHaveBeenCalledTimes(1);
    });

    it("resets the fallback when the query changes", () => {
        const ds = mockList();
        const { result, again } = setup(ds, { loadingMode: "server", diacriticVariants: true });
        act(() => result.current.onOpenChange(true));
        typeQuery(result, "wrclw");
        finishLoad(ds, false);
        again();
        expect(ds.setFilter).toHaveBeenCalledTimes(2);
        typeQuery(result, "krakw");
        expect(ds.setFilter).toHaveBeenCalledTimes(3);
        expect(lits(ds.filter)).toContain("kra");
        finishLoad(ds, false);
        again();
        expect(ds.setFilter).toHaveBeenCalledTimes(4);
        expect(lits(ds.filter).every(l => Array.from(l).length === 2)).toBe(true);
    });

    it("does nothing extra when the property is off", () => {
        const ds = mockList();
        const { result, again } = setup(ds, { loadingMode: "server", diacriticVariants: false });
        act(() => result.current.onOpenChange(true));
        typeQuery(result, "wrclw");
        expect(ds.filter).toEqual({ contains: [{ attr: "name" }, { lit: "wrc" }] });
        finishLoad(ds, false);
        again();
        expect(ds.setFilter).toHaveBeenCalledTimes(1);
    });

    it("does not retry when the prefix is already 2 characters", () => {
        const ds = mockList();
        const { result, again } = setup(ds, { loadingMode: "server", diacriticVariants: true, tokenLength: 2 });
        act(() => result.current.onOpenChange(true));
        typeQuery(result, "wrclw");
        finishLoad(ds, false);
        again();
        expect(ds.setFilter).toHaveBeenCalledTimes(1);
    });
});

describe("useServerSearch", () => {
    it("client mode loads maxLoaded at once and never filters", () => {
        const ds = mockList();
        const { result } = setup(ds, { loadingMode: "client" });
        expect(ds.setLimit).toHaveBeenCalledWith(1000);
        act(() => result.current.onOpenChange(true));
        act(() => result.current.onQueryChange("war"));
        act(() => {
            jest.advanceTimersByTime(500);
        });
        expect(ds.setFilter).not.toHaveBeenCalled();
        expect(result.current.serverMode).toBe(false);
    });

    it("loads nothing while closed in auto mode, and maxLoaded when opened", () => {
        const ds = mockList();
        const { result } = setup(ds);
        expect(ds.limit).toBe(0);
        act(() => result.current.onOpenChange(true));
        expect(ds.limit).toBe(1000);
        expect(result.current.mode).toBe("pending");
    });

    it("auto mode stays in client mode when nothing is left to load", () => {
        const ds = mockList();
        const { result, again } = setup(ds);
        act(() => result.current.onOpenChange(true));
        finishLoad(ds, false);
        again();
        expect(result.current.mode).toBe("client");
        act(() => result.current.onQueryChange("war"));
        act(() => {
            jest.advanceTimersByTime(500);
        });
        expect(ds.setFilter).not.toHaveBeenCalled();
        expect(ds.limit).toBe(1000);
    });

    it("auto mode switches to server mode when the server has more items, and decides only once", () => {
        const ds = mockList();
        const { result, again } = setup(ds);
        act(() => result.current.onOpenChange(true));
        finishLoad(ds, true);
        again();
        expect(result.current.mode).toBe("server");
        expect(ds.limit).toBe(100);
        // a later load that says "nothing more" cannot flip the decision back
        ds.limit = 1000;
        finishLoad(ds, false);
        again();
        expect(result.current.mode).toBe("server");
    });

    it("debounces the server filter and resets the limit when the filter changes", () => {
        const ds = mockList();
        const { result, again } = setup(ds, { loadingMode: "server" });
        act(() => result.current.onOpenChange(true));
        expect(ds.limit).toBe(100);
        act(() => result.current.onQueryChange("w"));
        act(() => result.current.onQueryChange("wa"));
        act(() => result.current.onQueryChange("warszwa"));
        act(() => {
            jest.advanceTimersByTime(199);
        });
        expect(ds.setFilter).not.toHaveBeenCalled();
        act(() => {
            jest.advanceTimersByTime(2);
        });
        expect(ds.setFilter).toHaveBeenCalledTimes(1);
        expect(ds.filter).toEqual({ contains: [{ attr: "name" }, { lit: "war" }] });
        expect(ds.limit).toBe(1000);
        again();
        expect(ds.setFilter).toHaveBeenCalledTimes(1);
        // clearing the query removes the filter at once and goes back to one page
        act(() => result.current.onQueryChange(""));
        expect(ds.filter).toBeUndefined();
        expect(ds.limit).toBe(100);
    });

    it("pages by scrolling and resets the pages for a new filter", () => {
        const ds = mockList({ hasMoreItems: true });
        const { result, again } = setup(ds, { loadingMode: "server" });
        act(() => result.current.onOpenChange(true));
        expect(result.current.paging).toBe(true);
        // while the page is still loading, scrolling does not ask for another one
        act(() => result.current.loadMore());
        expect(ds.limit).toBe(100);
        finishLoad(ds, true);
        again();
        act(() => result.current.loadMore());
        expect(ds.limit).toBe(200);
        finishLoad(ds, true);
        again();
        act(() => result.current.loadMore());
        expect(ds.limit).toBe(300);
        act(() => result.current.onQueryChange("war"));
        act(() => {
            jest.advanceTimersByTime(300);
        });
        expect(ds.limit).toBe(1000);
        finishLoad(ds, true);
        again();
        expect(result.current.moreResults).toBe(true);
        act(() => result.current.onQueryChange(""));
        expect(ds.limit).toBe(100);
    });

    it("does not page while loading or when nothing more is available", () => {
        const ds = mockList({ hasMoreItems: false });
        const { result } = setup(ds, { loadingMode: "server" });
        act(() => result.current.onOpenChange(true));
        act(() => result.current.loadMore());
        expect(ds.limit).toBe(100);
    });

    it("skips non-filterable attributes and falls back to client mode with one warning", () => {
        const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
        const ds = mockList();
        const { result } = setup(ds, { loadingMode: "server", searchAttributes: [attr("calc", false)] });
        expect(result.current.mode).toBe("client");
        setup(mockList(), { loadingMode: "server", searchAttributes: [] });
        expect(warn).toHaveBeenCalledTimes(1);
        warn.mockRestore();
    });

    it("loads nothing when read-only", () => {
        const ds = mockList();
        const { result } = setup(ds, { readOnly: true, loadingMode: "client" });
        act(() => result.current.onOpenChange(true));
        expect(ds.limit).toBe(0);
    });

    it("looks up the current value of a database source while closed, then clears the lookup on open", () => {
        const ds = mockList();
        const lookup = { attributeId: "code", value: "PL" };
        const { result, again } = setup(ds, { kind: "database", loadingMode: "server", lookup });
        expect(ds.filter).toEqual({ equals: [{ attr: "code" }, { lit: "PL" }] });
        expect(ds.limit).toBe(1);
        finishLoad(ds, true);
        again();
        expect(result.current.mode).toBe("server");
        act(() => result.current.onOpenChange(true));
        expect(ds.filter).toBeUndefined();
        expect(ds.limit).toBe(100);
    });

    it("auto mode ignores a lookup load (limit 1) when deciding", () => {
        const ds = mockList({ hasMoreItems: true });
        const lookup = { attributeId: "code", value: "PL" };
        const { result, again } = setup(ds, { kind: "database", lookup });
        expect(ds.limit).toBe(1);
        finishLoad(ds, true);
        again();
        expect(result.current.mode).toBe("pending");
        act(() => result.current.onOpenChange(true));
        // the list now loads maxLoaded without filter and only then is the decision made
        expect(ds.limit).toBe(1000);
        expect(ds.filter).toBeUndefined();
        expect(result.current.mode).toBe("pending");
        finishLoad(ds, false);
        again();
        expect(result.current.mode).toBe("client");
    });

    it("database without a value loads nothing while closed", () => {
        const ds = mockList();
        setup(ds, { kind: "database" });
        expect(ds.limit).toBe(0);
        expect(ds.setFilter).not.toHaveBeenCalled();
    });

    it("never touches the datasource for the enumeration source", () => {
        const ds = mockList();
        setup(ds, { kind: "none" });
        expect(ds.setLimit).not.toHaveBeenCalled();
        expect(ds.setFilter).not.toHaveBeenCalled();
    });
});
