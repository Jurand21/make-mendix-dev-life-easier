/** Fake filter builders: they produce plain objects, so filter trees can be compared in tests. */
export const fakeBuilders = {
    attribute: (id: string) => ({ attr: id }),
    literal: (value: unknown) => ({ lit: value }),
    contains: (a: unknown, l: unknown) => ({ contains: [a, l] }),
    startsWith: (a: unknown, l: unknown) => ({ startsWith: [a, l] }),
    equals: (a: unknown, l: unknown) => ({ equals: [a, l] }),
    and: (...args: unknown[]) => ({ and: args }),
    or: (...args: unknown[]) => ({ or: args })
} as never;

export interface MockList {
    status: "loading" | "available";
    items?: Array<{ id: string }>;
    hasMoreItems?: boolean;
    limit: number;
    filter?: unknown;
    setLimit: jest.Mock;
    setFilter: jest.Mock;
    reload: jest.Mock;
}

/** Hand-written ListValue mock: setLimit/setFilter update `limit`/`filter` like Mendix does on the next props. */
export function mockList(over: Partial<MockList> = {}): MockList {
    const ds: MockList = {
        status: "available",
        items: [],
        hasMoreItems: false,
        limit: Infinity,
        filter: undefined,
        setLimit: jest.fn((l: number) => {
            ds.limit = l;
            ds.status = "loading";
        }),
        setFilter: jest.fn((f: unknown) => {
            ds.filter = f;
            ds.status = "loading";
        }),
        reload: jest.fn(),
        ...over
    };
    return ds;
}

/** Finishes a pending load, as Mendix does when the new data arrives. */
export function finishLoad(ds: MockList, hasMoreItems: boolean): void {
    ds.status = "available";
    ds.hasMoreItems = hasMoreItems;
}

export const attr = (id: string, filterable = true): { id: string; filterable: boolean } => ({ id, filterable });
