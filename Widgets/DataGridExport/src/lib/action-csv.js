import { buildCsv, encodeCsv, resolveDecimalSeparator, resolveQuoteMode, resolveSeparator } from "./csv.js";
import { downloadBytes } from "./download.js";
import { loadTable, requireName } from "./action-common.js";
import { sanitizeFileName, toBool, toStr } from "./util.js";

/** Core of the Export_Grid_To_CSV JavaScript action. Returns true on success, false when the grid export was cancelled. */
export async function exportGridToCsv(p, deps = {}) {
    requireName(p.datagridName, "datagridName");
    // Check the settings first, so a wrong one fails before the grid is read.
    const separator = resolveSeparator(p.separator);
    const decimalSeparator = resolveDecimalSeparator(p.decimalSeparator, separator);
    const quoteMode = resolveQuoteMode(p.quoteMode);
    const encoding = toStr(p.encoding).trim() || "utf-8-bom";
    const table = await loadTable(p, deps);
    if (table === null) return false;
    const text = buildCsv(table, {
        separator,
        decimalSeparator,
        quoteMode,
        includeHeader: toBool(p.includeHeader, true),
        dateFormat: toStr(p.dateFormat).trim(),
        neutralizeFormulas: true
    });
    const bytes = encodeCsv(text, encoding);
    const download = deps.downloadBytes || downloadBytes;
    download(bytes, sanitizeFileName(p.fileName, "csv"), "text/csv;charset=utf-8");
    return true;
}
