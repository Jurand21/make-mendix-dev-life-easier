import type { NotificationCenterPreviewProps } from "../typings/NotificationCenterProps";

type Property = { key: string; caption: string; description?: string };
type PropertyGroup = { caption: string; propertyGroups?: PropertyGroup[]; properties?: Property[] };
export type Properties = PropertyGroup[];
export type Problem = { property?: string; severity?: "error" | "warning" | "deprecation"; message: string };

/** Removes the properties with these keys from the dialog, also in nested groups. */
function hide(groups: Properties, keys: string[]): void {
    for (const group of groups) {
        group.properties = group.properties?.filter(p => !keys.includes(p.key));
        hide(group.propertyGroups ?? [], keys);
    }
}

/** Hides the pop-up settings when pop-ups are off. */
export function getProperties(values: NotificationCenterPreviewProps, defaultProperties: Properties): Properties {
    if (!values.showToasts) {
        hide(defaultProperties, ["toastPosition", "toastOffset", "maxToasts", "toastSeconds"]);
    }
    return defaultProperties;
}

/** Finds wrong settings. Studio Pro shows them in the Errors pane. */
export function check(values: NotificationCenterPreviewProps): Problem[] {
    const problems: Problem[] = [];
    const refresh = values.refreshSeconds ?? 0;
    if (refresh < 0) {
        problems.push({ property: "refreshSeconds", message: "Refresh every (seconds) cannot be negative." });
    } else if (refresh > 0 && refresh < 5) {
        problems.push({
            property: "refreshSeconds",
            severity: "warning",
            message: "The shortest interval is 5 seconds. The widget uses 5."
        });
    }
    if ((values.maxItems ?? 1) < 1) {
        problems.push({ property: "maxItems", message: "Maximum notifications must be 1 or more." });
    }
    if ((values.visibleItems ?? 0) < 0) {
        problems.push({ property: "visibleItems", message: "Visible notifications cannot be negative." });
    } else if ((values.visibleItems ?? 0) > (values.maxItems ?? Infinity)) {
        problems.push({
            property: "visibleItems",
            severity: "warning",
            message: "Visible notifications is higher than Maximum notifications, so the list never gets that long."
        });
    }
    if ((values.listWidth ?? 360) < 200) {
        problems.push({ property: "listWidth", message: "Width (pixels) must be 200 or more." });
    }
    if ((values.listMaxHeight ?? 0) < 0) {
        problems.push({ property: "listMaxHeight", message: "Maximum height (pixels) cannot be negative." });
    }
    if ((values.toastOffset ?? 0) < 0) {
        problems.push({ property: "toastOffset", message: "Distance from top or bottom cannot be negative." });
    }
    if ((values.maxToasts ?? 1) < 1) {
        problems.push({ property: "maxToasts", message: "Maximum pop-ups must be 1 or more." });
    }
    if ((values.toastSeconds ?? 0) < 0) {
        problems.push({ property: "toastSeconds", message: "Hide after (seconds) cannot be negative." });
    }
    if (!values.onItemClick) {
        problems.push({
            property: "onItemClick",
            severity: "warning",
            message: "Set On notification click to a microflow that marks the notification as read."
        });
    }
    return problems;
}
