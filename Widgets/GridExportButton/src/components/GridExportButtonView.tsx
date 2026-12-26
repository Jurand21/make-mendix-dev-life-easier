import classNames from "classnames";
import { CSSProperties, ReactElement, ReactNode } from "react";

export type ButtonStyle = "default" | "primary" | "success" | "info" | "warning" | "danger";

export interface IconValue {
    type: "glyph" | "image" | "icon";
    iconClass?: string;
    iconUrl?: string;
}

export interface GridExportButtonViewProps {
    className?: string;
    style?: CSSProperties;
    tabIndex?: number;
    buttonStyle: ButtonStyle;
    caption: string;
    busyText: string;
    ariaLabel?: string;
    icon?: IconValue;
    busy: boolean;
    error?: string;
    disabled?: boolean;
    onClick?: () => void;
}

/** Draws a Mendix icon: an image, a glyph or an icon font. */
function renderIcon(icon?: IconValue): ReactNode {
    if (!icon) {
        return null;
    }
    if (icon.type === "image") {
        return <img className="mx-icon-image" src={icon.iconUrl} alt="" aria-hidden="true" />;
    }
    return <span className={classNames(icon.type === "glyph" && "glyphicon", icon.iconClass)} aria-hidden="true" />;
}

/** Only draws the button and the error text. The export logic is in GridExportButton.tsx. */
export function GridExportButtonView(props: GridExportButtonViewProps): ReactElement {
    const text = props.busy ? props.busyText : props.caption;
    return (
        <>
            <button
                type="button"
                className={classNames("btn", "mx-button", `btn-${props.buttonStyle}`, props.className)}
                style={props.style}
                tabIndex={props.tabIndex}
                disabled={props.busy || props.disabled}
                aria-busy={props.busy}
                aria-label={props.ariaLabel || undefined}
                onClick={props.onClick}
            >
                {!props.busy && renderIcon(props.icon)}
                {!props.busy && props.icon && text ? " " : null}
                {text}
            </button>
            {props.error ? (
                <span role="alert" className="text-danger mx-grid-export-error" style={{ marginInlineStart: 8 }}>
                    {props.error}
                </span>
            ) : null}
        </>
    );
}
