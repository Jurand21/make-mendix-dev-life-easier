import { ReactElement } from "react";
import type { Kind } from "../notifications";

// SVG paths on a 24 x 24 grid.
const PATHS: Record<Kind | "bell" | "close", string> = {
    bell: "M6 9a6 6 0 0 1 12 0c0 6 2 7 2 8H4c0-1 2-2 2-8M10 20a2 2 0 0 0 4 0",
    close: "M6 6l12 12M18 6L6 18",
    info: "M12 11v6M12 7.5v.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
    success: "M8 12.5l3 3 5-6M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
    warning: "M12 9v5M12 17v.01M12 3.5L2.5 20h19z",
    error: "M12 7v6M12 16.5v.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0"
};

export function Icon({ name }: { name: Kind | "bell" | "close" }): ReactElement {
    return (
        <svg className="mde-notif-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d={PATHS[name]} />
        </svg>
    );
}
