import { ReactElement, Ref } from "react";
import { Icon } from "./Icon";

export interface BellProps {
    badge: string;
    label: string;
    open?: boolean;
    tabIndex?: number;
    buttonRef?: Ref<HTMLButtonElement>;
    onClick?: () => void;
}

/** The bell button. An empty badge text hides the badge. */
export function Bell({ badge, label, open, tabIndex, buttonRef, onClick }: BellProps): ReactElement {
    return (
        <button
            type="button"
            ref={buttonRef}
            className="mde-notif-bell"
            aria-label={label}
            aria-haspopup="dialog"
            aria-expanded={open === true}
            tabIndex={tabIndex}
            onClick={onClick}
        >
            <Icon name="bell" />
            {badge ? (
                <span className="mde-notif-badge" aria-hidden="true">
                    {badge}
                </span>
            ) : null}
        </button>
    );
}
