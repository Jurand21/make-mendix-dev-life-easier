import { ReactElement, useCallback, useEffect, useMemo, useRef, useState } from "react";
import classNames from "classnames";
import type { ObjectItem } from "mendix";
import type { NotificationCenterContainerProps } from "../typings/NotificationCenterProps";
import { Bell } from "./components/Bell";
import { Panel } from "./components/Panel";
import { Toasts } from "./components/Toasts";
import { usePolling } from "./components/usePolling";
import { badgeText, Notice, takeNew, toNotices } from "./notifications";
import "./ui/NotificationCenter.scss";

/** The widget: a bell with a badge, a list that opens on click, and pop-ups for new notifications. */
export function NotificationCenter(props: NotificationCenterContainerProps): ReactElement {
    const { notifications, titleAttribute, messageAttribute, typeAttribute, readAttribute, dateAttribute } = props;
    const [open, setOpen] = useState(false);
    const [toasts, setToasts] = useState<Notice[]>([]);
    const bell = useRef<HTMLButtonElement>(null);

    // Unread first, then the newest: with a limit the unread ones must be in the loaded part.
    const readId = readAttribute.sortable ? readAttribute.id : undefined;
    const dateId = dateAttribute.sortable ? dateAttribute.id : undefined;
    const limit = Math.max(1, props.maxItems);
    const maxToasts = Math.max(1, props.maxToasts);
    useEffect(() => {
        notifications.setLimit(limit);
        if (readId && dateId) {
            notifications.setSortOrder([
                [readId, "asc"],
                [dateId, "desc"]
            ]);
        }
        // Only when the settings change: the list value is a new object after every load.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [limit, readId, dateId]);

    // During a reload the last list stays on the screen.
    const { status, items, hasMoreItems } = notifications;
    const [loaded, setLoaded] = useState<{ items?: ObjectItem[]; hasMore: boolean }>({ hasMore: false });
    const hasMore = hasMoreItems === true;
    if (status === "available" && items && (items !== loaded.items || hasMore !== loaded.hasMore)) {
        setLoaded({ items, hasMore });
    }
    const notices = useMemo(
        () =>
            toNotices(loaded.items ?? [], {
                titleAttribute,
                messageAttribute,
                typeAttribute,
                readAttribute,
                dateAttribute
            }),
        [loaded.items, titleAttribute, messageAttribute, typeAttribute, readAttribute, dateAttribute]
    );

    // Show a pop-up for every notification that is new since the last load.
    useEffect(() => {
        if (status !== "available" || !loaded.items) {
            return;
        }
        const fresh = takeNew(props.name, notices, maxToasts, loaded.hasMore);
        if (fresh.length > 0 && props.showToasts) {
            // Arrived data is an event from outside: takeNew returns every notification once, so this cannot loop.
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setToasts(old => [...old, ...fresh.reverse()].slice(-maxToasts));
        }
    }, [status, loaded.items, loaded.hasMore, notices, props.name, props.showToasts, maxToasts]);

    // Ask the server for new data, but not while the last request is still running.
    usePolling(props.refreshSeconds, () => {
        if (notifications.status !== "loading") {
            notifications.reload();
        }
    });

    const closePanel = useCallback((returnFocus: boolean) => {
        setOpen(false);
        if (returnFocus) {
            bell.current?.focus();
        }
    }, []);
    const closeToast = (id: string): void => setToasts(old => old.filter(t => t.id !== id));

    // A click in the list or on a pop-up runs the action of that notification.
    const onItem = (notice: Notice): void => {
        closeToast(notice.id);
        const action = notice.item && props.onItemClick?.get(notice.item);
        if (action?.canExecute && !action.isExecuting) {
            action.execute();
        }
        if (props.closeOnClick) {
            closePanel(true);
        }
    };

    const badge = badgeText(notices, loaded.hasMore);
    const header = props.headerText?.value ?? "";
    const unreadText = props.unreadText?.value ?? "";
    const markAll = props.onMarkAllRead;

    return (
        <div className={classNames("mde-notif", props.class)} style={props.style}>
            <Bell
                buttonRef={bell}
                badge={badge}
                label={badge ? `${header}, ${unreadText}: ${badge}` : header}
                open={open}
                tabIndex={props.tabIndex}
                onClick={() => setOpen(!open)}
            />
            {open ? (
                <Panel
                    anchor={bell}
                    notices={notices}
                    header={header}
                    position={props.listPosition}
                    width={props.listWidth}
                    maxHeight={props.listMaxHeight}
                    visibleItems={props.visibleItems}
                    emptyText={loaded.items ? props.emptyText?.value ?? "" : ""}
                    unreadText={unreadText}
                    markAllText={props.markAllText?.value ?? ""}
                    language={document.documentElement.lang || undefined}
                    onItem={onItem}
                    onMarkAll={badge && markAll?.canExecute ? () => markAll.execute() : undefined}
                    onClose={closePanel}
                />
            ) : null}
            {props.showToasts ? (
                <Toasts
                    toasts={toasts}
                    position={props.toastPosition}
                    offset={props.toastOffset}
                    seconds={props.toastSeconds}
                    closeText={props.closeText?.value ?? ""}
                    onItem={onItem}
                    onClose={closeToast}
                />
            ) : null}
        </div>
    );
}
