import { ReactElement, useCallback, useEffect, useRef, useState } from "react";
import type { GridExportButtonContainerProps } from "../typings/GridExportButtonProps";
import { GridExportButtonView } from "./components/GridExportButtonView";
import { runExport } from "./exportConfig";

function messageOf(error: unknown): string {
    if (error instanceof Error && error.message) {
        return error.message;
    }
    return typeof error === "string" && error ? error : "The export failed.";
}

export function GridExportButton(props: GridExportButtonContainerProps): ReactElement {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | undefined>(undefined);
    const running = useRef(false);
    const mounted = useRef(true);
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
            if (done && current.onSuccess?.canExecute) {
                current.onSuccess.execute();
            }
        } catch (e) {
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
