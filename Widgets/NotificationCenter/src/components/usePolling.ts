import { useEffect, useRef } from "react";
import { MIN_REFRESH_SECONDS } from "../notifications";

/** Calls reload on an interval while the tab is visible, and at once when the user comes back to the tab. */
export function usePolling(seconds: number, reload: () => void): void {
    const latest = useRef(reload);
    useEffect(() => {
        latest.current = reload;
    });
    useEffect(() => {
        if (!(seconds > 0)) {
            return undefined;
        }
        const run = (): void => latest.current();
        let timer: number | undefined;
        const stop = (): void => {
            window.clearInterval(timer);
            timer = undefined;
        };
        const start = (): void => {
            stop();
            timer = window.setInterval(run, Math.max(seconds, MIN_REFRESH_SECONDS) * 1000);
        };
        const onVisibility = (): void => {
            if (document.hidden) {
                stop();
            } else {
                run();
                start();
            }
        };
        if (!document.hidden) {
            start();
        }
        document.addEventListener("visibilitychange", onVisibility);
        return () => {
            stop();
            document.removeEventListener("visibilitychange", onVisibility);
        };
    }, [seconds]);
}
