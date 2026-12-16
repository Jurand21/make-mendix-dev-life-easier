/** A fake city table, a fake delivery table and a fake `ListValue` that behaves like Mendix and counts requests. */

export interface City {
    id: string;
    name: string;
}
export interface Delivery {
    id: string;
    cityId: string;
    description: string;
}

const CITY_NAMES = [
    "Warsaw",
    "Krakow",
    "Lodz",
    "Wroclaw",
    "Poznan",
    "Gdansk",
    "Szczecin",
    "Bydgoszcz",
    "Lublin",
    "Katowice"
];
const GOODS = ["Pallets", "Cables", "Drills", "Lamps", "Hammers", "Chargers", "Filters", "Pumps", "Valves", "Sensors"];

export function makeCities(count: number): City[] {
    return Array.from({ length: count }, (_, i) => ({
        id: `city${i}`,
        name: `${CITY_NAMES[i % CITY_NAMES.length]} ${Math.floor(i / CITY_NAMES.length) + 1}`
    }));
}

export function makeDeliveries(cities: City[], perCity: number): Delivery[] {
    const out: Delivery[] = [];
    cities.forEach((city, c) => {
        const count = 1 + ((c * 7) % perCity); // 1..perCity deliveries per city
        for (let i = 0; i < count; i++) {
            out.push({
                id: `d${c}-${i}`,
                cityId: city.id,
                description: `${GOODS[(c + i) % GOODS.length]} #${c * 10 + i}`
            });
        }
    });
    return out;
}

/** Fake filter builders: they produce a small tree that `matches` can evaluate. */
export interface FakeNode {
    op: "equals" | "contains" | "or" | "assoc" | "attr" | "lit";
    args?: FakeNode[];
    id?: string;
    value?: unknown;
}
export const fakeBuilders = {
    attribute: (id: string): FakeNode => ({ op: "attr", id }),
    association: (id: string): FakeNode => ({ op: "assoc", id }),
    literal: (value: unknown): FakeNode => ({ op: "lit", value }),
    equals: (a: FakeNode, l: FakeNode): FakeNode => ({ op: "equals", args: [a, l] }),
    contains: (a: FakeNode, l: FakeNode): FakeNode => ({ op: "contains", args: [a, l] }),
    or: (...args: FakeNode[]): FakeNode => ({ op: "or", args })
} as never;

function matches(node: FakeNode | undefined, row: Delivery): boolean {
    if (!node) {
        return true;
    }
    if (node.op === "or") {
        return (node.args ?? []).some(a => matches(a, row));
    }
    const wanted = (node.args?.[1].value as { id: string }).id;
    return row.cityId === wanted;
}

export interface Counters {
    requests: number;
    setFilterCalls: number;
    setLimitCalls: number;
    lastTerms: number;
    lastObjects: number;
    log: string[];
}

/** Behaves like a Mendix ListValue: limit 0 sends nothing, other changes send one request that answers later. */
export class FakeListSource {
    status: "loading" | "available" = "available";
    items: Array<{ id: string }> = [];
    hasMoreItems = false;
    limit = Infinity;
    filter: FakeNode | undefined = undefined;
    offset = 0;
    sortOrder: unknown[] = [];
    readonly counters: Counters = {
        requests: 0,
        setFilterCalls: 0,
        setLimitCalls: 0,
        lastTerms: 0,
        lastObjects: 0,
        log: []
    };
    private timer: ReturnType<typeof setTimeout> | undefined;

    constructor(
        private readonly deliveries: Delivery[],
        private readonly onChange: () => void,
        private readonly delayMs = 250
    ) {}

    setFilter = (filter: FakeNode | undefined): void => {
        this.counters.setFilterCalls++;
        this.counters.lastTerms = filter?.op === "or" ? filter.args?.length ?? 0 : filter ? 1 : 0;
        this.filter = filter;
        this.log(`setFilter(${this.counters.lastTerms} term(s))`);
        this.touch();
    };
    setLimit = (limit: number | undefined): void => {
        this.counters.setLimitCalls++;
        this.limit = limit ?? Infinity;
        this.log(`setLimit(${limit})${limit === 0 ? " - no request" : ""}`);
        this.touch();
    };
    setSortOrder = (): void => undefined;
    setOffset = (): void => undefined;
    requestTotalCount = (): void => undefined;
    reload = (): void => undefined;

    private log(line: string): void {
        this.counters.log = [...this.counters.log.slice(-30), line];
    }

    private touch(): void {
        if (this.limit <= 0) {
            this.onChange();
            return;
        }
        this.status = "loading";
        clearTimeout(this.timer);
        if (this.counters.requests < Number.MAX_SAFE_INTEGER) {
            this.counters.requests++;
        }
        this.log(`REQUEST #${this.counters.requests}`);
        const filter = this.filter;
        const limit = this.limit;
        this.timer = setTimeout(() => {
            const matched = this.deliveries.filter(d => matches(filter, d));
            const items = matched.slice(0, limit).map(d => ({ id: d.id }));
            this.items = items;
            this.hasMoreItems = matched.length > items.length;
            this.status = "available";
            this.counters.lastObjects = items.length;
            this.onChange();
        }, this.delayMs);
        this.onChange();
    }
}
