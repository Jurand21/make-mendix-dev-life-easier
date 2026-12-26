// Demo page: the widget code with fake data, to try it in a browser without Mendix.
import { ReactElement, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { ComboOption, EnhancedComboBoxUI, UIFilterType } from "../src/components/EnhancedComboBoxUI";
import { useServerSearch, LoadingMode } from "../src/data/useServerSearch";
import type { FuzzinessLevel } from "../src/fuzzy/fuzzyMatch";
import { EXAMPLES } from "./data";
import { fakeBuilders, makeProducts, useFakeList } from "./fakeList";

const LEVELS: FuzzinessLevel[] = ["strict", "normal", "loose"];

function ExampleCard({
    exampleKey,
    level,
    readOnly
}: {
    exampleKey: string;
    level: FuzzinessLevel;
    readOnly: boolean;
}): ReactElement {
    const example = EXAMPLES.find(e => e.key === exampleKey)!;
    const options = useMemo(() => example.options(), [example]);
    const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
    const [ms, setMs] = useState<number | undefined>(undefined);
    const [note, setNote] = useState("");
    const [readOnlyStyle, setReadOnlyStyle] = useState<"bordered" | "text">("text");
    const selected = options.find(o => o.id === selectedId);

    return (
        <section className="card">
            <h2>{example.title}</h2>
            <p className="muted">{example.description}</p>
            <label htmlFor={`cb-${example.key}`}>Choose</label>
            <EnhancedComboBoxUI
                inputId={`cb-${example.key}`}
                options={options}
                selectedId={selectedId}
                onSelect={setSelectedId}
                placeholder="Search..."
                fuzziness={level}
                maxResults={50}
                onRanked={setMs}
                readOnly={readOnly}
                readOnlyStyle={readOnlyStyle}
                ariaRequired
                onEnter={() => setNote("On enter fired")}
                onLeave={() => setNote("On leave fired")}
                footer={
                    example.key === "cities" ? (
                        <button type="button" className="btn btn-link" onClick={() => setNote("Add new clicked")}>
                            + Add new city
                        </button>
                    ) : undefined
                }
            />
            <p className="timing">
                {options.length.toLocaleString("en")} options. Last ranking:{" "}
                <strong>{ms === undefined ? "n/a" : `${ms.toFixed(2)} ms`}</strong>
            </p>
            {readOnly && (
                <p className="muted">
                    Read-only style:{" "}
                    <button
                        type="button"
                        onClick={() => setReadOnlyStyle(readOnlyStyle === "text" ? "bordered" : "text")}
                    >
                        {readOnlyStyle === "text" ? "Content only" : "Control"}
                    </button>
                </p>
            )}
            {note && <p className="muted">Event: {note}</p>}
            <p className="muted">Selected: {selected ? selected.caption : "nothing"}</p>
            <p className="muted">
                Try these:{" "}
                {example.tryThese.map(q => (
                    <code key={q}>{q}</code>
                ))}
            </p>
        </section>
    );
}

/** Multiple selection: stands for a many-to-many association (reference set). */
function MultiCard({ level, readOnly }: { level: FuzzinessLevel; readOnly: boolean }): ReactElement {
    const options = useMemo(() => EXAMPLES.find(e => e.key === "cities")!.options(), []);
    const [ids, setIds] = useState<string[]>([]);
    const [style, setStyle] = useState<"text" | "boxes">("boxes");
    const [method, setMethod] = useState<"checkbox" | "rowclick">("checkbox");
    const [sorting, setSorting] = useState<"caption" | "none">("none");
    const selectedItems = useMemo(
        () => ids.map(id => options.find(o => o.id === id)).filter((o): o is ComboOption => !!o),
        [ids, options]
    );
    const choice = <T extends string>(label: string, value: T, values: T[], set: (v: T) => void): ReactElement => (
        <div className="switch" role="radiogroup" aria-label={label}>
            {values.map(v => (
                <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={value === v}
                    className={value === v ? "active" : ""}
                    onClick={() => set(v)}
                >
                    {v}
                </button>
            ))}
        </div>
    );
    return (
        <section className="card">
            <h2>Multiple selection: tags / cities (many-to-many)</h2>
            <p className="muted">
                Stands for a reference set. The list stays open, Enter or Space toggles the active option, Backspace in
                the empty input removes the last label, and select all applies to every row matching the search (also
                beyond the rendered rows).
            </p>
            {choice("Selected items style", style, ["boxes", "text"], setStyle)}
            {choice("Selection method", method, ["checkbox", "rowclick"], setMethod)}
            {choice("Sorting", sorting, ["none", "caption"], setSorting)}
            <label htmlFor="cb-multi">Cities</label>
            <EnhancedComboBoxUI
                inputId="cb-multi"
                multiple
                options={options}
                selectedItems={selectedItems}
                onSelectionChange={setIds}
                onSelect={() => undefined}
                selectionMethod={method}
                selectedItemsStyle={style}
                selectedItemsSorting={sorting}
                selectAllButton
                selectAllButtonCaption="Select all"
                placeholder="Search cities..."
                fuzziness={level}
                maxResults={20}
                readOnly={readOnly}
            />
            <p className="muted">
                Selected ({ids.length}): {selectedItems.map(i => i.caption).join(", ") || "nothing"}
            </p>
            <p className="muted">
                Try these: <code>gd</code>
                <code>zielona</code>
                <code>lodz</code>
            </p>
        </section>
    );
}

const FILTER_TYPES: UIFilterType[] = ["fuzzy", "contains", "startsWith", "none"];

/** Filter type switcher: the same list with fuzzy, contains, starts with and none (a plain dropdown). */
function FilterTypeCard({ level, readOnly }: { level: FuzzinessLevel; readOnly: boolean }): ReactElement {
    const options = useMemo(() => EXAMPLES.find(e => e.key === "cities")!.options(), []);
    const [filterType, setFilterType] = useState<UIFilterType>("fuzzy");
    const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
    const [loadingType, setLoadingType] = useState<"spinner" | "skeleton">("spinner");
    const [loading, setLoading] = useState(false);
    const hint: Record<UIFilterType, string> = {
        fuzzy: "Ranks by quality and tolerates typos: try gdnsk.",
        contains: "The whole text must occur in the option (no typos), original order: try ow.",
        startsWith: "The option must begin with the text, original order: try gd.",
        none: "A plain dropdown. The input is read-only; open it with a click, the arrow keys, Enter or Space."
    };
    return (
        <section className="card">
            <h2>Filter type</h2>
            <p className="muted">{hint[filterType]}</p>
            <div className="switch" role="radiogroup" aria-label="Filter type">
                {FILTER_TYPES.map(t => (
                    <button
                        key={t}
                        type="button"
                        role="radio"
                        aria-checked={filterType === t}
                        className={filterType === t ? "active" : ""}
                        onClick={() => setFilterType(t)}
                    >
                        {t}
                    </button>
                ))}
            </div>
            <div className="switch" role="radiogroup" aria-label="Loading type">
                {(["spinner", "skeleton"] as const).map(t => (
                    <button
                        key={t}
                        type="button"
                        role="radio"
                        aria-checked={loadingType === t}
                        className={loadingType === t ? "active" : ""}
                        onClick={() => setLoadingType(t)}
                    >
                        loading: {t}
                    </button>
                ))}
            </div>
            <label className="muted">
                <input type="checkbox" checked={loading} onChange={e => setLoading(e.target.checked)} /> Pretend the
                list is loading
            </label>
            <label htmlFor="cb-filter-type">City</label>
            <EnhancedComboBoxUI
                inputId="cb-filter-type"
                options={loading ? [] : options}
                loading={loading}
                loadingType={loadingType}
                selectedId={selectedId}
                onSelect={setSelectedId}
                filterType={filterType}
                placeholder={filterType === "none" ? "Choose a city" : "Search cities..."}
                fuzziness={level}
                maxResults={20}
                readOnly={readOnly}
            />
            <p className="muted">Selected: {options.find(o => o.id === selectedId)?.caption ?? "nothing"}</p>
        </section>
    );
}

function Swatch({ color, label, note }: { color: string; label: string; note: string }): ReactElement {
    return (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <span
                style={{ width: 14, height: 14, borderRadius: "50%", background: color, border: "1px solid #0003" }}
            />
            <strong>{label}</strong>
            <span className="muted">{note}</span>
        </span>
    );
}

/** Static values with custom content ("Yes": in the list and for the selected value). */
function StaticCard({ level, readOnly }: { level: FuzzinessLevel; readOnly: boolean }): ReactElement {
    const [contentType, setContentType] = useState<"yes" | "listItem" | "no">("yes");
    const rows = useMemo(
        () => [
            { id: "static:s:red", caption: "Red", color: "#d64545", note: "stop, danger" },
            { id: "static:s:green", caption: "Green", color: "#3cb33d", note: "go, success" },
            { id: "static:s:blue", caption: "Blue", color: "#264ae5", note: "calm, primary" },
            { id: "static:s:amber", caption: "Amber", color: "#f99b1d", note: "caution, warning" }
        ],
        []
    );
    const options: ComboOption[] = useMemo(
        () =>
            rows.map(r => ({
                id: r.id,
                caption: r.caption,
                content: contentType === "no" ? undefined : <Swatch color={r.color} label={r.caption} note={r.note} />
            })),
        [rows, contentType]
    );
    const [selectedId, setSelectedId] = useState<string | undefined>("static:s:green");
    return (
        <section className="card">
            <h2>Static values with custom content</h2>
            <p className="muted">
                Stands for the static source: the options are written by hand and the chosen value goes to an attribute.
                Search still uses the caption (try <code>gren</code>), matches are not highlighted inside custom
                content. Clear the value and it shows nothing, as when the attribute is cleared elsewhere.
            </p>
            <div className="switch" role="radiogroup" aria-label="Custom content">
                {(["yes", "listItem", "no"] as const).map(t => (
                    <button
                        key={t}
                        type="button"
                        role="radio"
                        aria-checked={contentType === t}
                        className={contentType === t ? "active" : ""}
                        onClick={() => setContentType(t)}
                    >
                        {t}
                    </button>
                ))}
            </div>
            <label htmlFor="cb-static">Colour</label>
            <EnhancedComboBoxUI
                inputId="cb-static"
                options={options}
                selectedId={selectedId}
                onSelect={setSelectedId}
                customContentSelected={contentType === "yes"}
                placeholder="Choose a colour"
                fuzziness={level}
                readOnly={readOnly}
            />
            <p className="muted">Value written to the attribute: {selectedId ? selectedId.slice(9) : "(empty)"}</p>
        </section>
    );
}

/** Boolean source: the options are true and false with the captions of the attribute formatter. */
function BooleanCard({ level, readOnly }: { level: FuzzinessLevel; readOnly: boolean }): ReactElement {
    const [value, setValue] = useState<boolean | undefined>(undefined);
    const options: ComboOption[] = [
        { id: "true", caption: "Yes, I agree" },
        { id: "false", caption: "No, I do not agree" }
    ];
    return (
        <section className="card">
            <h2>Boolean</h2>
            <p className="muted">
                Stands for the Boolean source. The captions come from the attribute (here "Yes, I agree" and "No, I do
                not agree"), fuzzy search works on them (try <code>agre</code>). There is no clear button, as for the
                official widget.
            </p>
            <label htmlFor="cb-boolean">Consent</label>
            <EnhancedComboBoxUI
                inputId="cb-boolean"
                options={options}
                selectedId={value === undefined ? undefined : String(value)}
                onSelect={id => setValue(id === undefined ? undefined : id === "true")}
                clearable={false}
                placeholder="Choose"
                fuzziness={level}
                readOnly={readOnly}
            />
            <p className="muted">Attribute value: {value === undefined ? "(empty)" : String(value)}</p>
        </section>
    );
}

const PRODUCTS = makeProducts(50000);
const SEARCH_ATTRIBUTES = [
    { id: "name", filterable: true },
    { id: "code", filterable: true }
];

/** Server mode: a fake 50 000 row ListValue that filters in JS with a 150 ms delay. */
function ServerCard({ level, readOnly }: { level: FuzzinessLevel; readOnly: boolean }): ReactElement {
    const { ds, stats, rows } = useFakeList(PRODUCTS);
    const [mode, setMode] = useState<LoadingMode>("auto");
    const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
    const [selectedCaption, setSelectedCaption] = useState<string | undefined>(undefined);
    const search = useServerSearch({
        builders: fakeBuilders,
        ds: ds as never,
        kind: "association",
        readOnly,
        loadingMode: mode,
        maxLoaded: 1000,
        pageSize: 100,
        debounceMs: 200,
        tokenLength: 3,
        searchAttributes: SEARCH_ATTRIBUTES
    });
    const options: ComboOption[] = useMemo(
        () =>
            ds.items.map(i => ({
                id: i.id,
                caption: rows.get(i.id)?.name ?? i.id,
                searchText: `${rows.get(i.id)?.name} ${rows.get(i.id)?.code}`
            })),
        [ds.items, rows]
    );
    return (
        <section className="card">
            <h2>Server mode: 50 000 products</h2>
            <p className="muted">
                A fake data source filters in JavaScript with a 150 ms delay. The server filter uses the first 3
                characters of each word (name and code); the browser then ranks the candidates with typos and diacritics
                tolerance. Scroll to the end of the list (no text) to load the next 100 rows.
            </p>
            <div className="switch" role="radiogroup" aria-label="Loading mode">
                {(["auto", "server", "client"] as LoadingMode[]).map(m => (
                    <button
                        key={m}
                        type="button"
                        role="radio"
                        aria-checked={mode === m}
                        className={mode === m ? "active" : ""}
                        onClick={() => setMode(m)}
                    >
                        {m}
                    </button>
                ))}
            </div>
            <label htmlFor="cb-server">Product</label>
            <EnhancedComboBoxUI
                inputId="cb-server"
                options={options}
                selectedId={selectedId}
                selectedCaption={selectedCaption}
                onSelect={id => {
                    setSelectedId(id);
                    setSelectedCaption(id ? rows.get(id)?.name : undefined);
                }}
                placeholder="Search products..."
                fuzziness={level}
                maxResults={50}
                readOnly={readOnly}
                loading={search.loading}
                onOpenChange={search.onOpenChange}
                onQueryChange={search.onQueryChange}
                onScrollEnd={search.loadMore}
                pagedBrowsing={search.paging}
                moreResultsText={
                    search.moreResults ? "Showing the best [count] matches. Keep typing to narrow down." : undefined
                }
            />
            <p className="timing">
                Mode: <strong>{search.mode}</strong>. Loaded rows: <strong>{ds.items.length}</strong> (limit{" "}
                {Number.isFinite(ds.limit) ? ds.limit : "none"}, more: {String(ds.hasMoreItems)}). setFilter calls:{" "}
                <strong>{stats.filterCalls}</strong>, setLimit calls: <strong>{stats.limitCalls}</strong>.
            </p>
            <p className="muted">Selected: {selectedCaption ?? "nothing"}</p>
            <p className="muted">
                Try these: <code>zarowka</code>
                <code>mlotek bosh</code>
                <code>wiertarka lodz</code>
                <code>P-00042</code>
            </p>
        </section>
    );
}

function App(): ReactElement {
    const [level, setLevel] = useState<FuzzinessLevel>("normal");
    const [readOnly, setReadOnly] = useState(false);
    return (
        <main>
            <h1>Enhanced Combo Box demo</h1>
            <p className="muted">
                Standalone render of the widget UI without Mendix. Type a query, use the arrow keys and Enter.
            </p>
            <div className="switch" role="radiogroup" aria-label="Fuzziness">
                {LEVELS.map(l => (
                    <button
                        key={l}
                        type="button"
                        role="radio"
                        aria-checked={level === l}
                        className={level === l ? "active" : ""}
                        onClick={() => setLevel(l)}
                    >
                        {l}
                    </button>
                ))}
            </div>
            <label className="muted">
                <input type="checkbox" checked={readOnly} onChange={e => setReadOnly(e.target.checked)} /> Read-only
            </label>
            {EXAMPLES.map(e => (
                <ExampleCard key={e.key} exampleKey={e.key} level={level} readOnly={readOnly} />
            ))}
            <MultiCard level={level} readOnly={readOnly} />
            <StaticCard level={level} readOnly={readOnly} />
            <BooleanCard level={level} readOnly={readOnly} />
            <FilterTypeCard level={level} readOnly={readOnly} />
            <ServerCard level={level} readOnly={readOnly} />
        </main>
    );
}

createRoot(document.getElementById("root")!).render(<App />);
