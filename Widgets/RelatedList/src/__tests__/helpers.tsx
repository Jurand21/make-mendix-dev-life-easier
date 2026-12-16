import type { RelatedListContainerProps } from "../../typings/RelatedListProps";
import type { RelatedListLoaderContainerProps } from "../../typings/RelatedListLoaderProps";
import type { FilterBuilders } from "../store/loaderLogic";

/** Fake filter builders: plain objects, so filter trees can be compared in tests. */
export const fakeBuilders = {
    attribute: (id: string) => ({ attr: id }),
    association: (id: string) => ({ assoc: id }),
    literal: (value: unknown) => ({ lit: value }),
    equals: (a: unknown, l: unknown) => ({ equals: [a, l] }),
    contains: (a: unknown, l: unknown) => ({ contains: [a, l] }),
    or: (...args: unknown[]) => ({ or: args })
} as unknown as FilterBuilders;

export interface FakeChild {
    id: string;
    /** Parent ids (association) or parent key values (attribute). */
    parents: string[];
    caption: string;
}

/**
 * A hand-written ListValue that behaves like Mendix: limit 0 sends no request, every other change of filter or limit
 * is a request that answers when `deliver` is called.
 */
export class FakeDataSource {
    status: "loading" | "available" = "available";
    items: Array<{ id: string }> | undefined = [];
    hasMoreItems = false;
    limit = Infinity;
    offset = 0;
    sortOrder: unknown[] = [];
    filter: unknown = undefined;
    requests = 0;
    setFilterCalls: unknown[] = [];
    setLimitCalls: Array<number | undefined> = [];
    setSortOrderCalls: unknown[] = [];

    setFilter = jest.fn((filter: unknown) => {
        this.setFilterCalls.push(filter);
        this.filter = filter;
        this.touch();
    });
    setLimit = jest.fn((limit: number | undefined) => {
        this.setLimitCalls.push(limit);
        this.limit = limit ?? Infinity;
        this.touch();
    });
    setSortOrder = jest.fn((order: unknown) => {
        this.setSortOrderCalls.push(order);
        this.sortOrder = (order as unknown[]) ?? [];
    });
    setOffset = jest.fn();
    requestTotalCount = jest.fn();
    reload = jest.fn();

    private touch(): void {
        if (this.limit > 0) {
            this.requests++;
            this.status = "loading";
        }
    }

    /** The answer of the last request: the children that match the current filter. */
    deliver(items: Array<{ id: string }>, hasMore = false): void {
        this.items = items;
        this.hasMoreItems = hasMore;
        this.status = "available";
    }
}

export function makeLoaderProps(
    ds: FakeDataSource,
    children: FakeChild[],
    over: Partial<RelatedListLoaderContainerProps> = {}
): RelatedListLoaderContainerProps {
    const byId = new Map(children.map(c => [c.id, c]));
    return {
        name: "loader",
        class: "",
        style: undefined,
        tabIndex: 0,
        childSource: ds as never,
        loaderName: "default",
        linkType: "association",
        parentAssociation: {
            id: "Mod.Child_Parent",
            type: "Reference",
            filterable: true,
            get: (item: { id: string }) => ({
                status: "available",
                value: { id: byId.get(item.id)?.parents[0] }
            })
        } as never,
        // Row options: every row object the test cells use, already loaded.
        parentOptions: {
            status: "available",
            get items() {
                return Array.from(rowItems.values());
            },
            setLimit: () => undefined
        } as never,
        maxParents: 1000,
        parentKey: undefined,
        captionType: "attribute",
        captionAttribute: {
            id: "Mod.Child.Name",
            get: (item: { id: string }) => ({ status: "available", displayValue: byId.get(item.id)?.caption })
        } as never,
        captionExpression: undefined,
        onItemClick: undefined,
        maxChildren: 100,
        debounce: 0,
        sortAttribute: undefined,
        sortDirection: "asc",
        showStatus: false,
        ...over
    } as RelatedListLoaderContainerProps;
}

const rowItems = new Map<string, { id: string }>();
/** One stable fake ObjectItem per key, as the Mendix client gives the same object for the same row. */
export function rowItem(key: string): { id: string } {
    let item = rowItems.get(key);
    if (!item) {
        item = { id: key };
        rowItems.set(key, item);
    }
    return item;
}

export function makeCellProps(
    key: string | undefined,
    over: Partial<RelatedListContainerProps> = {}
): RelatedListContainerProps {
    return {
        name: "cell",
        class: "",
        style: undefined,
        tabIndex: 0,
        loaderName: "default",
        // A Row object, like a real grid column: the association filter needs the object itself.
        rowObject: (key === undefined
            ? { status: "loading", value: undefined }
            : { status: "available", value: rowItem(key) }) as never,
        rowKey: undefined,
        display: "text",
        separator: ", ",
        labelStyle: "default",
        maxItems: 0,
        moreText: "+{count} more",
        emptyText: undefined,
        ariaLabel: undefined,
        loaderWait: 1500,
        ...over
    } as RelatedListContainerProps;
}
