import { ReactElement, useCallback, useEffect, useRef, useState } from "react";
import type { GridExportButtonContainerProps } from "../typings/GridExportButtonProps";
import { GridExportButtonView } from "./components/GridExportButtonView";
import { runExport } from "./exportConfig";

/** Turns any thrown value into a text for the user. */
function messageOf(error: unknown): string {
    if (error instanceof Error && error.message) {
        return error.message;
    }
    return typeof error === "string" && error ? error : "The export failed.";
}

/** A button that exports a Data Grid 2 to a CSV or Excel file. */
export function GridExportButton(props: GridExportButtonContainerProps): ReactElement {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | undefined>(undefined);
    // A ref changes at once, so a fast double click cannot start two exports.
    const running = useRef(false);
    const mounted = useRef(true);
    // The newest props, so the click handler never works with old ones.
    const latest = useRef(props);

    useEffect(() => {
        latest.current = props;
    });

    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
        };
    }, []);

    const onClick = useCallback(async () => {
        if (running.current) {
            return;
        }
        running.current = true;
        setBusy(true);
        setError(undefined);
        const current = latest.current;
        try {
            const done = await runExport(current, {
                fileName: current.fileName?.value ?? "",
                sheetName: current.sheetName?.value ?? "",
                title: current.title?.value ?? ""
            });
            // done is false when the user cancelled the export.
            if (done && current.onSuccess?.canExecute) {
                current.onSuccess.execute();
            }
        } catch (e) {
            // The user may have left the page during the export.
            if (mounted.current) {
                setError(messageOf(e));
            }
            if (current.onError?.canExecute) {
                current.onError.execute();
            }
        } finally {
            running.current = false;
            if (mounted.current) {
                setBusy(false);
            }
        }
    }, []);

    return (
        <GridExportButtonView
            className={props.class}
            style={props.style}
            tabIndex={props.tabIndex}
            buttonStyle={props.buttonStyle}
            caption={props.caption?.value ?? ""}
            busyText={props.busyText?.value ?? ""}
            ariaLabel={props.ariaLabel?.value}
            icon={props.icon?.value}
            busy={busy}
            error={error}
            onClick={onClick}
        />
    );
}
