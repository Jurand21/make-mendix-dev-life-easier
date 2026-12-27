import { ReactElement, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { RelatedListContainerProps } from "../../typings/RelatedListProps";
import { getStore } from "../store/relatedStore";
import { RelatedListView, ViewState } from "./RelatedListView";

const NO_KEY = "\u0000no-key";

/** The key of this row: the id of the row object, or the Row key expression. Undefined while it is loading. */
export function resolveRowKey(props: Pick<RelatedListContainerProps, "rowObject" | "rowKey">): string | undefined {
    const { rowKey, rowObject } = props;
    if (rowKey) {
        return rowKey.status === "available" && rowKey.value !== undefined && rowKey.value !== null
            ? String(rowKey.value)
            : undefined;
    }
    if (rowObject) {
        return rowObject.status === "available" && rowObject.value ? String(rowObject.value.id) : undefined;
    }
    return undefined;
}

/**
 * True when the row has no key and will not get one: the Row key is empty, or the Row key or Row object is
 * unavailable. Such a row has no related objects, so the cell shows the empty text and does not wait.
 */
export function hasNoRowKey(props: Pick<RelatedListContainerProps, "rowObject" | "rowKey">): boolean {
    const source = props.rowKey ?? props.rowObject;
    if (!source || source.status === "loading") {
        return false;
    }
    return resolveRowKey(props) === undefined || resolveRowKey(props) === "";
}

/** Connects one grid row to the store and draws its items. */
export function RelatedCell(props: RelatedListContainerProps): ReactElement {
    const name = props.loaderName.trim() || "default";
    const store = useMemo(() => getStore(name), [name]);
    const emptyKey = hasNoRowKey(props);
    const key = emptyKey ? undefined : resolveRowKey(props);
    const noKeyConfigured = !props.rowKey && !props.rowObject;

    // The cell announces its key after it is mounted. The loader collects the keys of all mounted cells.
    useEffect(() => (key === undefined ? undefined : store.registerRow(key)), [store, key]);

    const subscribe = useCallback((listener: () => void) => store.subscribe(key ?? NO_KEY, listener), [store, key]);
    const getSnapshot = useCallback(() => (key === undefined ? undefined : store.getSnapshot(key)), [store, key]);
    const snapshot = useSyncExternalStore(subscribe, getSnapshot);
    const hasLoader = useSyncExternalStore(store.subscribeLoader, store.hasLoader);
    const clickable = useSyncExternalStore(store.subscribeLoader, store.canClickItems);

    // The loader may mount after the cells (it can sit below the grid), so wait a moment before complaining.
    const [waitedLong, setWaitedLong] = useState(false);
    useEffect(() => {
        if (hasLoader) {
            return undefined;
        }
        const timer = setTimeout(() => setWaitedLong(true), Math.max(0, props.loaderWait));
        return () => clearTimeout(timer);
    }, [hasLoader, props.loaderWait]);

    const missingLoader = !hasLoader && waitedLong;
    const message = noKeyConfigured
        ? "Related List: set the Row object or the Row key."
        : `Related List: no Related List Loader named "${name}" found on this page.`;
    useEffect(() => {
        if (missingLoader || noKeyConfigured) {
            store.warnOnce(noKeyConfigured ? "nokey" : "missing", message);
        }
    }, [missingLoader, noKeyConfigured, store, message]);

    const onItemClick = useCallback((itemId: string) => store.clickItem(itemId), [store]);

    let state: ViewState;
    if (noKeyConfigured || missingLoader) {
        state = { kind: "missing-loader", message };
    } else if (emptyKey) {
        state = { kind: "ready", items: [] };
    } else if (snapshot === undefined || snapshot.status === "loading") {
        state = { kind: "loading" };
    } else {
        state = { kind: "ready", items: snapshot.items };
    }

    return (
        <RelatedListView
            state={state}
            display={props.display}
            separator={props.separator}
            labelStyle={props.labelStyle}
            maxItems={props.maxItems}
            moreText={props.moreText}
            emptyText={props.emptyText?.value}
            ariaLabel={props.ariaLabel?.value}
            className={props.class}
            onItemClick={clickable ? onItemClick : undefined}
        />
    );
}
