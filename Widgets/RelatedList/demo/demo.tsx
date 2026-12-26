// Demo page: the widget code with fake data, to try it in a browser without Mendix.
import { ReactElement, useMemo, useReducer, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { LoaderController } from "../src/components/LoaderController";
import { RelatedCell } from "../src/components/RelatedCell";
import { fakeBuilders, FakeListSource, makeCities, makeDeliveries } from "./fakeSource";

const CITIES = makeCities(50);
const DELIVERIES = makeDeliveries(CITIES, 6);
const BY_ID = new Map(DELIVERIES.map(d => [d.id, d]));

const cell = {
    separator: ", ",
    labelStyle: "info",
    moreText: "+{count} more",
    emptyText: { status: "available", value: "no deliveries" },
    loaderWait: 1500
};

function Demo(): ReactElement {
    const [, bump] = useReducer((n: number) => n + 1, 0);
    const [pageSize, setPageSize] = useState(10);
    const [page, setPage] = useState(0);
    const sourceRef = useRef<FakeListSource | null>(null);
    if (sourceRef.current === null) {
        sourceRef.current = new FakeListSource(DELIVERIES, bump);
    }
    const source = sourceRef.current;
    const rows = CITIES.slice(page * pageSize, (page + 1) * pageSize);
    const pages = Math.ceil(CITIES.length / pageSize);

    // The Loader gets the same props Mendix would give it: a data source, an association and a caption attribute.
    const loaderProps = useMemo(
        () => ({
            class: "",
            name: "loader",
            tabIndex: 0,
            childSource: source,
            loaderName: "demo",
            linkType: "association",
            parentAssociation: {
                id: "Demo.Delivery_City",
                type: "Reference",
                filterable: true,
                get: (item: { id: string }) => ({ status: "available", value: { id: BY_ID.get(item.id)?.cityId } })
            },
            captionType: "attribute",
            captionAttribute: {
                id: "Demo.Delivery.Description",
                get: (item: { id: string }) => ({ status: "available", displayValue: BY_ID.get(item.id)?.description })
            },
            maxChildren: 2000,
            debounce: 50,
            sortDirection: "asc",
            showStatus: false
        }),
        [source]
    );
    const c = source.counters;
    const naive = rows.length * 2;

    return (
        <main>
            <h1>Related List demo</h1>
            <p className="muted">
                A fake Data Grid 2 with {CITIES.length} cities and {DELIVERIES.length} deliveries. Each row has two
                Related List cells (text and labels). One Related List Loader serves the whole page.
            </p>
            <div className="counters">
                <div className="counter good">
                    <strong>{c.requests}</strong>Requests sent in total
                </div>
                <div className="counter">
                    <strong>{rows.length}</strong>Rows on this page
                </div>
                <div className="counter bad">
                    <strong>{naive}</strong>Requests without the loader (one per cell)
                </div>
                <div className="counter">
                    <strong>{c.lastTerms}</strong>Keys in the last filter
                </div>
                <div className="counter">
                    <strong>{c.lastObjects}</strong>Deliveries loaded
                </div>
            </div>
            <LoaderController {...(loaderProps as never)} builders={fakeBuilders} />
            <section className="card">
                <table>
                    <thead>
                        <tr>
                            <th>City</th>
                            <th>Deliveries (text, max 3)</th>
                            <th>Deliveries (labels, max 2)</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map(city => (
                            <tr key={city.id}>
                                <td>{city.name}</td>
                                <td>
                                    <RelatedCell
                                        {...(cell as never)}
                                        class=""
                                        loaderName="demo"
                                        display="text"
                                        maxItems={3}
                                        rowKey={{ status: "available", value: city.id } as never}
                                    />
                                </td>
                                <td>
                                    <RelatedCell
                                        {...(cell as never)}
                                        class=""
                                        loaderName="demo"
                                        display="labels"
                                        maxItems={2}
                                        rowKey={{ status: "available", value: city.id } as never}
                                    />
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                <div className="pager">
                    <button type="button" disabled={page === 0} onClick={() => setPage(p => p - 1)}>
                        Previous
                    </button>
                    <span>
                        Page {page + 1} of {pages}
                    </span>
                    <button type="button" disabled={page >= pages - 1} onClick={() => setPage(p => p + 1)}>
                        Next
                    </button>
                    <label>
                        Page size{" "}
                        <select
                            value={pageSize}
                            onChange={e => {
                                setPageSize(Number(e.target.value));
                                setPage(0);
                            }}
                        >
                            {[5, 10, 25, 50].map(n => (
                                <option key={n} value={n}>
                                    {n}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>
            </section>
            <section className="card">
                <h2>What the fake data source received</h2>
                <p className="muted">
                    <code>setFilter</code> x {c.setFilterCalls}, <code>setLimit</code> x {c.setLimitCalls}. Every page
                    needs exactly one request: the filter is set while the limit is still 0 (nothing is sent), then the
                    limit is raised.
                </p>
                <div className="log">{c.log.join("\n")}</div>
            </section>
        </main>
    );
}

createRoot(document.getElementById("root")!).render(<Demo />);
