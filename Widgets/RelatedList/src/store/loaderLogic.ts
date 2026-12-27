import type { ObjectItem } from "mendix";
import type * as Builders from "mendix/filters/builders";
import type { FilterCondition } from "mendix/filters";
import type { RelatedItem } from "./relatedStore";

/** The filter builders the loader needs. The widget passes the real ones, tests and the demo pass fakes. */
export type FilterBuilders = Pick<
    typeof Builders,
    "attribute" | "association" | "literal" | "equals" | "contains" | "or"
>;

export type ParentLink =
    | { mode: "association"; id: string; kind: "Reference" | "ReferenceSet" }
    | { mode: "attribute"; id: string; numeric: boolean };

/** Sorted, unique keys: the same set of rows always gives the same list. */
export function normalizeKeys(keys: Iterable<string>): string[] {
    return Array.from(new Set(keys)).sort();
}

/**
 * One data source filter for all keys: `or(term1, term2, ...)`. `or` needs two or more arguments, so one key gives the
 * term itself and no key gives `undefined`.
 */
export function buildKeyFilter(
    b: FilterBuilders,
    link: ParentLink,
    keys: readonly string[],
    toNumber: (key: string) => unknown,
    itemFor: (key: string) => ObjectItem | undefined = key => ({ id: key } as ObjectItem)
): FilterCondition | undefined {
    const terms: FilterCondition[] = [];
    for (const key of normalizeKeys(keys)) {
        const term = keyTerm(b, link, key, toNumber, itemFor);
        if (term) {
            terms.push(term);
        }
    }
    if (terms.length === 0) {
        return undefined;
    }
    return terms.length === 1 ? terms[0] : b.or(...terms);
}

/**
 * The filter term of one key. An association term needs the real row object: Mendix only accepts an ObjectItem
 * that came from the client (it carries hidden entity information), so a key without its object gives no term.
 */
function keyTerm(
    b: FilterBuilders,
    link: ParentLink,
    key: string,
    toNumber: (key: string) => unknown,
    itemFor: (key: string) => ObjectItem | undefined
): FilterCondition | undefined {
    {
        if (link.mode === "association") {
            const item = itemFor(key);
            if (!item) {
                return undefined;
            }
            const reference = b.literal(item);
            return link.kind === "ReferenceSet"
                ? b.contains(b.association(link.id as never), reference)
                : b.equals(b.association(link.id as never), reference);
        }
        if (!link.numeric) {
            return b.equals(b.attribute(link.id as never), b.literal(key));
        }
        let number: unknown;
        try {
            number = toNumber(key);
        } catch {
            // A row key that is not a number cannot match a numeric attribute: this row has no related objects.
            return undefined;
        }
        return b.equals(b.attribute(link.id as never), b.literal(number as never));
    }
}

/** Structural comparison of two filter trees (they are plain objects). */
export function sameFilter(a: unknown, b: unknown): boolean {
    try {
        return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
    } catch {
        return false;
    }
}

export interface ChildRead {
    /** The ids of the parents this child belongs to, or undefined while that is still loading. */
    parents: string[] | undefined;
    /** The caption, or undefined while it is still loading. */
    caption: string | undefined;
    id: string;
}

/**
 * Groups children by parent key. A child of a many-to-many relation sits in the group of every parent it belongs
 * to. With `only` set, groups of other parents are dropped. Returns undefined while a value is still loading.
 * A child with an empty caption is left out: it would show as an empty label or as a separator with nothing after it.
 */
export function groupChildren(
    reads: readonly ChildRead[],
    only: ReadonlySet<string> | undefined
): Map<string, RelatedItem[]> | undefined {
    const groups = new Map<string, RelatedItem[]>();
    for (const read of reads) {
        if (read.parents === undefined || read.caption === undefined) {
            return undefined;
        }
        if (read.caption.trim() === "") {
            continue;
        }
        for (const parent of read.parents) {
            if (only && !only.has(parent)) {
                continue;
            }
            const list = groups.get(parent) ?? [];
            if (!list.some(entry => entry.id === read.id)) {
                list.push({ id: read.id, caption: read.caption });
            }
            groups.set(parent, list);
        }
    }
    return groups;
}
