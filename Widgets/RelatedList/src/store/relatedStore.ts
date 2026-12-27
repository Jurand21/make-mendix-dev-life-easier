/**
 * The client side store that connects one Related List Loader with the Related List widgets of a page.
 *
 * The loader and the cells are different widgets, and Mendix loads every widget as its own bundle, so every bundle
 * has its own copy of this module. The registry therefore lives on `globalThis` under a `Symbol.for` key: all copies
 * find the same stores.
 */

export interface RelatedItem {
    /** Id of the related object, used to run the item click action. */
    id: string;
    caption: string;
}

export type CellSnapshot =
    | { readonly status: "loading" }
    | { readonly status: "ready"; readonly items: readonly RelatedItem[] };

const LOADING: CellSnapshot = Object.freeze({ status: "loading" as const });
const EMPTY: CellSnapshot = Object.freeze({
    status: "ready" as const,
    items: Object.freeze([]) as readonly RelatedItem[]
});

export interface StoreStats {
    /** Times the loader asked the data source for new data (one per grid page). */
    requests: number;
    /** Times data was published to the cells. */
    publishes: number;
    /** True when the last load hit the maximum number of objects. */
    truncated: boolean;
}

/** The data of one loader. Two loaders with one name (a page and a pop-up) each keep their own part. */
interface LoaderData {
    data: Map<string, CellSnapshot>;
    complete: boolean;
    itemClick?: (itemId: string) => void;
}

/** Used when a caller names no loader. */
const SHARED_LOADER = {};

function hasItem(data: ReadonlyMap<string, CellSnapshot>, itemId: string): boolean {
    return Array.from(data.values()).some(
        snapshot => snapshot.status === "ready" && snapshot.items.some(item => item.id === itemId)
    );
}

const REGISTRY_KEY = Symbol.for("mxdevease.relatedlist.registry");
const REGISTRY_VERSION = 1;

interface Registry {
    version: number;
    stores: Map<string, RelatedStore>;
}

function sameItems(a: readonly RelatedItem[], b: readonly RelatedItem[]): boolean {
    return a.length === b.length && a.every((item, i) => item.id === b[i].id && item.caption === b[i].caption);
}

export class RelatedStore {
    readonly stats: StoreStats = { requests: 0, publishes: 0, truncated: false };

    private readonly mounted = new Map<string, number>();
    private readonly parts = new Map<object, LoaderData>();
    private readonly cellListeners = new Map<string, Set<() => void>>();
    private readonly keyListeners = new Set<() => void>();
    private readonly loaderListeners = new Set<() => void>();
    private readonly warned = new Set<string>();
    private loaders = 0;
    private keysNotifyScheduled = false;
    private loaderVersion = 0;

    constructor(public readonly name: string) {}

    // ---- cells ------------------------------------------------------------------------------------------------

    /** A cell with this row key appeared. Returns the function that removes it again. */
    registerRow = (key: string): (() => void) => {
        this.mounted.set(key, (this.mounted.get(key) ?? 0) + 1);
        this.scheduleKeysNotify();
        let done = false;
        return () => {
            if (done) {
                return;
            }
            done = true;
            const count = (this.mounted.get(key) ?? 1) - 1;
            if (count <= 0) {
                this.mounted.delete(key);
            } else {
                this.mounted.set(key, count);
            }
            this.scheduleKeysNotify();
        };
    };

    subscribe(key: string, listener: () => void): () => void {
        let set = this.cellListeners.get(key);
        if (!set) {
            set = new Set();
            this.cellListeners.set(key, set);
        }
        set.add(listener);
        return () => {
            set.delete(listener);
            if (set.size === 0 && this.cellListeners.get(key) === set) {
                this.cellListeners.delete(key);
            }
        };
    }

    /**
     * The snapshot object stays the same until the group of this key really changes. With more than one loader the
     * first one that has items for the key wins; a loader that knows the key but has no items gives the empty list.
     */
    getSnapshot(key: string): CellSnapshot {
        let known = false;
        for (const part of this.parts.values()) {
            const snapshot = part.data.get(key);
            if (snapshot && snapshot.status === "ready" && snapshot.items.length > 0) {
                return snapshot;
            }
            known = known || snapshot !== undefined || part.complete;
        }
        return known ? EMPTY : LOADING;
    }

    // ---- loader side ------------------------------------------------------------------------------------------

    /** The keys of the cells that are mounted right now, sorted. */
    mountedKeys(): string[] {
        return Array.from(this.mounted.keys()).sort();
    }

    /** True when this loader already has the data of this key (or has the data of every key). */
    isLoaded(key: string, loader: object = SHARED_LOADER): boolean {
        const part = this.parts.get(loader);
        return part !== undefined && (part.complete || part.data.has(key));
    }

    /** The loader listens here. One call per burst of mounts and unmounts. */
    subscribeKeys = (listener: () => void): (() => void) => {
        this.keyListeners.add(listener);
        return () => {
            this.keyListeners.delete(listener);
        };
    };

    /**
     * Gives the cells their data. `requestedKeys` are the keys the data was loaded for; keys without children get an
     * empty list. With `complete` the data source was not filtered, so every key (also later ones) is known.
     * `loader` says whose data it is: a publish only replaces the data of the same loader.
     */
    publish(
        groups: ReadonlyMap<string, readonly RelatedItem[]>,
        requestedKeys: readonly string[],
        complete = false,
        loader: object = SHARED_LOADER
    ): void {
        const part = this.part(loader);
        const next = new Map<string, CellSnapshot>();
        const keys = new Set<string>(requestedKeys);
        if (complete) {
            groups.forEach((_, key) => keys.add(key));
            this.mounted.forEach((_, key) => keys.add(key));
        }
        keys.forEach(key => {
            const items = groups.get(key) ?? [];
            const previous = part.data.get(key);
            if (previous && previous.status === "ready" && sameItems(previous.items, items)) {
                next.set(key, previous);
            } else if (items.length === 0) {
                next.set(key, EMPTY);
            } else {
                next.set(key, Object.freeze({ status: "ready" as const, items: Object.freeze(items.slice()) }));
            }
        });
        this.stats.publishes++;
        this.changeData(() => {
            part.data = next;
            part.complete = complete;
        });
    }

    /** The loader mounted. Returns the function that detaches it again and puts its cells back to loading. */
    attachLoader = (loader: object = SHARED_LOADER): (() => void) => {
        this.loaders++;
        if (this.loaders === 1) {
            // A new page visit: the status line counts the requests of this visit only.
            this.stats.requests = 0;
            this.stats.publishes = 0;
            this.stats.truncated = false;
        }
        if (this.loaders > 1) {
            this.warnOnce(
                "duplicate",
                `Related List: more than one Related List Loader uses the name "${this.name}". Give every loader its own name.`
            );
        }
        this.bumpLoader();
        let done = false;
        return () => {
            if (done) {
                return;
            }
            done = true;
            this.loaders--;
            if (this.loaders <= 0) {
                this.loaders = 0;
                this.changeData(() => this.parts.clear());
            } else if (loader !== SHARED_LOADER) {
                // Another loader with the same name stays (a page behind a pop-up): only the data of this one goes.
                this.changeData(() => this.parts.delete(loader));
            }
            this.bumpLoader();
        };
    };

    /** The loader asked the data source for new data. */
    recordRequest(): void {
        this.stats.requests++;
    }

    setTruncated(truncated: boolean): void {
        this.stats.truncated = truncated;
    }

    setItemClick(handler: ((itemId: string) => void) | undefined, loader: object = SHARED_LOADER): void {
        if (this.parts.get(loader)?.itemClick === handler) {
            return;
        }
        const part = this.part(loader);
        const wasEnabled = this.canClickItems();
        part.itemClick = handler;
        if (wasEnabled !== this.canClickItems()) {
            this.bumpLoader();
        }
    }

    // ---- state shared with the cells -------------------------------------------------------------------------

    hasLoader = (): boolean => this.loaders > 0;

    canClickItems = (): boolean => Array.from(this.parts.values()).some(part => part.itemClick !== undefined);

    /**
     * Runs the action of ONE loader that has the object. When a page and a pop-up both have it, the newest loader
     * wins: that is the pop-up, and the user cannot click the page behind it.
     */
    clickItem(itemId: string): void {
        const owner = Array.from(this.parts.values())
            .reverse()
            .find(part => part.itemClick && hasItem(part.data, itemId));
        owner?.itemClick?.(itemId);
    }

    /** Subscribes to loader presence changes. */
    subscribeLoader = (listener: () => void): (() => void) => {
        this.loaderListeners.add(listener);
        return () => {
            this.loaderListeners.delete(listener);
        };
    };

    /** Increases when the loader appears, disappears or changes its click support (a snapshot for React). */
    getLoaderVersion = (): number => this.loaderVersion;

    /** Logs a warning once per store and topic. Returns true when it was logged now. */
    warnOnce(topic: string, message: string): boolean {
        if (this.warned.has(topic)) {
            return false;
        }
        this.warned.add(topic);
        // eslint-disable-next-line no-console
        console.warn(message);
        return true;
    }

    // ---- internals -------------------------------------------------------------------------------------------

    private part(loader: object): LoaderData {
        let part = this.parts.get(loader);
        if (!part) {
            part = { data: new Map(), complete: false };
            this.parts.set(loader, part);
        }
        return part;
    }

    /** Changes the data and tells the cells whose snapshot is different afterwards. */
    private changeData(change: () => void): void {
        const before = new Map<string, CellSnapshot>();
        this.cellListeners.forEach((_, key) => before.set(key, this.getSnapshot(key)));
        change();
        before.forEach((snapshot, key) => {
            if (this.getSnapshot(key) !== snapshot) {
                this.cellListeners.get(key)?.forEach(listener => listener());
            }
        });
    }

    private bumpLoader(): void {
        this.loaderVersion++;
        this.loaderListeners.forEach(listener => listener());
    }

    private scheduleKeysNotify(): void {
        if (this.keysNotifyScheduled) {
            return;
        }
        this.keysNotifyScheduled = true;
        queueMicrotask(() => {
            this.keysNotifyScheduled = false;
            this.keyListeners.forEach(listener => listener());
        });
    }
}

/** The store of a loader name, created on first use. Shared by all bundles of the page. */
export function getStore(name: string): RelatedStore {
    // eslint-disable-next-line no-undef
    const holder = globalThis as unknown as Record<symbol, Registry | undefined>;
    let registry = holder[REGISTRY_KEY];
    if (!registry) {
        registry = { version: REGISTRY_VERSION, stores: new Map() };
        holder[REGISTRY_KEY] = registry;
    } else if (registry.version !== REGISTRY_VERSION) {
        // eslint-disable-next-line no-console
        console.warn("Related List: two incompatible versions of the widget are on this page.");
    }
    let store = registry.stores.get(name);
    if (!store) {
        store = new RelatedStore(name);
        registry.stores.set(name, store);
    }
    return store;
}
