import type { ReactNode } from "react";

/** Value types a static option can hold (the attribute types of the "static values attribute" property). */
export type StaticValue = string | boolean | Date | { toString(): string };

/**
 * Comparable key of a static value, with a type prefix so a String "1" and the number 1 never collide.
 * Dates use their time stamp (a Date's string form drops the milliseconds), Big numbers use `toString()`, which
 * normalises the number ("1.0" and "1" are the same key). `undefined` and `null` have no key.
 */
export function staticKey(value: unknown): string | undefined {
    if (value === undefined || value === null) {
        return undefined;
    }
    if (value instanceof Date) {
        return `d:${value.getTime()}`;
    }
    if (typeof value === "boolean") {
        return `b:${value}`;
    }
    if (typeof value === "string") {
        return `s:${value}`;
    }
    return `n:${String(value)}`;
}

export interface StaticRowInput {
    value: unknown;
    caption: string;
    content?: ReactNode;
}

export interface StaticOption {
    /** Stable id: derived from the value (`static:<key>`), not from the position in the list. */
    id: string;
    key: string;
    value: StaticValue;
    caption: string;
    content?: ReactNode;
}

/**
 * Turns the configured rows into options. Rows without a value are left out (they can not be written to the
 * attribute). Ids come from the value, so they survive reordering and edits of other rows. Only a value that is
 * configured twice gets a `#2`, `#3`, ... suffix on its later rows (the suffix then depends on the order).
 */
export function buildStaticOptions(rows: readonly StaticRowInput[]): StaticOption[] {
    const seen = new Map<string, number>();
    const result: StaticOption[] = [];
    for (const row of rows) {
        const key = staticKey(row.value);
        if (key === undefined) {
            continue;
        }
        const n = (seen.get(key) ?? 0) + 1;
        seen.set(key, n);
        result.push({
            id: n === 1 ? `static:${key}` : `static:${key}#${n}`,
            key,
            value: row.value as StaticValue,
            caption: row.caption,
            content: row.content
        });
    }
    return result;
}

/** The id of the option that holds `value` (the first one when a value is configured twice). */
export function staticSelectedId(options: readonly StaticOption[], value: unknown): string | undefined {
    const key = staticKey(value);
    return key === undefined ? undefined : options.find(o => o.key === key)?.id;
}
