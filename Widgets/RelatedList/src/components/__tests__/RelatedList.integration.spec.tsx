import { act, fireEvent, render, screen } from "@testing-library/react";
import { ReactElement } from "react";
import {
    FakeChild,
    FakeDataSource,
    fakeBuilders,
    makeCellProps,
    makeLoaderProps,
    rowItem
} from "../../__tests__/helpers";
import type { RelatedListLoaderContainerProps } from "../../../typings/RelatedListLoaderProps";
import type { RelatedListContainerProps } from "../../../typings/RelatedListProps";
import { getStore } from "../../store/relatedStore";
import { LoaderController } from "../LoaderController";
import { RelatedCell } from "../RelatedCell";

let counter = 0;
let name = "";

beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ["queueMicrotask"] });
    name = `page-${counter++}`;
});
afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
});

/** 10 parents (p0..p9) with 6 children each: 60 children. */
const children: FakeChild[] = Array.from({ length: 60 }, (_, i) => ({
    id: `c${i}`,
    parents: [`p${i % 10}`],
    caption: `Delivery ${i}`
}));

/** Evaluates the fake filter tree against the children. */
function matches(filter: unknown, child: FakeChild): boolean {
    if (filter === undefined) {
        return true;
    }
    const node = filter as {
        or?: unknown[];
        equals?: [unknown, { lit: { id: string } | string }];
        contains?: [unknown, { lit: { id: string } }];
    };
    if (node.or) {
        return node.or.some(term => matches(term, child));
    }
    const [, lit] = (node.equals ?? node.contains) as [unknown, { lit: { id: string } | string }];
    const wanted = typeof lit.lit === "string" ? lit.lit : lit.lit.id;
    return child.parents.includes(wanted);
}

function answer(ds: FakeDataSource, all: FakeChild[] = children, hasMore = false): void {
    ds.deliver(
        all.filter(c => matches(ds.filter, c)).map(c => ({ id: c.id })),
        hasMore
    );
}

interface PageProps {
    ds: FakeDataSource;
    keys: string[];
    all?: FakeChild[];
    loader?: Partial<RelatedListLoaderContainerProps>;
    cell?: Partial<RelatedListContainerProps>;
    withLoader?: boolean;
}

function Page({ ds, keys, all = children, loader, cell, withLoader = true }: PageProps): ReactElement {
    return (
        <div>
            {withLoader && (
                <LoaderController
                    {...makeLoaderProps(ds, all, { loaderName: name, ...loader })}
                    builders={fakeBuilders}
                />
            )}
            {keys.map(key => (
                <RelatedCell key={key} {...makeCellProps(key, { loaderName: name, ...cell })} />
            ))}
        </div>
    );
}

async function tick(ms = 100): Promise<void> {
    await act(async () => {
        await Promise.resolve(); // the store tells the loader in a microtask, which sets the debounce timer
        jest.advanceTimersByTime(ms);
    });
}

const rows = (from: number, to: number): string[] => Array.from({ length: to - from }, (_, i) => `p${from + i}`);

describe("Related List loader and cells", () => {
    it("loads 50 rows with ONE filter and ONE request, with the limit set after the filter", async () => {
        const ds = new FakeDataSource();
        const many: FakeChild[] = Array.from({ length: 200 }, (_, i) => ({
            id: `c${i}`,
            parents: [`r${i % 50}`],
            caption: `D${i}`
        }));
        const keys = Array.from({ length: 50 }, (_, i) => `r${i}`);
        const { rerender, container } = render(<Page ds={ds} keys={keys} all={many} />);
        await tick();

        expect(ds.setFilter).toHaveBeenCalledTimes(1);
        expect((ds.setFilterCalls[0] as { or: unknown[] }).or).toHaveLength(50);
        expect(ds.setLimitCalls).toEqual([0, 100]);
        expect(ds.setLimit.mock.invocationCallOrder[0]).toBeLessThan(ds.setFilter.mock.invocationCallOrder[0]);
        expect(ds.setFilter.mock.invocationCallOrder[0]).toBeLessThan(ds.setLimit.mock.invocationCallOrder[1]);
        expect(ds.requests).toBe(1); // limit 0 sent nothing, the final setLimit sent the single request
        expect(container.querySelectorAll("[aria-busy='true']")).toHaveLength(50);

        answer(ds, many);
        rerender(<Page ds={ds} keys={keys} all={many} />);
        await tick();
        expect(container.querySelectorAll("[aria-busy='true']")).toHaveLength(0);
        expect(container.querySelector(".related-list")?.textContent).toBe("D0, D50, D100, D150");
        expect(ds.requests).toBe(1);
    });

    it("also works when the data source reports loading before the answer", async () => {
        const ds = new FakeDataSource();
        const { rerender } = render(<Page ds={ds} keys={["p1", "p2"]} />);
        await tick();
        rerender(<Page ds={ds} keys={["p1", "p2"]} />); // status is loading now
        await tick();
        expect(document.querySelectorAll("[aria-busy='true']")).toHaveLength(2);
        answer(ds);
        rerender(<Page ds={ds} keys={["p1", "p2"]} />);
        await tick();
        expect(document.querySelectorAll("[aria-busy='true']")).toHaveLength(0);
        expect(document.body.textContent).toContain("Delivery 1");
    });

    it("reads the Row options once, with Maximum rows, and waits for them before filtering", async () => {
        const ds = new FakeDataSource();
        const options = new FakeDataSource();
        options.status = "loading";
        render(<Page ds={ds} keys={["p1", "p2"]} loader={{ parentOptions: options as never, maxParents: 500 }} />);
        await act(async () => {
            jest.runAllTimers();
        });
        expect(options.setLimitCalls).toEqual([500]);
        expect(options.setFilter).not.toHaveBeenCalled();
        // The Row options are not there yet: no request for the children.
        expect(ds.setFilterCalls).toEqual([]);
    });

    it("applies a plain equals (no or) for a single row", async () => {
        const ds = new FakeDataSource();
        render(<Page ds={ds} keys={["p3"]} />);
        await tick();
        expect(ds.setFilterCalls).toEqual([{ equals: [{ assoc: "Mod.Child_Parent" }, { lit: { id: "p3" } }] }]);
    });

    it("sends nothing while the grid has no rows", async () => {
        const ds = new FakeDataSource();
        render(<Page ds={ds} keys={[]} />);
        await tick();
        expect(ds.setFilter).not.toHaveBeenCalled();
        expect(ds.requests).toBe(0);
        expect(ds.setLimitCalls).toEqual([0]);
    });

    it("re-filters once when the grid goes to another page", async () => {
        const ds = new FakeDataSource();
        const { rerender } = render(<Page ds={ds} keys={rows(0, 5)} />);
        await tick();
        answer(ds);
        rerender(<Page ds={ds} keys={rows(0, 5)} />);
        await tick();
        expect(ds.requests).toBe(1);

        rerender(<Page ds={ds} keys={rows(5, 10)} />);
        await tick();
        expect(ds.setFilter).toHaveBeenCalledTimes(2);
        expect(
            (ds.setFilterCalls[1] as { or: Array<{ equals: [unknown, { lit: { id: string } }] }> }).or.map(
                t => t.equals[1].lit.id
            )
        ).toEqual(rows(5, 10));
        expect(ds.setLimit).toHaveBeenCalledTimes(2); // the limit is not set again
        expect(ds.requests).toBe(2);
        answer(ds);
        rerender(<Page ds={ds} keys={rows(5, 10)} />);
        await tick();
        expect(document.body.textContent).toContain("Delivery 5, Delivery 15");
    });

    it("does not request again when nothing changes (no refetch loop)", async () => {
        const ds = new FakeDataSource();
        const { rerender } = render(<Page ds={ds} keys={rows(0, 5)} />);
        await tick();
        answer(ds);
        for (let i = 0; i < 10; i++) {
            rerender(<Page ds={ds} keys={rows(0, 5)} />);
            await tick();
        }
        expect(ds.setFilter).toHaveBeenCalledTimes(1);
        expect(ds.requests).toBe(1);
    });

    it("does not request when rows disappear (data of the remaining rows is already there)", async () => {
        const ds = new FakeDataSource();
        const { rerender } = render(<Page ds={ds} keys={rows(0, 5)} />);
        await tick();
        answer(ds);
        rerender(<Page ds={ds} keys={rows(0, 5)} />);
        await tick();
        rerender(<Page ds={ds} keys={rows(0, 3)} />);
        await tick();
        expect(ds.requests).toBe(1);
    });

    it("batches cells that mount before the loader (loader below the grid) into one request, with no warning yet", async () => {
        const ds = new FakeDataSource();
        const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
        const { rerender } = render(<Page ds={ds} keys={rows(0, 10)} withLoader={false} />);
        await tick(500);
        expect(warn).not.toHaveBeenCalled();
        rerender(<Page ds={ds} keys={rows(0, 10)} withLoader />);
        await tick();
        expect(ds.setFilter).toHaveBeenCalledTimes(1);
        expect(ds.requests).toBe(1);
    });

    it("counts a cell with the same key twice (two columns) as one row", async () => {
        const ds = new FakeDataSource();
        render(
            <div>
                <LoaderController {...makeLoaderProps(ds, children, { loaderName: name })} builders={fakeBuilders} />
                <RelatedCell {...makeCellProps("p1", { loaderName: name })} />
                <RelatedCell {...makeCellProps("p1", { loaderName: name, display: "labels" })} />
            </div>
        );
        await tick();
        expect(ds.setFilterCalls).toEqual([{ equals: [{ assoc: "Mod.Child_Parent" }, { lit: { id: "p1" } }] }]);
    });

    it("shows a configuration message and warns once when there is no loader", async () => {
        const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
        const ds = new FakeDataSource();
        render(<Page ds={ds} keys={["p1", "p2"]} withLoader={false} />);
        await tick(1600);
        expect(screen.getAllByText(/no Related List Loader named/)).toHaveLength(2);
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it("shows a message when neither Row object nor Row key is set", async () => {
        const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
        render(
            <RelatedCell {...makeCellProps(undefined, { loaderName: name, rowKey: undefined, rowObject: undefined })} />
        );
        expect(screen.getByText(/set the Row object or the Row key/)).toBeTruthy();
        await tick();
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it("shows the skeleton while the row key itself is still loading", async () => {
        const { container } = render(<RelatedCell {...makeCellProps(undefined, { loaderName: name })} />);
        expect(container.querySelector("[aria-busy='true']")).not.toBeNull();
        expect(getStore(name).mountedKeys()).toEqual([]);
    });

    it("uses the id of the Row object when there is no Row key", async () => {
        const ds = new FakeDataSource();
        render(
            <div>
                <LoaderController {...makeLoaderProps(ds, children, { loaderName: name })} builders={fakeBuilders} />
                <RelatedCell
                    {...makeCellProps(undefined, {
                        loaderName: name,
                        rowKey: undefined,
                        rowObject: { status: "available", value: { id: "p4" } } as never
                    })}
                />
            </div>
        );
        await tick();
        expect(ds.setFilterCalls).toEqual([{ equals: [{ assoc: "Mod.Child_Parent" }, { lit: { id: "p4" } }] }]);
    });

    it("unregisters a cell on unmount so the next request has fewer keys", async () => {
        const ds = new FakeDataSource();
        const { rerender, unmount } = render(<Page ds={ds} keys={["p1", "p2"]} />);
        await tick();
        expect(getStore(name).mountedKeys()).toEqual(["p1", "p2"]);
        rerender(<Page ds={ds} keys={["p1"]} />);
        await tick();
        expect(getStore(name).mountedKeys()).toEqual(["p1"]);
        unmount();
        expect(getStore(name).mountedKeys()).toEqual([]);
        expect(getStore(name).hasLoader()).toBe(false);
    });

    it("limits the shown items and adds the more text", async () => {
        const ds = new FakeDataSource();
        const { rerender } = render(<Page ds={ds} keys={["p1"]} cell={{ maxItems: 2 }} />);
        await tick();
        answer(ds);
        rerender(<Page ds={ds} keys={["p1"]} cell={{ maxItems: 2 }} />);
        await tick();
        expect(document.body.textContent).toBe("Delivery 1, Delivery 11, +4 more");
    });

    it("shows the empty text for a row without children", async () => {
        const ds = new FakeDataSource();
        const cell = { emptyText: { status: "available", value: "No deliveries" } as never };
        const { rerender } = render(<Page ds={ds} keys={["nobody"]} cell={cell} />);
        await tick();
        answer(ds);
        rerender(<Page ds={ds} keys={["nobody"]} cell={cell} />);
        await tick();
        expect(document.body.textContent).toBe("No deliveries");
    });

    it("renders labels", async () => {
        const ds = new FakeDataSource();
        const { rerender } = render(<Page ds={ds} keys={["p2"]} cell={{ display: "labels", maxItems: 0 }} />);
        await tick();
        answer(ds);
        rerender(<Page ds={ds} keys={["p2"]} cell={{ display: "labels", maxItems: 0 }} />);
        await tick();
        expect(screen.getAllByRole("listitem").map(li => li.textContent)).toEqual([
            "Delivery 2",
            "Delivery 12",
            "Delivery 22",
            "Delivery 32",
            "Delivery 42",
            "Delivery 52"
        ]);
    });

    it("uses a caption expression and the sort order of the loader", async () => {
        const ds = new FakeDataSource();
        const loader = {
            captionType: "expression" as const,
            captionExpression: {
                get: (item: { id: string }) => ({ status: "available", value: `E-${item.id}` })
            } as never,
            sortAttribute: { id: "Mod.Child.Name", sortable: true } as never,
            sortDirection: "desc" as const
        };
        const { rerender } = render(<Page ds={ds} keys={["p1"]} loader={loader} />);
        await tick();
        answer(ds);
        rerender(<Page ds={ds} keys={["p1"]} loader={loader} />);
        await tick();
        expect(ds.setSortOrderCalls).toEqual([[["Mod.Child.Name", "desc"]]]);
        expect(document.body.textContent).toContain("E-c1, E-c11");
    });

    it("waits while a caption value is still loading", async () => {
        const ds = new FakeDataSource();
        let ready = false;
        const loader = {
            captionAttribute: {
                id: "x",
                get: (item: { id: string }) =>
                    ready
                        ? { status: "available", displayValue: `Cap ${item.id}` }
                        : { status: "loading", displayValue: undefined }
            } as never
        };
        const { rerender, container } = render(<Page ds={ds} keys={["p1"]} loader={loader} />);
        await tick();
        answer(ds);
        rerender(<Page ds={ds} keys={["p1"]} loader={loader} />);
        await tick();
        expect(container.querySelector("[aria-busy='true']")).not.toBeNull();
        ready = true;
        rerender(<Page ds={ds} keys={["p1"]} loader={loader} />);
        await tick();
        expect(container.querySelector("[aria-busy='true']")).toBeNull();
        expect(document.body.textContent).toContain("Cap c1");
    });

    it("loads without a server filter when the link is not filterable, and groups in the browser", async () => {
        const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
        const ds = new FakeDataSource();
        const loader = {
            parentAssociation: {
                id: "Mod.Child_Parent",
                type: "Reference",
                filterable: false,
                get: (item: { id: string }) => ({
                    status: "available",
                    value: { id: children.find(c => c.id === item.id)!.parents[0] }
                })
            } as never
        };
        const { rerender } = render(<Page ds={ds} keys={["p1"]} loader={loader} />);
        await tick();
        expect(ds.setFilter).not.toHaveBeenCalled();
        expect(ds.setLimitCalls).toEqual([0, 100]);
        answer(ds);
        rerender(<Page ds={ds} keys={["p1", "p2"]} loader={loader} />);
        await tick();
        expect(document.body.textContent).toContain("Delivery 1, Delivery 11");
        expect(document.body.textContent).toContain("Delivery 2, Delivery 12");
        expect(ds.requests).toBe(1); // a later row needs no further request
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it("warns once and keeps working when the data source has more items than the limit", async () => {
        const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
        const ds = new FakeDataSource();
        const { rerender } = render(<Page ds={ds} keys={["p1"]} />);
        await tick();
        answer(ds, children, true);
        rerender(<Page ds={ds} keys={["p1"]} />);
        await tick();
        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0][0]).toContain("Some are missing");
        expect(getStore(name).stats.truncated).toBe(true);
        expect(document.body.textContent).toContain("Delivery 1");
    });

    it("links over an attribute with the Row key as value and a many-to-many group", async () => {
        const ds = new FakeDataSource();
        const stops: FakeChild[] = [
            { id: "s1", parents: ["d1", "d2"], caption: "Rome" },
            { id: "s2", parents: ["d1"], caption: "Paris" }
        ];
        const loader = {
            linkType: "attribute" as const,
            parentKey: {
                id: "Mod.Stop.DeliveryCode",
                type: "String",
                filterable: true,
                isList: true,
                get: (item: { id: string }) => ({
                    status: "available",
                    value: stops.find(s => s.id === item.id)!.parents
                })
            } as never
        };
        const { rerender } = render(
            <Page ds={ds} keys={["d1", "d2"]} all={stops} loader={loader} cell={{ display: "labels" }} />
        );
        await tick();
        expect(ds.setFilterCalls).toEqual([
            {
                or: [
                    { equals: [{ attr: "Mod.Stop.DeliveryCode" }, { lit: "d1" }] },
                    { equals: [{ attr: "Mod.Stop.DeliveryCode" }, { lit: "d2" }] }
                ]
            }
        ]);
        ds.deliver([{ id: "s1" }, { id: "s2" }]);
        rerender(<Page ds={ds} keys={["d1", "d2"]} all={stops} loader={loader} cell={{ display: "labels" }} />);
        await tick();
        const lists = screen.getAllByRole("list");
        expect(lists[0].textContent).toBe("RomeParis");
        expect(lists[1].textContent).toBe("Rome");
    });

    it("filters a reference set association with contains", async () => {
        const ds = new FakeDataSource();
        const loader = {
            parentAssociation: {
                id: "Mod.Stop_Delivery",
                type: "ReferenceSet",
                filterable: true,
                get: () => ({ status: "available", value: [{ id: "d1" }] })
            } as never
        };
        render(<Page ds={ds} keys={["d1"]} loader={loader} />);
        await tick();
        expect(ds.setFilterCalls).toEqual([{ contains: [{ assoc: "Mod.Stop_Delivery" }, { lit: { id: "d1" } }] }]);
    });

    it("runs the item click action of the clicked object", async () => {
        const ds = new FakeDataSource();
        const execute = jest.fn();
        const get = jest.fn(() => ({ canExecute: true, isExecuting: false, execute }));
        const loader = { onItemClick: { get } as never };
        const { rerender } = render(
            <Page ds={ds} keys={["p1"]} loader={loader} cell={{ display: "labels", maxItems: 2 }} />
        );
        await tick();
        answer(ds);
        rerender(<Page ds={ds} keys={["p1"]} loader={loader} cell={{ display: "labels", maxItems: 2 }} />);
        await tick();
        fireEvent.click(screen.getByRole("button", { name: "Delivery 11" }));
        expect(get).toHaveBeenCalledWith(expect.objectContaining({ id: "c11" }));
        expect(execute).toHaveBeenCalledTimes(1);
    });

    it("warns once when the link is not configured and sends nothing", async () => {
        const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
        const ds = new FakeDataSource();
        render(<Page ds={ds} keys={["p1"]} loader={{ parentAssociation: undefined }} />);
        await tick();
        expect(ds.setFilter).not.toHaveBeenCalled();
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it("shows the status line only when asked", async () => {
        const ds = new FakeDataSource();
        const { rerender } = render(<Page ds={ds} keys={["p1"]} loader={{ showStatus: true }} />);
        await tick();
        answer(ds);
        rerender(<Page ds={ds} keys={["p1"]} loader={{ showStatus: true }} />);
        await tick();
        expect(screen.getByRole("status").textContent).toContain("1 request(s), 1 row(s), 6 object(s)");
    });

    describe("when the data changes while the grid stays on the same page", () => {
        async function loaded(loader?: Partial<RelatedListLoaderContainerProps>): Promise<{
            ds: FakeDataSource;
            show: (all: FakeChild[]) => Promise<void>;
        }> {
            const ds = new FakeDataSource();
            const { rerender } = render(<Page ds={ds} keys={["p1"]} loader={loader} />);
            await tick();
            const show = async (all: FakeChild[]): Promise<void> => {
                rerender(<Page ds={ds} keys={["p1"]} all={all} loader={loader} />);
                await tick();
            };
            answer(ds);
            await show(children);
            expect(document.body.textContent).toContain("Delivery 1, Delivery 11");
            return { ds, show };
        }

        it("shows edited, new and deleted children without a request of its own", async () => {
            const { ds, show } = await loaded();
            const edited = children.map(c => (c.id === "c1" ? { ...c, caption: "Edited" } : c));
            answer(ds, edited);
            await show(edited);
            expect(document.body.textContent).toContain("Edited, Delivery 11");

            const added = [...edited, { id: "new", parents: ["p1"], caption: "Added" }];
            answer(ds, added);
            await show(added);
            expect(document.body.textContent).toContain("Delivery 51, Added");

            const none = added.filter(c => !c.parents.includes("p1"));
            answer(ds, none);
            await show(none);
            expect(document.body.textContent).toBe("");
            expect(ds.requests).toBe(1);
        });

        it("keeps the old text while the data source reloads", async () => {
            const { ds, show } = await loaded();
            ds.status = "loading";
            ds.items = undefined;
            await show(children);
            expect(document.body.textContent).toContain("Delivery 1, Delivery 11");
        });

        it("does not render in a loop when the status line is on", async () => {
            const { ds, show } = await loaded({ showStatus: true });
            const added = [...children, { id: "new", parents: ["p1"], caption: "Added" }];
            answer(ds, added);
            await show(added);
            expect(screen.getByRole("status").textContent).toContain("1 request(s), 1 row(s), 7 object(s)");
        });
    });

    it("loads a new row once Row options contains it", async () => {
        const ds = new FakeDataSource();
        jest.spyOn(console, "warn").mockImplementation(() => undefined);
        const options = (ids: string[]): Partial<RelatedListLoaderContainerProps> => ({
            parentOptions: { status: "available", items: ids.map(rowItem), setLimit: () => undefined } as never
        });
        const before = options(["p1"]);
        const { rerender } = render(<Page ds={ds} keys={["p1", "p2"]} loader={before} />);
        await tick();
        answer(ds);
        rerender(<Page ds={ds} keys={["p1", "p2"]} loader={before} />);
        await tick();
        expect(document.body.textContent).not.toContain("Delivery 2,");
        expect(ds.requests).toBe(1);

        const after = options(["p1", "p2"]);
        rerender(<Page ds={ds} keys={["p1", "p2"]} loader={after} />);
        await tick();
        expect(ds.requests).toBe(2);
        answer(ds);
        rerender(<Page ds={ds} keys={["p1", "p2"]} loader={after} />);
        await tick();
        expect(document.body.textContent).toContain("Delivery 2, Delivery 12");
        expect(ds.requests).toBe(2);
    });
});

describe("fixes", () => {
    const dash = { emptyText: { status: "available", value: "\u2014" } as never };

    it("skips related objects with an empty text, for text and for labels", async () => {
        const ds = new FakeDataSource();
        const parcels: FakeChild[] = [
            { id: "x1", parents: ["p1"], caption: "" },
            { id: "x2", parents: ["p1"], caption: "Test parcel" },
            { id: "x3", parents: ["p2"], caption: "" }
        ];
        const { rerender } = render(<Page ds={ds} keys={["p1", "p2"]} all={parcels} cell={dash} />);
        await tick();
        answer(ds, parcels);
        rerender(<Page ds={ds} keys={["p1", "p2"]} all={parcels} cell={dash} />);
        await tick();
        // Before the fix: ", Test parcel" and an empty cell.
        expect(document.body.textContent).toBe("Test parcel\u2014");
        const labels = { ...dash, display: "labels" as const };
        rerender(<Page ds={ds} keys={["p1", "p2"]} all={parcels} cell={labels} />);
        await tick();
        expect(screen.getAllByRole("listitem")).toHaveLength(1);
        expect(document.body.textContent).toBe("Test parcel\u2014");
    });

    it("shows the empty text for an empty or unavailable row key and does not wait for ever", async () => {
        const ds = new FakeDataSource();
        const cells = (
            <div>
                <LoaderController {...makeLoaderProps(ds, children, { loaderName: name })} builders={fakeBuilders} />
                <RelatedCell
                    {...makeCellProps(undefined, {
                        ...dash,
                        loaderName: name,
                        rowObject: undefined,
                        rowKey: { status: "available", value: undefined } as never
                    })}
                />
                <RelatedCell
                    {...makeCellProps(undefined, {
                        ...dash,
                        loaderName: name,
                        rowObject: undefined,
                        rowKey: { status: "available", value: "" } as never
                    })}
                />
                <RelatedCell
                    {...makeCellProps(undefined, {
                        ...dash,
                        loaderName: name,
                        rowObject: { status: "unavailable", value: undefined } as never
                    })}
                />
            </div>
        );
        const { container } = render(cells);
        await tick();
        expect(container.querySelector("[aria-busy='true']")).toBeNull();
        expect(document.body.textContent).toBe("\u2014\u2014\u2014");
        expect(getStore(name).mountedKeys()).toEqual([]);
        expect(ds.requests).toBe(0);
    });

    it("a row key that is not a number does not block the other rows (numeric key attribute)", async () => {
        const ds = new FakeDataSource();
        jest.spyOn(console, "warn").mockImplementation(() => undefined);
        const stops: FakeChild[] = [{ id: "s1", parents: ["7"], caption: "Rome" }];
        const loader = {
            linkType: "attribute" as const,
            parentKey: {
                id: "Mod.Stop.Number",
                type: "Integer",
                filterable: true,
                get: () => ({ status: "available", value: "7" })
            } as never
        };
        const key = (value: string): Partial<RelatedListContainerProps> => ({
            ...dash,
            loaderName: name,
            rowObject: undefined,
            rowKey: { status: "available", value } as never
        });
        const page = (): ReactElement => (
            <div>
                <LoaderController
                    {...makeLoaderProps(ds, stops, { loaderName: name, ...loader })}
                    builders={fakeBuilders}
                />
                <RelatedCell {...makeCellProps(undefined, key("7"))} />
                <RelatedCell {...makeCellProps(undefined, key("abc"))} />
            </div>
        );
        const { rerender, container } = render(page());
        await tick();
        expect(ds.requests).toBe(1);
        ds.deliver([{ id: "s1" }]);
        rerender(page());
        await tick();
        expect(container.querySelector("[aria-busy='true']")).toBeNull();
        expect(document.body.textContent).toBe("Rome\u2014");
    });

    it("only row keys that are not numbers: the cells show the empty text, nothing is requested", async () => {
        const ds = new FakeDataSource();
        const loader = {
            linkType: "attribute" as const,
            parentKey: { id: "Mod.Stop.Number", type: "Integer", filterable: true, get: () => undefined } as never
        };
        const { container } = render(
            <div>
                <LoaderController
                    {...makeLoaderProps(ds, [], { loaderName: name, ...loader })}
                    builders={fakeBuilders}
                />
                <RelatedCell
                    {...makeCellProps(undefined, {
                        ...dash,
                        loaderName: name,
                        rowObject: undefined,
                        rowKey: { status: "available", value: "abc" } as never
                    })}
                />
            </div>
        );
        await tick();
        expect(container.querySelector("[aria-busy='true']")).toBeNull();
        expect(document.body.textContent).toBe("\u2014");
    });

    it("a page and a pop-up with the same loader name both keep their data", async () => {
        jest.spyOn(console, "warn").mockImplementation(() => undefined);
        const pageDs = new FakeDataSource();
        const popupDs = new FakeDataSource();
        const tags: FakeChild[] = [
            { id: "t1", parents: ["q1"], caption: "Tag 1" },
            { id: "t2", parents: ["q1"], caption: "Tag 2" }
        ];
        const both = (popup: boolean): ReactElement => (
            <div>
                <div data-testid="page">
                    <Page ds={pageDs} keys={["p1", "p2"]} />
                </div>
                {popup && (
                    <div data-testid="popup">
                        <Page ds={popupDs} keys={["q1"]} all={tags} />
                    </div>
                )}
            </div>
        );
        const { rerender } = render(both(false));
        await tick();
        answer(pageDs);
        rerender(both(false));
        await tick();
        expect(screen.getByTestId("page").textContent).toContain("Delivery 1, Delivery 11");

        // The pop-up opens. Answer every request until nothing is asked any more.
        rerender(both(true));
        for (let round = 0; round < 6; round++) {
            await tick();
            if (pageDs.status === "loading") {
                answer(pageDs);
            }
            if (popupDs.status === "loading") {
                answer(popupDs, tags);
            }
            rerender(both(true));
        }
        await tick();
        expect(screen.getByTestId("popup").textContent).toBe("Tag 1, Tag 2");
        expect(screen.getByTestId("page").textContent).toContain("Delivery 1, Delivery 11");
        expect(screen.getByTestId("page").textContent).toContain("Delivery 2, Delivery 12");
        expect(document.querySelector("[aria-busy='true']")).toBeNull();
        // No endless reloading: each loader asks at most twice (before and after it sees the cells of the other).
        expect(popupDs.requests).toBeLessThanOrEqual(2);
        expect(pageDs.requests).toBeLessThanOrEqual(2);

        // The pop-up closes: the page keeps its rows without a new request.
        const requests = pageDs.requests;
        rerender(both(false));
        await tick();
        rerender(both(false));
        await tick();
        expect(screen.getByTestId("page").textContent).toContain("Delivery 1, Delivery 11");
        expect(document.querySelector("[aria-busy='true']")).toBeNull();
        expect(pageDs.requests).toBe(requests);
    });
});
