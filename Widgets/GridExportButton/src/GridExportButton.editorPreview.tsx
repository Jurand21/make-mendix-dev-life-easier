import { ReactElement } from "react";
import type { GridExportButtonPreviewProps } from "../typings/GridExportButtonProps";
import { GridExportButtonView } from "./components/GridExportButtonView";

/** The button as Studio Pro draws it in the page editor. It cannot be clicked there. */
export function preview(props: GridExportButtonPreviewProps): ReactElement {
    const icon = props.icon;
    return (
        <GridExportButtonView
            buttonStyle={props.buttonStyle}
            caption={props.caption || "Export"}
            busyText=""
            icon={
                icon && icon.type === "glyph"
                    ? { type: "glyph", iconClass: icon.iconClass }
                    : icon && icon.type === "icon"
                    ? { type: "icon", iconClass: icon.iconClass }
                    : undefined
            }
            busy={false}
            disabled
        />
    );
}
