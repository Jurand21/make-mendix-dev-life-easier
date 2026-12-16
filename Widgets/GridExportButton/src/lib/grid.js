// Bridge to the official Data Grid 2 export mechanism.
// Data Grid 2 registers an ExportController per grid name in window["com.mendix.widgets.web.datagrid.export"].
// controller.exportData(handler, options) hands a request object to `handler`; the request emits
// "headers" ([{name,type}]), "data" (chunks of rows, each cell {t,v,z}), "end" and "abort".
// Using it means the export contains exactly what the grid shows: current filters, sort and visible columns.

export const REGISTRY_NAME = "com.mendix.widgets.web.datagrid.export";
export const DEFAULT_CHUNK_SIZE = 200;

/**
 * Read all data of a grid.
 * @returns {Promise<{headers: Array<{name:string,type:string}>, rows: Array<Array<object>>, truncated: boolean, aborted: boolean}>}
 */
export function collectGridData(datagridName, options = {}, win = globalThis.window) {
    const { maxRows = 0, chunkSize = DEFAULT_CHUNK_SIZE, fileName = "", sheetName = "" } = options;
    const name = String(datagridName ?? "").trim();
    if (name === "") {
        throw new Error(
            "GridExport: parameter datagridName is empty. Pass the Name property of the Data Grid 2 widget."
        );
    }
    const registry = win && win[REGISTRY_NAME];
    if (!registry || typeof registry.get !== "function") {
        throw new Error(
            "GridExport: the Data Grid 2 export registry was not found. Make sure the page contains a Data Grid 2 widget (Data Widgets module 3.x or newer) and that it has finished loading."
        );
    }
    const controller = registry.get(name);
    if (controller === undefined) {
        const known = typeof registry.keys === "function" ? Array.from(registry.keys()) : [];
        throw new Error(
            `GridExport: no Data Grid 2 named "${name}" was found on the current page. Check the grid's Name property.` +
                (known.length ? ` Grids found: ${known.join(", ")}.` : " No Data Grid 2 is registered on this page.")
        );
    }

    return new Promise((resolve, reject) => {
        let headers = null;
        const rows = [];
        let ended = false;
        let aborted = false;
        let limitHit = false;
        let dropped = false;
        let handlerCalled = false;

        function handler(req) {
            handlerCalled = true;
            req.on("headers", hds => {
                headers = hds.map(h => ({ name: String(h.name ?? ""), type: String(h.type ?? "") }));
            });
            req.on("data", chunk => {
                if (maxRows > 0) {
                    const room = maxRows - rows.length;
                    if (room <= 0) {
                        dropped = dropped || chunk.length > 0;
                        return;
                    }
                    if (chunk.length > room) {
                        dropped = true;
                        for (let i = 0; i < room; i++) rows.push(chunk[i]);
                    } else {
                        for (const r of chunk) rows.push(r);
                    }
                    if (rows.length >= maxRows && !limitHit) {
                        limitHit = true;
                        // Stop fetching more pages. Deferred: the request must finish its current synchronous step first.
                        setTimeout(() => {
                            if (!ended) req.abort();
                        }, 0);
                    }
                } else {
                    for (const r of chunk) rows.push(r);
                }
            });
            req.on("end", () => {
                ended = true;
            });
            req.on("abort", () => {
                aborted = true;
            });
        }

        let promise;
        try {
            promise = controller.exportData(handler, { withHeaders: true, limit: chunkSize, fileName, sheetName });
        } catch (e) {
            reject(e);
            return;
        }
        Promise.resolve(promise).then(() => {
            if (aborted && !limitHit) {
                resolve({ headers: headers || [], rows, truncated: false, aborted: true });
                return;
            }
            if (!handlerCalled || headers === null) {
                reject(
                    new Error(
                        `GridExport: Data Grid 2 "${name}" did not deliver data (its datasource is not ready yet). Call the action after the grid has loaded.`
                    )
                );
                return;
            }
            resolve({ headers, rows, truncated: dropped || (limitHit && !ended), aborted: false });
        }, reject);
    });
}
