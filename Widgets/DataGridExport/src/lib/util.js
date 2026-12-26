// Shared helpers (no dependencies, no DOM).

/** Cell model produced by the Data Grid 2 export request (SheetJS-like): t = s|n|b|d, v = value, z = Excel format. */

/** Whole number from a number, a text or a Mendix Big. */
export function toInt(value, fallback = 0) {
    if (value === null || value === undefined || value === "") return fallback;
    const n = typeof value === "object" && typeof value.toNumber === "function" ? value.toNumber() : Number(value);
    return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

/** Boolean, or the fallback when there is no value. */
export function toBool(value, fallback = false) {
    return value === null || value === undefined ? fallback : Boolean(value);
}

/** Text, or an empty text when there is no value. */
export function toStr(value) {
    return value === null || value === undefined ? "" : String(value);
}

/** True for a missing cell, a missing value and an empty text. */
export function isEmptyCell(cell) {
    if (!cell) return true;
    if (cell.v === null || cell.v === undefined) return true;
    return cell.t === "s" && cell.v === "";
}

/** Split "A, B ,C" into lower-cased trimmed names (empty entries dropped). */
export function parseNameList(text) {
    return toStr(text)
        .split(",")
        .map(s => s.trim().toLowerCase())
        .filter(s => s.length > 0);
}

/**
 * Decide which columns (by index) are exported. Matching is by header text, case-insensitive.
 * Order of columns always follows the grid. Names that match nothing are ignored; if the result is empty an error is thrown.
 */
export function selectColumns(headers, includeText, excludeText) {
    const include = parseNameList(includeText);
    const exclude = new Set(parseNameList(excludeText));
    const indexes = [];
    headers.forEach((h, i) => {
        const key = toStr(h && h.name)
            .trim()
            .toLowerCase();
        if (include.length > 0 && !include.includes(key)) return;
        if (exclude.has(key)) return;
        indexes.push(i);
    });
    if (indexes.length === 0) {
        const available = headers.map(h => `"${toStr(h && h.name)}"`).join(", ");
        throw new Error(
            `No columns left to export after applying the include/exclude lists. Columns available in the grid: ${
                available || "(none)"
            }.`
        );
    }
    return indexes;
}

/** Keep only the given column indexes in headers and rows. */
export function projectTable(table, indexes) {
    return {
        headers: indexes.map(i => table.headers[i]),
        rows: table.rows.map(row => indexes.map(i => row[i]))
    };
}

/** Make a safe file base name (no extension, no path characters). */
export function sanitizeFileName(name, extension, fallback = "export") {
    let base = toStr(name)
        .replace(/[\u0000-\u001f\\/:*?"<>|]/g, "_")
        .trim()
        .replace(/[. ]+$/, "");
    const ext = "." + extension.toLowerCase();
    if (base.toLowerCase().endsWith(ext)) base = base.slice(0, -ext.length).replace(/[. ]+$/, "");
    if (base === "") base = fallback;
    if (base.length > 120) base = base.slice(0, 120);
    return base + ext;
}

/** Plain decimal string of a finite number, never exponent notation. */
export function plainNumber(n) {
    if (!Number.isFinite(n)) return "";
    const s = String(n);
    if (!/e/i.test(s)) return s;
    return n.toLocaleString("en-US", { useGrouping: false, maximumFractionDigits: 20 });
}
