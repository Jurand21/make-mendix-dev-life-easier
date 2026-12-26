import { ReactElement } from "react";
import type { NotificationCenterPreviewProps } from "../typings/NotificationCenterProps";
import { Bell } from "./components/Bell";

/** The bell as Studio Pro draws it in the page editor, with a sample number. */
export function preview(props: NotificationCenterPreviewProps): ReactElement {
    return (
        <div className="mde-notif">
            <Bell badge="3" label={props.headerText || "Notifications"} />
        </div>
    );
}

export function getPreviewCss(): string {
    return require("./ui/NotificationCenter.scss");
}
