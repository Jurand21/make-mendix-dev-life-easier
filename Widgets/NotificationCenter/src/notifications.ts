import type { ObjectItem } from "mendix";
import type { NotificationCenterContainerProps } from "../typings/NotificationCenterProps";

export type Kind = "info" | "success" | "warning" | "error";

/** One notification in a simple form, so the components do not need the Mendix API. */
export interface Notice {
    id: string;
    title: string;
    message: string;
    kind: Kind;
    read: boolean;
    date?: Date;
    item?: ObjectItem;
}

export const MIN_REFRESH_SECONDS = 5;

/** Unknown or empty types count as "info". */
export function toKind(value: unknown): Kind {
    const text = String(value ?? "").toLowerCase();
    return text === "success" || text === "warning" || text === "error" ? text : "info";
}

type Source = Pick<
    NotificationCenterContainerProps,
    "titleAttribute" | "messageAttribute" | "typeAttribute" | "readAttribute" | "dateAttribute"
>;

/** The loaded notifications, newest first. */
export function toNotices(items: ObjectItem[], source: Source): Notice[] {
    return items
        .map(item => ({
            id: String(item.id),
            title: source.titleAttribute.get(item).value ?? "",
            message: source.messageAttribute?.get(item).value ?? "",
            kind: toKind(source.typeAttribute?.get(item).value),
            read: source.readAttribute.get(item).value === true,
            date: source.dateAttribute.get(item).value,
            item
        }))
        .sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0));
}

/** The text of the badge. When every loaded notification is unread and there are more, the real count is higher. */
export function badgeText(notices: Notice[], hasMore: boolean): string {
    const unread = notices.filter(n => !n.read).length;
    if (unread === 0) {
        return "";
    }
    if (unread > 99) {
        return "99+";
    }
    return hasMore && unread === notices.length ? `${unread}+` : String(unread);
}

// Units with their length in seconds, the largest first.
const UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60]
];

/** "5 minutes ago" in the language of the page; a plain date after a week. */
export function timeText(date: Date | undefined, now: number, language: string | undefined): string {
    if (!date) {
        return "";
    }
    const seconds = Math.min(0, Math.round((date.getTime() - now) / 1000));
    if (seconds < -7 * 86400) {
        return date.toLocaleDateString(language);
    }
    const format = new Intl.RelativeTimeFormat(language, { numeric: "auto" });
    const [unit, size] = UNITS.find(([, s]) => -seconds >= s) ?? ["second", 1];
    // Under a minute the exact number is noise: "now".
    return unit === "second" ? format.format(0, "second") : format.format(Math.trunc(seconds / size), unit);
}

interface Known {
    seen: Set<string>;
    /** The newest date that was loaded so far (milliseconds). */
    newest: number;
    /** The last load did not hold every notification (Maximum notifications). */
    hadMore: boolean;
}

/** Known notifications per widget. Outside React, so opening another page does not repeat the pop-ups. */
const known = new Map<string, Known>();

/**
 * Returns the unread notifications that were not there before. The first load only fills the list.
 *
 * Only a part is loaded when there are more than Maximum notifications (`hasMore`). When the user reads or
 * deletes one, an older notification moves into the loaded part. It was not seen before, but it is not new:
 * after a partial load, a notification counts as new only when its date is later than every date seen so far.
 */
export function takeNew(key: string, notices: Notice[], max: number, hasMore = false): Notice[] {
    const newest = notices.reduce((latest, n) => Math.max(latest, n.date?.getTime() ?? -Infinity), -Infinity);
    const state = known.get(key);
    if (!state) {
        known.set(key, { seen: new Set(notices.map(n => n.id)), newest, hadMore: hasMore });
        return [];
    }
    const isNew = (n: Notice): boolean => !state.hadMore || n.date === undefined || n.date.getTime() > state.newest;
    const fresh = notices.filter(n => !state.seen.has(n.id) && !n.read && isNew(n));
    notices.forEach(n => state.seen.add(n.id));
    state.newest = Math.max(state.newest, newest);
    state.hadMore = hasMore;
    return fresh.slice(0, max);
}

/** Test helper. */
export function forgetKnown(): void {
    known.clear();
}
