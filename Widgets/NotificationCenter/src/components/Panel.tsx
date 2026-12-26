import { CSSProperties, ReactElement, RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Notice, timeText } from "../notifications";
import { Icon } from "./Icon";

export interface PanelProps {
    anchor: RefObject<HTMLButtonElement | null>;
    notices: Notice[];
    header: string;
    position: string;
    width: number;
    maxHeight: number;
    visibleItems: number;
    emptyText: string;
    unreadText: string;
    markAllText: string;
    language?: string;
    onItem: (notice: Notice) => void;
    onMarkAll?: () => void;
    onClose: (returnFocus: boolean) => void;
}

// All sizes are in pixels.
const GAP = 8;
const MIN_WIDTH = 200;
const MIN_SPACE = 240;

export type Placement = Pick<PanelProps, "position" | "width" | "maxHeight">;

/** The place next to the bell. The list opens on the other side when the chosen side is too small. */
export function placeAt(rect: DOMRect, viewWidth: number, viewHeight: number, settings: Placement): CSSProperties {
    const width = Math.min(Math.max(MIN_WIDTH, settings.width), viewWidth - 2 * GAP);
    const wanted = settings.position.endsWith("Left") ? rect.right - width : rect.left;
    const left = Math.max(GAP, Math.min(wanted, viewWidth - width - GAP));
    const below = viewHeight - rect.bottom - 2 * GAP;
    const above = rect.top - 2 * GAP;
    const limit = settings.maxHeight > 0 ? settings.maxHeight : Infinity;
    const enough = Math.min(MIN_SPACE, limit);
    const under = settings.position.startsWith("below")
        ? below >= enough || below >= above
        : above < enough && below > above;
    return under
        ? { left, width, top: rect.bottom + GAP, maxHeight: Math.min(below, limit) }
        : { left, width, bottom: viewHeight - rect.top + GAP, maxHeight: Math.min(above, limit) };
}

/** The height of the first rows, or undefined when all rows fit. Rows differ in height, so they are measured. */
function heightOfRows(list: HTMLElement | null, count: number): number | undefined {
    const last = list?.children[count - 1] as HTMLElement | undefined;
    if (!list || !last || count >= list.children.length) {
        return undefined;
    }
    return last.offsetTop + last.offsetHeight - (list.children[0] as HTMLElement).offsetTop;
}

/** The list. It lives in the body, so scroll areas and layout containers of the page do not cut it off. */
export function Panel(props: PanelProps): ReactElement {
    const { anchor, notices, position, width, maxHeight, visibleItems, onClose } = props;
    const panel = useRef<HTMLDivElement>(null);
    const list = useRef<HTMLUListElement>(null);
    const [listHeight, setListHeight] = useState<number>();
    const [style, setStyle] = useState<CSSProperties>({ visibility: "hidden" });
    const [openedAt] = useState(() => Date.now());

    // Keep the list next to the bell when the page scrolls or changes size.
    useLayoutEffect(() => {
        const place = (): void => {
            if (anchor.current) {
                const { clientWidth } = document.documentElement;
                const rect = anchor.current.getBoundingClientRect();
                setStyle(placeAt(rect, clientWidth, window.innerHeight, { position, width, maxHeight }));
            }
        };
        place();
        window.addEventListener("resize", place);
        window.addEventListener("scroll", place, true);
        return () => {
            window.removeEventListener("resize", place);
            window.removeEventListener("scroll", place, true);
        };
    }, [anchor, position, width, maxHeight]);

    // Again when the width changes, because the text then wraps in another way.
    useLayoutEffect(() => {
        setListHeight(heightOfRows(list.current, visibleItems));
    }, [notices, visibleItems, style.width]);

    // Move the focus into the list once it is visible.
    const placed = style.visibility !== "hidden";
    useEffect(() => {
        if (placed) {
            panel.current?.focus();
        }
    }, [placed]);

    // A click or focus outside the list closes it, and so does Escape.
    useEffect(() => {
        const outside = (target: EventTarget | null): boolean =>
            target instanceof Node && !panel.current?.contains(target) && !anchor.current?.contains(target);
        const onPointer = (event: Event): void => {
            if (outside(event.target)) {
                onClose(false);
            }
        };
        const onKey = (event: KeyboardEvent): void => {
            if (event.key === "Escape") {
                onClose(true);
            }
        };
        document.addEventListener("mousedown", onPointer);
        document.addEventListener("focusin", onPointer);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("mousedown", onPointer);
            document.removeEventListener("focusin", onPointer);
            document.removeEventListener("keydown", onKey);
        };
    }, [anchor, onClose]);

    return createPortal(
        <div
            ref={panel}
            className="mde-notif-panel"
            role="dialog"
            aria-label={props.header}
            tabIndex={-1}
            style={style}
        >
            <div className="mde-notif-head">
                <strong>{props.header}</strong>
                {props.onMarkAll ? (
                    <button type="button" className="mde-notif-link" onClick={props.onMarkAll}>
                        {props.markAllText}
                    </button>
                ) : null}
            </div>
            {notices.length === 0 ? (
                <p className="mde-notif-empty">{props.emptyText}</p>
            ) : (
                <ul ref={list} className="mde-notif-list" style={{ maxHeight: listHeight }}>
                    {notices.map(notice => (
                        <li key={notice.id}>
                            <button
                                type="button"
                                className={`mde-notif-item mde-notif-${notice.kind}${notice.read ? "" : " is-unread"}`}
                                onClick={() => props.onItem(notice)}
                            >
                                <Icon name={notice.kind} />
                                <span className="mde-notif-text">
                                    <span className="mde-notif-title">{notice.title}</span>
                                    {notice.message ? (
                                        <span className="mde-notif-message">{notice.message}</span>
                                    ) : null}
                                    <span className="mde-notif-time">
                                        {timeText(notice.date, openedAt, props.language)}
                                    </span>
                                </span>
                                {notice.read ? null : (
                                    <span className="mde-notif-dot">
                                        <span className="mde-notif-sr">{props.unreadText}</span>
                                    </span>
                                )}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>,
        document.body
    );
}
