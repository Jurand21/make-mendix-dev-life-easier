import type { ListValue, ObjectItem } from "mendix";
import Big from "big.js";
import { ReactElement, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RelatedListLoaderContainerProps } from "../../typings/RelatedListLoaderProps";
import {
    buildKeyFilter,
    ChildRead,
    FilterBuilders,
    groupChildren,
    normalizeKeys,
    ParentLink,
    sameFilter
} from "../store/loaderLogic";
import { getStore, RelatedStore } from "../store/relatedStore";

type Props = RelatedListLoaderContainerProps;

interface Pending {
    keys: string[];
    filter: unknown;
    filtered: boolean;
    sawLoading: boolean;
}

interface Control {
    limitApplied: boolean;
    pending: Pending | undefined;
    /** The request that was answered last. Its rows are grouped again when the child objects change. */
    answered: Pending | undefined;
    /** Rows of the last request that Row options did not contain (yet), for example a row that was just created. */
    missing: ReadonlySet<string>;
    timer: ReturnType<typeof setTimeout> | undefined;
}

/** What the loader links on: the association (preferred) or a key attribute. */
export function readLink(props: Props): { link: ParentLink; canFilter: boolean } | undefined {
    if (props.linkType === "attribute") {
        const attribute = props.parentKey;
        if (!attribute) {
            return undefined;
        }
        return {
            link: { mode: "attribute", id: attribute.id, numeric: attribute.type !== "String" },
            canFilter: attribute.filterable
        };
    }
    const association = props.parentAssociation;
    if (!association) {
        return undefined;
    }
    return {
        link: { mode: "association", id: association.id, kind: association.type },
        canFilter: association.filterable
    };
}

function idsOf(value: ObjectItem | ObjectItem[] | undefined): string[] {
    if (!value) {
        return [];
    }
    return (Array.isArray(value) ? value : [value]).map(item => String(item.id));
}

/** Reads one child: its parents and its caption. Values that are still loading give undefined. */
export function readChild(props: Props, item: ObjectItem): ChildRead {
    let parents: string[] | undefined;
    if (props.linkType === "attribute") {
        const read = props.parentKey?.get(item) as { status: string; value?: unknown } | undefined;
        if (read && read.status !== "loading") {
            const raw = read.value;
            const list = Array.isArray(raw) ? raw : raw === undefined || raw === null ? [] : [raw];
            parents = list.map(entry => String(entry));
        }
    } else {
        const read = props.parentAssociation?.get(item);
        if (read && read.status !== "loading") {
            parents = idsOf(read.value);
        }
    }

    let caption: string | undefined;
    if (props.captionType === "expression") {
        const read = props.captionExpression?.get(item);
        caption = read ? (read.status === "loading" ? undefined : read.value ?? "") : "";
    } else {
        const read = props.captionAttribute?.get(item);
        caption = read ? (read.status === "loading" ? undefined : read.displayValue ?? "") : "";
    }
    return { id: String(item.id), parents, caption };
}

interface Status {
    requests: number;
    rows: number;
    objects: number;
    truncated: boolean;
}

/**
 * The loader. Cells register their row keys in the store; the loader reads them (debounced), applies ONE filter on
 * the data source, groups the result per row key and publishes it.
 */
export function LoaderController({ builders, ...props }: Props & { builders: FilterBuilders }): ReactElement | null {
    const name = props.loaderName.trim() || "default";
    const store = useMemo(() => getStore(name), [name]);
    const latest = useRef(props);
    const control = useRef<Control>({
        limitApplied: false,
        pending: undefined,
        answered: undefined,
        missing: new Set(),
        timer: undefined
    });
    const run = useRef<() => void>(() => undefined);
    const [status, setStatus] = useState<Status>({ requests: 0, rows: 0, objects: 0, truncated: false });
    // Keep the same object when nothing changed: the publish step runs after every render and must not cause a new one.
    const reportStatus = useCallback(
        (next: Status) =>
            setStatus(old =>
                old.requests === next.requests &&
                old.rows === next.rows &&
                old.objects === next.objects &&
                old.truncated === next.truncated
                    ? old
                    : next
            ),
        []
    );

    useEffect(() => {
        latest.current = props;
    });

    // Starting the loader: no request yet (limit 0), then follow the cells.
    useEffect(() => {
        const ctl = control.current;
        ctl.limitApplied = false;
        ctl.pending = undefined;
        ctl.answered = undefined;
        ctl.missing = new Set();
        const detach = store.attachLoader(ctl);
        const ds: ListValue = latest.current.childSource;
        ds.setLimit(0);
        // An association filter only accepts objects from the "Row options" source, so in association mode it is read
        // once (bounded by Maximum rows). In attribute mode it is not needed and stays at limit 0.
        latest.current.parentOptions?.setLimit(
            latest.current.linkType === "association" ? Math.max(1, latest.current.maxParents) : 0
        );
        const sort = latest.current.sortAttribute;
        if (sort && sort.sortable) {
            ds.setSortOrder([[sort.id, latest.current.sortDirection]]);
        }

        const schedule = (): void => {
            clearTimeout(ctl.timer);
            ctl.timer = setTimeout(() => run.current(), Math.max(0, latest.current.debounce));
        };
        run.current = () => applyKeys(store, latest.current, builders, ctl);
        const unsubscribe = store.subscribeKeys(schedule);
        schedule();
        return () => {
            unsubscribe();
            clearTimeout(ctl.timer);
            ctl.pending = undefined;
            ctl.answered = undefined;
            detach();
        };
        // The loader restarts only when its name changes.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [store]);

    // The click action is optional and needs no extra request: the action comes from the loaded items.
    const hasAction = Boolean(props.onItemClick);
    useEffect(() => {
        const ctl = control.current;
        store.setItemClick(
            hasAction
                ? (itemId: string) => {
                      const item = latest.current.childSource.items?.find(entry => String(entry.id) === itemId);
                      const action = item ? latest.current.onItemClick?.get(item) : undefined;
                      if (action && action.canExecute && !action.isExecuting) {
                          action.execute();
                      }
                  }
                : undefined,
            ctl
        );
        return () => store.setItemClick(undefined, ctl);
    }, [store, hasAction]);

    // The Row options arrive after the cells registered: look at the keys again once they are there.
    const optionsStatus = props.parentOptions?.status;
    const optionsItems = props.parentOptions?.items;
    useEffect(() => {
        if (optionsStatus === "available") {
            run.current();
        }
    }, [optionsStatus, optionsItems]);

    // After every render: did the data source deliver the answer to our request, or did the child objects change?
    useEffect(() => {
        publishPending(store, props, control.current, run.current, reportStatus);
    });

    if (!props.showStatus) {
        return null;
    }
    return (
        <div className="related-list-loader-status" role="status">
            {`Related List Loader "${name}": ${status.requests} request(s), ${status.rows} row(s), ${
                status.objects
            } object(s)${status.truncated ? ", truncated" : ""}`}
        </div>
    );
}

/**
 * Checks whether the data source answered our request. If so, groups the children per row key and gives the groups
 * to the cells. Without an open request it groups the rows of the last answer again: Mendix refreshes the data source
 * by itself when a child object is created, changed or deleted, and the cells have to follow. That sends no request.
 */
export function publishPending(
    store: RelatedStore,
    props: Props,
    ctl: Control,
    rerun: () => void,
    onStatus: (status: Status) => void
): void {
    const pending = ctl.pending ?? ctl.answered;
    if (!pending) {
        return;
    }
    const refresh = ctl.pending === undefined;
    const name = store.name;
    const ds = props.childSource;
    if (ds.status === "loading") {
        pending.sawLoading = true;
        return; // during a refresh the cells keep showing the old data
    }
    if (refresh && ds.status !== "available") {
        return;
    }
    if (ds.limit <= 0) {
        return; // limit 0 means no request was sent yet
    }
    if (!pending.sawLoading && !(pending.filtered && sameFilter(ds.filter, pending.filter))) {
        if (pending.filtered || ds.limit !== Math.max(1, props.maxChildren)) {
            return;
        }
    }
    const items = ds.items ?? [];
    const reads = items.map(item => readChild(props, item));
    const groups = groupChildren(reads, pending.filtered ? new Set(pending.keys) : undefined);
    if (groups === undefined) {
        return; // some values are still loading: wait for the next props
    }
    ctl.pending = undefined;
    ctl.answered = pending;
    if (ds.status !== "available") {
        store.warnOnce("unavailable", `Related List Loader "${name}": the data source is unavailable.`);
    }
    const truncated = Boolean(ds.hasMoreItems);
    store.setTruncated(truncated);
    if (truncated) {
        store.warnOnce(
            "truncated",
            `Related List Loader "${name}": more than ${props.maxChildren} related objects match this page. Some are missing. Raise "Maximum objects" or narrow the XPath.`
        );
    }
    store.publish(groups, pending.keys, !pending.filtered, ctl);
    if (props.showStatus) {
        onStatus({ requests: store.stats.requests, rows: pending.keys.length, objects: items.length, truncated });
    }
    // Rows that appeared while we waited need another request.
    if (store.mountedKeys().some(key => !store.isLoaded(key, ctl))) {
        clearTimeout(ctl.timer);
        ctl.timer = setTimeout(rerun, Math.max(0, props.debounce));
    }
}

/** Looks at the mounted keys and, if some are new, applies one filter (and the limit the first time). */
export function applyKeys(store: RelatedStore, props: Props, builders: FilterBuilders, ctl: Control): void {
    if (ctl.pending) {
        return; // a request is on its way; the publish step looks again afterwards
    }
    const keys = store.mountedKeys();
    // A row that Row options did not contain has an empty list. Load it once Row options has it.
    const optionIds =
        ctl.missing.size > 0 ? new Set((props.parentOptions?.items ?? []).map(item => String(item.id))) : undefined;
    const arrived = (key: string): boolean => ctl.missing.has(key) && optionIds?.has(key) === true;
    if (keys.length === 0 || keys.every(key => store.isLoaded(key, ctl) && !arrived(key))) {
        return;
    }
    const link = readLink(props);
    if (!link) {
        store.warnOnce(
            "link",
            `Related List Loader "${store.name}": set the ${
                props.linkType === "attribute" ? "Key attribute" : "Association"
            }.`
        );
        return;
    }
    const ds = props.childSource;
    const wanted = normalizeKeys(keys);
    if (link.canFilter) {
        try {
            let itemFor: ((key: string) => ObjectItem | undefined) | undefined;
            if (link.link.mode === "association") {
                const options = props.parentOptions;
                if (!options) {
                    store.warnOnce("nooptions", `Related List Loader "${store.name}": set Row options.`);
                    return;
                }
                if (options.status !== "available") {
                    return; // the Row options effect runs this again when they arrive
                }
                const byId = new Map((options.items ?? []).map(item => [String(item.id), item] as const));
                const missing = wanted.filter(key => !byId.has(key));
                ctl.missing = new Set(missing);
                if (missing.length > 0) {
                    store.warnOnce(
                        "outside-options",
                        `Related List Loader "${store.name}": ${missing.length} row(s) are not in Row options (XPath or Maximum rows ${props.maxParents}); they show no related objects.`
                    );
                }
                itemFor = key => byId.get(key);
            }
            const filter = buildKeyFilter(builders, link.link, wanted, key => new Big(key), itemFor);
            if (!filter) {
                ctl.answered = undefined;
                store.publish(new Map(), wanted, false, ctl);
                return;
            }
            ctl.pending = { keys: wanted, filter, filtered: true, sawLoading: false };
            ds.setFilter(filter);
        } catch (error) {
            ctl.pending = undefined;
            store.warnOnce(
                "filter",
                `Related List Loader "${store.name}": the filter could not be applied: ${String(error)}`
            );
            // The cells show the empty text. Without this they would stay on the loading bar forever.
            ctl.answered = undefined;
            store.publish(new Map(), wanted, false, ctl);
            return;
        }
    } else {
        store.warnOnce(
            "unfilterable",
            `Related List Loader "${store.name}": the link cannot be filtered on the server. The loader reads the whole data source (limit ${props.maxChildren}) and groups in the browser. Narrow the XPath.`
        );
        ctl.pending = { keys: wanted, filter: undefined, filtered: false, sawLoading: false };
    }
    store.recordRequest();
    if (!ctl.limitApplied) {
        ctl.limitApplied = true;
        // The limit was 0 until now, so the filter above sent nothing. This call sends the one request.
        ds.setLimit(Math.max(1, props.maxChildren));
    }
}
