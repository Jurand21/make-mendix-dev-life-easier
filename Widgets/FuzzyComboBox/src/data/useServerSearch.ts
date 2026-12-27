import type { ListValue } from "mendix";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    buildLookupFilter,
    buildSearchFilter,
    buildWholeWordFilter,
    filterableAttributes,
    FilterBuilders,
    filterKey,
    SearchableAttribute,
    searchTokens
} from "./buildFilter";

export type LoadingMode = "auto" | "client" | "server";
export type ServerFilterType = "fuzzy" | "contains" | "startsWith" | "none";
export type EffectiveMode = "client" | "server" | "pending";

export interface LookupRequest {
    attributeId: string;
    value: string | { toString(): string };
}

export interface ServerSearchParams {
    builders: FilterBuilders;
    ds: ListValue | undefined;
    /** association and database sources use the datasource; "none" (enumeration) never touches it. */
    kind: "association" | "database" | "none";
    readOnly: boolean;
    loadingMode: LoadingMode;
    maxLoaded: number;
    pageSize: number;
    debounceMs: number;
    tokenLength: number;
    /** Diacritic spelling variants and the zero-result fallback (shorter prefix). Default false. */
    diacriticVariants?: boolean;
    searchAttributes: readonly SearchableAttribute[];
    /** Default "fuzzy". "startsWith" uses the server startsWith for the first word, "none" never searches. */
    filterType?: ServerFilterType;
    /** Database source: the current value has to be looked up while the list is closed. */
    lookup?: LookupRequest;
}

export interface LoadPlan {
    limit: number;
    filter: unknown;
    key: string;
}

export interface PlanInput {
    builders: FilterBuilders;
    kind: "association" | "database";
    readOnly: boolean;
    mode: EffectiveMode;
    open: boolean;
    query: string;
    maxLoaded: number;
    pageSize: number;
    pages: number;
    tokenLength: number;
    diacriticVariants?: boolean;
    /** Use the short fallback prefix (FALLBACK_TOKEN_LENGTH) instead of tokenLength. */
    fallback?: boolean;
    /** Search for the whole words (see `buildWholeWordFilter`) instead of the word prefixes. */
    narrow?: boolean;
    searchAttributes: readonly SearchableAttribute[];
    filterType?: ServerFilterType;
    lookup?: LookupRequest;
}

/** Prefix length per word used for the one-time retry after an empty server result. */
export const FALLBACK_TOKEN_LENGTH = 2;

/** True when a shorter prefix than `tokenLength` exists for the fallback retry (0 = whole word). */
export function canFallback(tokenLength: number): boolean {
    return tokenLength === 0 || tokenLength > FALLBACK_TOKEN_LENGTH;
}

/** Decides which filter and limit the datasource should have. Pure, so it can be unit-tested. */
export function planLoad(input: PlanInput): LoadPlan {
    const { builders, kind, mode, open } = input;
    const maxLoaded = Math.max(1, Math.floor(input.maxLoaded));
    const pageSize = Math.max(1, Math.floor(input.pageSize));
    // Database source with a stored value: the caption of the value has to be looked up, also when read-only.
    if ((input.readOnly || !open) && kind === "database" && input.lookup) {
        return {
            limit: 1,
            filter: buildLookupFilter(builders, input.lookup.attributeId, input.lookup.value),
            key: `lookup|${input.lookup.attributeId}|${String(input.lookup.value)}`
        };
    }
    if (input.readOnly) {
        return { limit: 0, filter: undefined, key: "" };
    }
    if (!open) {
        if (kind === "database") {
            return { limit: 0, filter: undefined, key: "" };
        }
        // Association: the caption of the value comes from the reference. Client mode keeps the list loaded.
        return { limit: mode === "client" ? maxLoaded : 0, filter: undefined, key: "" };
    }
    if (mode !== "server") {
        return { limit: maxLoaded, filter: undefined, key: "" };
    }
    const variants = input.diacriticVariants === true;
    const tokenLength = input.fallback && canFallback(input.tokenLength) ? FALLBACK_TOKEN_LENGTH : input.tokenLength;
    const startsWith = input.filterType === "startsWith";
    const narrow = input.narrow === true && input.filterType !== "none";
    const options = { diacriticVariants: variants, firstTokenStartsWith: startsWith };
    const filter =
        input.filterType === "none"
            ? undefined
            : narrow
            ? buildWholeWordFilter(builders, input.query, input.searchAttributes, options)
            : buildSearchFilter(builders, input.query, input.searchAttributes, tokenLength, options);
    if (filter !== undefined) {
        const tokens = searchTokens(input.query, narrow ? 0 : tokenLength).join(" ");
        const attrs = filterableAttributes(input.searchAttributes)
            .map(a => a.id)
            .join(",");
        return {
            limit: maxLoaded,
            filter,
            key: `search|${attrs}|${tokens}${variants ? "|v" : ""}${startsWith ? "|s" : ""}${narrow ? "|n" : ""}`
        };
    }
    return { limit: pageSize * (1 + input.pages), filter: undefined, key: "" };
}

export interface ServerSearchResult {
    mode: EffectiveMode;
    /** True when options are narrowed on the server (server mode). */
    serverMode: boolean;
    /** Server mode, no search text: options come page by page. */
    paging: boolean;
    /** Server mode with a search text and the server has more candidates than were loaded. */
    moreResults: boolean;
    loading: boolean;
    onOpenChange: (open: boolean) => void;
    onQueryChange: (query: string) => void;
    loadMore: () => void;
}

let warned = false;
/** Test helper. */
export function resetServerSearchWarning(): void {
    warned = false;
}

export function useServerSearch(params: ServerSearchParams): ServerSearchResult {
    const { ds, kind, readOnly, loadingMode, pageSize, debounceMs, tokenLength, searchAttributes } = params;
    const diacriticVariants = params.diacriticVariants === true;
    const filterType = params.filterType ?? "fuzzy";
    const maxLoaded = Math.max(1, Math.floor(params.maxLoaded));
    const enabled = kind !== "none" && ds !== undefined;
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [appliedQuery, setAppliedQuery] = useState("");
    const [decision, setDecision] = useState<"client" | "server" | undefined>(undefined);
    const [paging, setPaging] = useState<{ scope: string; pages: number }>({ scope: "", pages: 0 });
    const appliedKey = useRef("");
    const warnedRef = useRef(false);

    const usable = useMemo(() => filterableAttributes(searchAttributes), [searchAttributes]);
    // Filter type "none" never searches on the server, so it needs no search attribute (paging still works).
    const noFilterable = filterType !== "none" && usable.length === 0;

    let mode: EffectiveMode;
    if (loadingMode === "client" || noFilterable) {
        mode = "client";
    } else if (loadingMode === "server") {
        mode = "server";
    } else {
        mode = decision ?? "pending";
    }

    useEffect(() => {
        const matters = loadingMode === "server" || (open && ds?.hasMoreItems === true);
        if (enabled && loadingMode !== "client" && noFilterable && matters && !warned && !warnedRef.current) {
            warned = true;
            warnedRef.current = true;
            console.warn(
                "Enhanced Combo Box: no filterable search attribute is configured, falling back to client mode."
            );
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [enabled, loadingMode, noFilterable, open, ds?.hasMoreItems]);

    // Debounced server query. An empty query (also when the list closes) applies at once.
    if ((query.trim() === "" || debounceMs <= 0) && appliedQuery !== query) {
        setAppliedQuery(query);
    }
    useEffect(() => {
        if (debounceMs <= 0 || query.trim() === "") {
            return;
        }
        const timer = setTimeout(() => setAppliedQuery(query), debounceMs);
        return () => clearTimeout(timer);
    }, [query, debounceMs]);

    const effectiveQuery = open ? appliedQuery : "";
    const scope = `${open ? "open" : "closed"}|${mode}|${searchTokens(effectiveQuery, tokenLength).join(" ")}`;
    const pages = paging.scope === scope ? paging.pages : 0;

    // Zero-result fallback: when the server finds nothing for a query, retry once with a shorter prefix. The
    // marker holds the query tokens it was started for, so a changed query resets it by itself.
    const queryKey = searchTokens(effectiveQuery, tokenLength).join(" ");
    const [fallbackFor, setFallbackFor] = useState("");
    const fallback = diacriticVariants && queryKey !== "" && fallbackFor === queryKey;
    if (
        diacriticVariants &&
        !fallback &&
        queryKey !== "" &&
        mode === "server" &&
        open &&
        !readOnly &&
        canFallback(tokenLength) &&
        ds &&
        ds.status === "available" &&
        ds.items !== undefined &&
        ds.items.length === 0 &&
        filterKey(ds.filter) ===
            filterKey(
                buildSearchFilter(params.builders, effectiveQuery, searchAttributes, tokenLength, {
                    diacriticVariants: true,
                    firstTokenStartsWith: filterType === "startsWith"
                })
            )
    ) {
        setFallbackFor(queryKey);
    }

    // Too many matches: the word prefixes find more rows than Max loaded options, so a good match can be missing.
    // The search is then repeated with the whole words. When that finds nothing (a typo after the prefix), the
    // widget goes back to the prefix search, which keeps the typo tolerance.
    const options = { diacriticVariants, firstTokenStartsWith: filterType === "startsWith" };
    const fullKey = searchTokens(effectiveQuery, 0).join(" ");
    const [tooManyFor, setTooManyFor] = useState("");
    const [narrowFailedFor, setNarrowFailedFor] = useState("");
    const searching = mode === "server" && open && !readOnly && queryKey !== "" && filterType !== "none";
    const answered = searching && ds !== undefined && ds.status === "available" && ds.items !== undefined;
    const narrow =
        searching &&
        tooManyFor === queryKey &&
        fullKey !== queryKey &&
        // Typing more letters after a whole word that was not found cannot find it either.
        (narrowFailedFor === "" || !fullKey.startsWith(narrowFailedFor));
    if (
        answered &&
        !fallback &&
        tooManyFor !== queryKey &&
        ds.hasMoreItems === true &&
        filterKey(ds.filter) ===
            filterKey(buildSearchFilter(params.builders, effectiveQuery, searchAttributes, tokenLength, options))
    ) {
        setTooManyFor(queryKey);
    }
    if (
        answered &&
        narrow &&
        ds.items?.length === 0 &&
        filterKey(ds.filter) ===
            filterKey(buildWholeWordFilter(params.builders, effectiveQuery, searchAttributes, options))
    ) {
        setNarrowFailedFor(fullKey);
    }

    if (paging.scope !== scope) {
        setPaging({ scope, pages: 0 });
    }

    const plan =
        kind === "none" || !ds
            ? undefined
            : planLoad({
                  builders: params.builders,
                  kind,
                  readOnly,
                  mode,
                  open,
                  query: effectiveQuery,
                  maxLoaded,
                  pageSize,
                  pages,
                  tokenLength,
                  diacriticVariants,
                  fallback,
                  narrow,
                  searchAttributes,
                  filterType,
                  lookup: params.lookup
              });
    useEffect(() => {
        if (!plan || !ds) {
            return;
        }
        // The filter first: a changed filter always comes with its own limit. Compare the plan key (not the
        // filter object, which is new every time) and only touch the datasource when something changed.
        const hasFilter = filterKey(ds.filter) !== "";
        if (plan.key !== appliedKey.current || (plan.key === "" && hasFilter)) {
            appliedKey.current = plan.key;
            if (plan.key !== "" || hasFilter) {
                ds.setFilter(plan.filter as Parameters<ListValue["setFilter"]>[0]);
            }
        }
        if (plan.limit !== ds.limit) {
            ds.setLimit(plan.limit);
        }
    });

    // Auto mode: decide once, after the first full load (no filter, limit = maxLoaded).
    if (
        loadingMode === "auto" &&
        decision === undefined &&
        enabled &&
        ds &&
        open &&
        !readOnly &&
        ds.status === "available" &&
        ds.limit === maxLoaded &&
        filterKey(ds.filter) === "" &&
        ds.hasMoreItems !== undefined
    ) {
        setDecision(ds.hasMoreItems ? "server" : "client");
    }

    const onOpenChange = useCallback((value: boolean): void => {
        setOpen(value);
        if (!value) {
            setQuery("");
        }
    }, []);
    const onQueryChange = useCallback((value: string): void => setQuery(value), []);

    const hasMore = ds?.hasMoreItems === true;
    const status = ds?.status;
    const hasQuery = searchTokens(effectiveQuery, tokenLength).length > 0 && !noFilterable;
    const browsing = mode === "server" && open && !hasQuery;
    // A server search is on its way but the datasource does not load yet: the user is still inside the search
    // delay, or the datasource does not have the new filter yet (it is set right after this render). Without
    // this the list shows "No results" for a moment.
    const searchedPart = (text: string): string => {
        const prefixes = searchTokens(text, tokenLength).join(" ");
        return tooManyFor === prefixes ? searchTokens(text, 0).join(" ") : prefixes;
    };
    const waiting =
        mode === "server" &&
        open &&
        !readOnly &&
        plan !== undefined &&
        ds !== undefined &&
        (filterKey(ds.filter) !== filterKey(plan.filter) ||
            (filterType !== "none" && !noFilterable && searchedPart(query) !== searchedPart(appliedQuery)));
    const loadMore = useCallback((): void => {
        if (browsing && hasMore && status !== "loading") {
            setPaging({ scope, pages: pages + 1 });
        }
    }, [browsing, hasMore, status, scope, pages]);

    return {
        mode,
        serverMode: mode === "server",
        paging: browsing,
        moreResults: mode === "server" && open && hasQuery && hasMore && status !== "loading",
        loading: enabled && (status === "loading" || waiting),
        onOpenChange,
        onQueryChange,
        loadMore
    };
}
