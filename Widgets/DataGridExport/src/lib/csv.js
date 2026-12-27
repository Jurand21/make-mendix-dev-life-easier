import { isEmptyCell, plainNumber, toStr } from "./util.js";

const TOKENS = /'[^']*'|yyyy|yy|MM|M|dd|d|HH|H|mm|m|ss|s/g;

const pad = (n, w = 2) => String(n).padStart(w, "0");

/**
 * Format a date with a Java/moment-like pattern (case-sensitive):
 * yyyy yy MM M dd d HH H mm m ss s, text in 'single quotes'.
 * Dates from the grid carry the wall-clock time in their UTC fields (see Data Grid 2 cell-readers), so UTC getters are used.
 */
export function formatDate(date, pattern) {
    const parts = {
        yyyy: pad(date.getUTCFullYear(), 4),
        yy: pad(date.getUTCFullYear() % 100),
        MM: pad(date.getUTCMonth() + 1),
        M: String(date.getUTCMonth() + 1),
        dd: pad(date.getUTCDate()),
        d: String(date.getUTCDate()),
        HH: pad(date.getUTCHours()),
        H: String(date.getUTCHours()),
        mm: pad(date.getUTCMinutes()),
        m: String(date.getUTCMinutes()),
        ss: pad(date.getUTCSeconds()),
        s: String(date.getUTCSeconds())
    };
    return pattern.replace(TOKENS, tok => (tok[0] === "'" ? tok.slice(1, -1) : parts[tok]));
}

/** True when the cell has a time part, or its format shows hours or seconds. */
function dateHasTime(cell) {
    const d = cell.v;
    if (d.getUTCHours() || d.getUTCMinutes() || d.getUTCSeconds() || d.getUTCMilliseconds()) return true;
    return typeof cell.z === "string" && /[hs]/i.test(cell.z.replace(/\[.*?\]/g, ""));
}

/** A sign, then only digits and the characters people put between them: space, dot, comma, brackets, hyphen, slash. */
const NUMBER_OR_PHONE = /^[+-][\d .,()/-]*\d[\d .,()/-]*$/;

/**
 * Neutralise spreadsheet formula injection: text starting with = @ + - or tab/CR is prefixed with an apostrophe.
 * A number or a phone number (-12,5 or +48 600 100 200) stays as it is: it has no letters, so it cannot call a
 * function, read another cell or start a program.
 */
export function neutralizeFormula(text) {
    if (text === "") return text;
    const c = text[0];
    if (c === "=" || c === "@" || c === "\t" || c === "\r") return "'" + text;
    if ((c === "+" || c === "-") && !NUMBER_OR_PHONE.test(text)) return "'" + text;
    return text;
}

/** Turns one grid cell into plain text. */
export function formatCsvValue(cell, o) {
    if (isEmptyCell(cell)) return "";
    switch (cell.t) {
        case "n": {
            const s = plainNumber(cell.v);
            return o.decimalSeparator === "." ? s : s.replace(".", o.decimalSeparator);
        }
        case "b":
            return cell.v ? "TRUE" : "FALSE";
        case "d": {
            if (!(cell.v instanceof Date) || isNaN(cell.v.getTime())) return "";
            const pattern = o.dateFormat || (dateHasTime(cell) ? "yyyy-MM-dd HH:mm:ss" : "yyyy-MM-dd");
            return formatDate(cell.v, pattern);
        }
        default: {
            const s = toStr(cell.v);
            return o.neutralizeFormulas ? neutralizeFormula(s) : s;
        }
    }
}

/** Puts quotes around a field when it needs them. Quotes inside the text are doubled. */
export function quoteField(text, o, forceQuote = false) {
    const must =
        forceQuote ||
        o.quoteMode === "all" ||
        text.includes(o.separator) ||
        text.includes('"') ||
        text.includes("\n") ||
        text.includes("\r");
    return must ? '"' + text.replace(/"/g, '""') + '"' : text;
}

/**
 * Build CSV text (no BOM) from a table {headers, rows}.
 * options: separator, includeHeader, quoteMode ("minimal"|"all"), dateFormat, decimalSeparator, neutralizeFormulas
 */
export function buildCsv(table, options) {
    const o = {
        separator: ";",
        includeHeader: true,
        quoteMode: "minimal",
        dateFormat: "",
        decimalSeparator: ".",
        neutralizeFormulas: true,
        ...options
    };
    const lines = [];
    let first = true;
    const emit = (values, isHeader) => {
        const fields = values.map((v, i) => {
            // Excel treats a file whose first two characters are "ID" as SYLK; quoting prevents that.
            const sylk = first && i === 0 && v.startsWith("ID");
            return quoteField(v, o, sylk);
        });
        first = false;
        lines.push(fields.join(o.separator));
    };
    if (o.includeHeader && table.headers.length > 0)
        emit(
            // A column caption can hold text from the user, so it gets the same protection as a cell.
            table.headers.map(h => (o.neutralizeFormulas ? neutralizeFormula(toStr(h.name)) : toStr(h.name))),
            true
        );
    for (const row of table.rows)
        emit(
            row.map(c => formatCsvValue(c, o)),
            false
        );
    return lines.length === 0 ? "" : lines.join("\r\n") + "\r\n";
}

/** Encode CSV text. encoding: "utf-8-bom" (default), "utf-8", "utf-16le" (always with BOM, Excel opens it with tab separator). */
export function encodeCsv(text, encoding = "utf-8-bom") {
    const enc = toStr(encoding).trim().toLowerCase();
    if (enc === "utf-8" || enc === "utf8") return new TextEncoder().encode(text);
    if (enc === "" || enc === "utf-8-bom" || enc === "utf8-bom" || enc === "utf-8 with bom") {
        const body = new TextEncoder().encode(text);
        const out = new Uint8Array(body.length + 3);
        out.set([0xef, 0xbb, 0xbf], 0);
        out.set(body, 3);
        return out;
    }
    if (enc === "utf-16le" || enc === "utf16le" || enc === "utf-16") {
        const out = new Uint8Array(2 + text.length * 2);
        out[0] = 0xff;
        out[1] = 0xfe;
        for (let i = 0; i < text.length; i++) {
            const c = text.charCodeAt(i);
            out[2 + i * 2] = c & 0xff;
            out[3 + i * 2] = c >> 8;
        }
        return out;
    }
    throw new Error(
        `GridExport: unsupported encoding "${encoding}". Use "utf-8-bom" (default), "utf-8" or "utf-16le".`
    );
}

/** Accepts a name ("comma") or the character itself (","). Empty means semicolon. */
export function resolveSeparator(value) {
    const raw = toStr(value);
    const t = raw.trim().toLowerCase();
    if (raw === "") return ";";
    if (raw === "\t" || t === "tab" || t === "\\t") return "\t";
    if (t === "semicolon") return ";";
    if (t === "comma") return ",";
    if (t === "pipe") return "|";
    if (raw === ";" || raw === "," || raw === "|") return raw;
    throw new Error(`GridExport: unsupported separator "${raw}". Use ";" (default), ",", "tab" or "|".`);
}

/** Empty means: a comma for semicolon and tab files, a dot for the others. */
export function resolveDecimalSeparator(value, separator) {
    const t = toStr(value).trim();
    const dec = t === "" ? (separator === ";" || separator === "\t" ? "," : ".") : t;
    if (dec !== "." && dec !== ",") throw new Error(`GridExport: decimalSeparator must be "." or ",", got "${dec}".`);
    if (dec === separator) {
        throw new Error(
            `GridExport: decimalSeparator and separator are both "${dec}", which would corrupt the file. Change one of them.`
        );
    }
    return dec;
}

/** "minimal" quotes only where needed, "all" quotes every field. */
export function resolveQuoteMode(value) {
    const t = toStr(value).trim().toLowerCase();
    if (t === "" || t === "minimal") return "minimal";
    if (t === "all") return "all";
    throw new Error(`GridExport: unsupported quoteMode "${value}". Use "minimal" (default) or "all".`);
}
