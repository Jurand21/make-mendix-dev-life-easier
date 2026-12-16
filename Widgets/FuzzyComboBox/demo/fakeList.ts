import { useCallback, useMemo, useRef, useState } from "react";

/** A fake product table and a fake `ListValue` that filters in JS with an artificial delay. */

export interface Product {
    id: string;
    name: string;
    code: string;
}

const KINDS = [
    "Żarówka LED",
    "Młotek",
    "Wiertarka",
    "Śrubokręt",
    "Kabel HDMI",
    "Łącznik",
    "Zasilacz",
    "Szlifierka",
    "Pilarka",
    "Klucz nastawny",
    "Taśma miernicza",
    "Rękawice robocze",
    "Przedłużacz",
    "Lampa warsztatowa",
    "Wkrętarka",
    "Odkurzacz",
    "Czajnik",
    "Żelazko",
    "Głośnik",
    "Słuchawki"
];
const SPECS = [
    "2 m",
    "5 m",
    "12 V",
    "230 V",
    "mini",
    "maxi",
    "pro",
    "basic",
    "zestaw 6 szt.",
    "10 W",
    "stal nierdzewna"
];
const BRANDS = ["Bosch", "Makita", "Wałbrzych", "Łódź Tools", "Kraków Trade", "Gdańsk Elektro", "Poznań Pro", "Hilti"];

export function makeProducts(count: number): Product[] {
    const out: Product[] = [];
    for (let i = 0; i < count; i++) {
        const kind = KINDS[i % KINDS.length];
        const spec = SPECS[Math.floor(i / KINDS.length) % SPECS.length];
        const brand = BRANDS[Math.floor(i / (KINDS.length * SPECS.length)) % BRANDS.length];
        out.push({ id: `p${i}`, name: `${kind} ${spec} ${brand}`, code: `P-${String(i + 1).padStart(5, "0")}` });
    }
    return out;
}

/** Fake filter builders: they produce a small tree that `matches` can evaluate. */
export interface FakeNode {
    op: "contains" | "equals" | "and" | "or" | "attr" | "lit";
    args?: FakeNode[];
    attr?: string;
    value?: unknown;
}
export const fakeBuilders = {
    attribute: (id: string): FakeNode => ({ op: "attr", attr: id }),
    literal: (value: unknown): FakeNode => ({ op: "lit", value }),
    contains: (a: FakeNode, l: FakeNode): FakeNode => ({ op: "contains", args: [a, l] }),
    equals: (a: FakeNode, l: FakeNode): FakeNode => ({ op: "equals", args: [a, l] }),
    and: (...args: FakeNode[]): FakeNode => ({ op: "and", args }),
    or: (...args: FakeNode[]): FakeNode => ({ op: "or", args })
} as never;

function matches(node: FakeNode, row: Product): boolean {
    const args = node.args ?? [];
    switch (node.op) {
        case "and":
            return args.every(a => matches(a, row));
        case "or":
            return args.some(a => matches(a, row));
        case "contains": {
            const text = String(row[args[0].attr as keyof Product]).toLowerCase();
            return text.includes(String(args[1].value).toLowerCase());
        }
        case "equals":
            return String(row[args[0].attr as keyof Product]) === String(args[1].value);
        default:
            return true;
    }
}

export interface FakeList {
    status: "loading" | "available";
    items: Array<{ id: string }>;
    limit: number;
    filter: FakeNode | undefined;
    hasMoreItems: boolean;
    setFilter: (f: FakeNode | undefined) => void;
    setLimit: (l: number | undefined) => void;
    reload: () => void;
}

export interface FakeListStats {
    filterCalls: number;
    limitCalls: number;
}

const DELAY_MS = 150;

export function useFakeList(all: Product[]): { ds: FakeList; stats: FakeListStats; rows: Map<string, Product> } {
    const byId = useMemo(() => new Map(all.map(p => [p.id, p])), [all]);
    const wanted = useRef<{ filter: FakeNode | undefined; limit: number }>({ filter: undefined, limit: Infinity });
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const counts = useRef<FakeListStats>({ filterCalls: 0, limitCalls: 0 });
    const [state, setState] = useState<{
        status: "loading" | "available";
        items: Array<{ id: string }>;
        hasMore: boolean;
        limit: number;
        filter: FakeNode | undefined;
    }>({ status: "available", items: [], hasMore: false, limit: Infinity, filter: undefined });

    const kick = useCallback((): void => {
        const { filter, limit } = wanted.current;
        setState(s => ({ ...s, status: "loading", limit, filter }));
        clearTimeout(timer.current);
        timer.current = setTimeout(() => {
            const matched = filter ? all.filter(r => matches(filter, r)) : all;
            const items = matched.slice(0, limit).map(r => ({ id: r.id }));
            setState({ status: "available", items, hasMore: matched.length > items.length, limit, filter });
        }, DELAY_MS);
    }, [all]);

    const ds: FakeList = {
        status: state.status,
        items: state.items,
        limit: state.limit,
        filter: state.filter,
        hasMoreItems: state.hasMore,
        setFilter: f => {
            counts.current.filterCalls++;
            wanted.current.filter = f;
            kick();
        },
        setLimit: l => {
            counts.current.limitCalls++;
            wanted.current.limit = l ?? Infinity;
            kick();
        },
        reload: kick
    };
    return { ds, stats: { ...counts.current }, rows: byId };
}
