import { ReactElement, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Notice } from "../notifications";
import { Icon } from "./Icon";

export interface ToastsProps {
    toasts: Notice[];
    position: string;
    offset: number;
    seconds: number;
    closeText: string;
    onItem: (notice: Notice) => void;
    onClose: (id: string) => void;
}

type ToastProps = Omit<ToastsProps, "toasts" | "position" | "offset"> & { notice: Notice };

/** One pop-up. It closes by itself after the given seconds (0 = it stays). */
function Toast({ notice, seconds, closeText, onItem, onClose }: ToastProps): ReactElement {
    const [hold, setHold] = useState(false);
    const close = useRef(onClose);
    useEffect(() => {
        close.current = onClose;
    });
    // The time starts again after the user moves away, so a message never disappears while it is being read.
    useEffect(() => {
        if (hold || !(seconds > 0)) {
            return undefined;
        }
        const timer = window.setTimeout(() => close.current(notice.id), seconds * 1000);
        return () => window.clearTimeout(timer);
    }, [hold, seconds, notice.id]);

    return (
        <div
            className={`mde-notif-toast mde-notif-${notice.kind}`}
            onMouseEnter={() => setHold(true)}
            onMouseLeave={() => setHold(false)}
            onFocus={() => setHold(true)}
            onBlur={() => setHold(false)}
        >
            <button type="button" className="mde-notif-item" onClick={() => onItem(notice)}>
                <Icon name={notice.kind} />
                <span className="mde-notif-text">
                    <span className="mde-notif-title">{notice.title}</span>
                    {notice.message ? <span className="mde-notif-message">{notice.message}</span> : null}
                </span>
            </button>
            <button type="button" className="mde-notif-close" aria-label={closeText} onClick={() => onClose(notice.id)}>
                <Icon name="close" />
            </button>
        </div>
    );
}

/** The region is always there: screen readers only announce changes inside a live region they already know. */
export function Toasts({ toasts, position, offset, ...rest }: ToastsProps): ReactElement {
    return createPortal(
        <div
            className={`mde-notif-toasts mde-notif-${position}`}
            style={{ [position.startsWith("top") ? "top" : "bottom"]: Math.max(0, offset) }}
            role="status"
            aria-live="polite"
            aria-atomic="false"
        >
            {toasts.map(notice => (
                <Toast key={notice.id} notice={notice} {...rest} />
            ))}
        </div>,
        document.body
    );
}
