import { createZip } from "./zip.js";
import { isEmptyCell, toStr } from "./util.js";

// Limits of the Excel file format.
const MAX_ROWS = 1048576;
const MAX_COLS = 16384;
const MAX_CELL_CHARS = 32767;
const EPOCH_OFFSET_DAYS = 25569; // 1970-01-01 as Excel serial
const MS_PER_DAY = 86400000;

/** Makes text safe for XML and removes characters that XML does not allow. */
export function xmlEscape(text) {
    return String(text)
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

/** Column number to letters: 0 = A, 25 = Z, 26 = AA. */
export function colLetter(index) {
    let n = index + 1;
    let s = "";
    while (n > 0) {
        const r = (n - 1) % 26;
        s = String.fromCharCode(65 + r) + s;
        n = Math.floor((n - 1) / 26);
    }
    return s;
}

/** Removes spaces and apostrophes from both ends, until none is left. */
function trimSheetName(text) {
    let s = text;
    let before;
    do {
        before = s;
        s = s.trim().replace(/^'+|'+$/g, "");
    } while (s !== before);
    return s;
}

/**
 * Excel sheet names have at most 31 characters, no \ / ? * [ ] : characters and no apostrophe at the start or
 * the end. The ends are cleaned again after the cut to 31 characters, because the cut can leave an apostrophe there.
 */
export function sanitizeSheetName(name) {
    let s = trimSheetName(
        toStr(name)
            .replace(/[\\/?*[\]:]/g, " ")
            .replace(/\s+/g, " ")
    );
    if (s.length > 31) s = trimSheetName(s.slice(0, 31));
    return s === "" ? "Data" : s;
}

/** Accepts 1F4E78, #1F4E78 or a short form such as #ABC. */
export function parseHexColor(value, fallback) {
    const t = toStr(value).trim().replace(/^#/, "");
    if (t === "") return fallback;
    if (/^[0-9a-f]{3}$/i.test(t))
        return t
            .split("")
            .map(c => c + c)
            .join("")
            .toUpperCase();
    if (/^[0-9a-f]{6}$/i.test(t)) return t.toUpperCase();
    throw new Error(
        `GridExport: invalid color "${value}". Use a hex color such as 1F4E78 or #1F4E78 (or "none" for no header fill).`
    );
}

/** How bright a color is, from 0 (black) to 1 (white). */
function luminance(hex) {
    const [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const BUILTIN_FORMATS = { General: 0, 0: 1, "0.00": 2, "#,##0": 3, "#,##0.00": 4, "@": 49 };

/** Registry of fonts / fills / borders / number formats / cell formats (xf) for styles.xml. */
class StyleBook {
    constructor() {
        this.fonts = [];
        this.fills = [
            '<fill><patternFill patternType="none"/></fill>',
            '<fill><patternFill patternType="gray125"/></fill>'
        ];
        this.borders = ["<border><left/><right/><top/><bottom/><diagonal/></border>"];
        this.numFmts = new Map(); // code -> id
        this.xfs = [];
        this.xfIndex = new Map();
        this.font({});
        this.xf({}); // index 0 = default
    }
    font({ bold = false, size = 11, color = null }) {
        const xml =
            "<font>" +
            (bold ? "<b/>" : "") +
            `<sz val="${size}"/>` +
            `<color rgb="FF${color || "000000"}"/>` +
            '<name val="Calibri"/><family val="2"/></font>';
        let i = this.fonts.indexOf(xml);
        if (i < 0) i = this.fonts.push(xml) - 1;
        return i;
    }
    fill(hex) {
        if (!hex) return 0;
        const xml = `<fill><patternFill patternType="solid"><fgColor rgb="FF${hex}"/><bgColor indexed="64"/></patternFill></fill>`;
        let i = this.fills.indexOf(xml);
        if (i < 0) i = this.fills.push(xml) - 1;
        return i;
    }
    border(kind) {
        if (!kind) return 0;
        const xml = `<border><left/><right/><top/><bottom style="thin"><color rgb="FF${kind}"/></bottom><diagonal/></border>`;
        let i = this.borders.indexOf(xml);
        if (i < 0) i = this.borders.push(xml) - 1;
        return i;
    }
    numFmt(code) {
        if (!code || code === "General") return 0;
        if (Object.prototype.hasOwnProperty.call(BUILTIN_FORMATS, code)) return BUILTIN_FORMATS[code];
        let id = this.numFmts.get(code);
        if (id === undefined) {
            id = 164 + this.numFmts.size;
            this.numFmts.set(code, id);
        }
        return id;
    }
    /** spec: {fontSpec, fill (hex), border (hex), numFmt (code), h, v, wrap} -> xf index */
    xf(spec) {
        const fontId = this.font(spec.fontSpec || {});
        const fillId = this.fill(spec.fill);
        const borderId = this.border(spec.border);
        const numFmtId = this.numFmt(spec.numFmt);
        const align =
            spec.h || spec.v || spec.wrap
                ? "<alignment" +
                  (spec.h ? ` horizontal="${spec.h}"` : "") +
                  (spec.v ? ` vertical="${spec.v}"` : "") +
                  (spec.wrap ? ' wrapText="1"' : "") +
                  "/>"
                : "";
        const xml =
            `<xf numFmtId="${numFmtId}" fontId="${fontId}" fillId="${fillId}" borderId="${borderId}" xfId="0"` +
            (numFmtId ? ' applyNumberFormat="1"' : "") +
            (fontId ? ' applyFont="1"' : "") +
            (fillId ? ' applyFill="1"' : "") +
            (borderId ? ' applyBorder="1"' : "") +
            (align ? ' applyAlignment="1">' + align + "</xf>" : "/>");
        let i = this.xfIndex.get(xml);
        if (i === undefined) {
            i = this.xfs.push(xml) - 1;
            this.xfIndex.set(xml, i);
        }
        return i;
    }
    toXml() {
        const nf = Array.from(this.numFmts.entries())
            .map(([code, id]) => `<numFmt numFmtId="${id}" formatCode="${xmlEscape(code)}"/>`)
            .join("");
        return (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
            '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
            (nf ? `<numFmts count="${this.numFmts.size}">${nf}</numFmts>` : "") +
            `<fonts count="${this.fonts.length}">${this.fonts.join("")}</fonts>` +
            `<fills count="${this.fills.length}">${this.fills.join("")}</fills>` +
            `<borders count="${this.borders.length}">${this.borders.join("")}</borders>` +
            '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
            `<cellXfs count="${this.xfs.length}">${this.xfs.join("")}</cellXfs>` +
            '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
            '<dxfs count="0"/><tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/>' +
            "</styleSheet>"
        );
    }
}

/** How many characters a number takes on the screen. Used for the column width. */
function numberDisplayLength(v, fmt) {
    let decimals = null;
    let grouped = false;
    if (fmt) {
        const m = /\.([0#]+)/.exec(fmt);
        decimals = m ? m[1].length : 0;
        grouped = /#,##/.test(fmt) || /0,0/.test(fmt);
    }
    let s = decimals === null ? String(v) : Math.abs(v).toFixed(decimals);
    if (decimals !== null) {
        const intLen = s.split(".")[0].length;
        if (grouped) s = s + ",".repeat(Math.floor((intLen - 1) / 3));
        if (v < 0) s = "-" + s;
    }
    return s.length;
}

/** Excel stores a date as a number of days. */
function excelSerial(date) {
    return Number((date.getTime() / MS_PER_DAY + EPOCH_OFFSET_DAYS).toFixed(9));
}

/**
 * Build an .xlsx file.
 * @param {{headers: Array<{name:string}>, rows: Array<Array<{t,v,z}>>}} table
 * @param {object} options
 *   sheetName, title, boldHeader, headerFillColor ("" = default dark blue, "none" = no fill), freezeHeader, autoFilter,
 *   autoColumnWidth, minColumnWidth, maxColumnWidth, zebraRows, dateFormat, numberFormat, now (Date), creator
 * @returns {Uint8Array}
 */
export function buildXlsx(table, options = {}) {
    const o = {
        sheetName: "Data",
        title: "",
        boldHeader: true,
        headerFillColor: "",
        freezeHeader: true,
        autoFilter: true,
        autoColumnWidth: true,
        minColumnWidth: 8,
        maxColumnWidth: 60,
        zebraRows: true,
        dateFormat: "",
        numberFormat: "",
        now: new Date(),
        creator: "Mendix GridExport",
        ...options
    };
    const colCount = table.headers.length;
    if (colCount === 0) throw new Error("GridExport: there are no columns to export.");
    if (colCount > MAX_COLS) throw new Error(`GridExport: Excel supports at most ${MAX_COLS} columns.`);
    const title = toStr(o.title).trim();
    const headerRowNo = title ? 3 : 1;
    const firstDataRow = headerRowNo + 1;
    if (table.rows.length + headerRowNo > MAX_ROWS) {
        throw new Error(
            `GridExport: Excel supports at most ${MAX_ROWS} rows; the grid has ${table.rows.length}. Use maxRows or a CSV export.`
        );
    }
    const sheetName = sanitizeSheetName(o.sheetName);
    const fillHex =
        toStr(o.headerFillColor).trim().toLowerCase() === "none" ? null : parseHexColor(o.headerFillColor, "1F4E78");
    const headerTextColor = fillHex ? (luminance(fillHex) < 0.6 ? "FFFFFF" : "000000") : null;
    const minW = Math.max(1, o.minColumnWidth || 8);
    const maxW = Math.min(255, Math.max(minW, o.maxColumnWidth || 60));
    const dateOverride = toStr(o.dateFormat).trim();
    const numberOverride = toStr(o.numberFormat).trim();
    const lastCol = colLetter(colCount - 1);

    const styles = new StyleBook();
    const strings = [];
    const stringIndex = new Map();
    let stringRefs = 0;
    const sst = text => {
        stringRefs++;
        let i = stringIndex.get(text);
        if (i === undefined) {
            i = strings.push(text) - 1;
            stringIndex.set(text, i);
        }
        return i;
    };

    // Column kinds decide header alignment and widths.
    const colMax = new Array(colCount).fill(0);
    const colNumeric = new Array(colCount).fill(true);
    const colAny = new Array(colCount).fill(false);

    const ZEBRA = "F2F2F2";
    const dataXf = (cell, zebra, wrapIt) => {
        const base = { fill: zebra ? ZEBRA : null, v: "top" };
        if (wrapIt) base.wrap = true;
        if (!cell) return styles.xf(base);
        if (cell.t === "n") return styles.xf({ ...base, numFmt: numberOverride || cell.z || "General" });
        if (cell.t === "d") return styles.xf({ ...base, numFmt: dateOverride || cell.z || "yyyy-mm-dd", h: "right" });
        if (cell.t === "b") return styles.xf({ ...base, h: "center" });
        return styles.xf(base);
    };

    const rowsXml = [];
    // Title row
    if (title) {
        const t = title.length > MAX_CELL_CHARS ? title.slice(0, MAX_CELL_CHARS) : title;
        const xf = styles.xf({ fontSpec: { bold: true, size: 14 }, v: "center" });
        rowsXml.push(`<row r="1" ht="24" customHeight="1"><c r="A1" s="${xf}" t="s"><v>${sst(t)}</v></c></row>`);
    }
    // Header cells are rendered after the data pass (alignment depends on the column content).
    const headerCells = table.headers.map((h, c) => {
        const name = toStr(h && h.name);
        colMax[c] = Math.max(colMax[c], name.length * 1.15 + (o.autoFilter ? 3 : 1));
        return { c, name };
    });

    // Data rows
    const dataXml = [];
    for (let r = 0; r < table.rows.length; r++) {
        const row = table.rows[r];
        const rowNo = firstDataRow + r;
        const zebra = o.zebraRows && r % 2 === 1;
        const out = [];
        for (let c = 0; c < colCount; c++) {
            const cell = row[c];
            const ref = colLetter(c) + rowNo;
            if (isEmptyCell(cell)) {
                out.push(zebra ? `<c r="${ref}" s="${dataXf(null, true, false)}"/>` : "");
                continue;
            }
            colAny[c] = true;
            if (cell.t === "n" && Number.isFinite(cell.v)) {
                colMax[c] = Math.max(colMax[c], numberDisplayLength(cell.v, numberOverride || cell.z));
                out.push(`<c r="${ref}" s="${dataXf(cell, zebra, false)}"><v>${cell.v}</v></c>`);
            } else if (
                cell.t === "d" &&
                cell.v instanceof Date &&
                !isNaN(cell.v.getTime()) &&
                excelSerial(cell.v) >= 61
            ) {
                colMax[c] = Math.max(
                    colMax[c],
                    (dateOverride || cell.z || "yyyy-mm-dd").replace(/[\[\]"\\]/g, "").length
                );
                out.push(`<c r="${ref}" s="${dataXf(cell, zebra, false)}"><v>${excelSerial(cell.v)}</v></c>`);
            } else if (cell.t === "b") {
                colMax[c] = Math.max(colMax[c], 5);
                out.push(`<c r="${ref}" s="${dataXf(cell, zebra, false)}" t="b"><v>${cell.v ? 1 : 0}</v></c>`);
            } else {
                // text (also dates/numbers that cannot be represented)
                let text;
                if (cell.t === "d")
                    text =
                        cell.v instanceof Date && !isNaN(cell.v.getTime())
                            ? cell.v.toISOString().slice(0, 19).replace("T", " ")
                            : "";
                else text = toStr(cell.v);
                if (text === "") {
                    out.push(zebra ? `<c r="${ref}" s="${dataXf(null, true, false)}"/>` : "");
                    continue;
                }
                if (text.length > MAX_CELL_CHARS) text = text.slice(0, MAX_CELL_CHARS);
                colNumeric[c] = false;
                const multi = text.includes("\n");
                const longest = multi ? Math.max(...text.split(/\r?\n/).map(s => s.length)) : text.length;
                colMax[c] = Math.max(colMax[c], longest);
                out.push(`<c r="${ref}" s="${dataXf(cell, zebra, multi)}" t="s"><v>${sst(text)}</v></c>`);
            }
            if (cell.t !== "n" && cell.t !== "d" && cell.t !== "b") colNumeric[c] = false;
        }
        dataXml.push(`<row r="${rowNo}">${out.join("")}</row>`);
    }

    // Header row rendering (alignment depends on column content)
    const headerXml =
        `<row r="${headerRowNo}" ht="22" customHeight="1">` +
        headerCells
            .map(({ c, name }) => {
                const xf = styles.xf({
                    fontSpec: { bold: o.boldHeader, color: headerTextColor },
                    fill: fillHex,
                    border: fillHex ? null : "7F7F7F",
                    h: colAny[c] && colNumeric[c] ? "right" : "left",
                    v: "center"
                });
                return `<c r="${colLetter(c)}${headerRowNo}" s="${xf}" t="s"><v>${sst(
                    name.length > MAX_CELL_CHARS ? name.slice(0, MAX_CELL_CHARS) : name
                )}</v></c>`;
            })
            .join("") +
        "</row>";

    const lastRow = Math.max(headerRowNo, headerRowNo + table.rows.length);
    const filterRef = `A${headerRowNo}:${lastCol}${lastRow}`;
    const quotedSheet = "'" + sheetName.replace(/'/g, "''") + "'";

    // <cols>
    let colsXml = "";
    if (o.autoColumnWidth) {
        colsXml =
            "<cols>" +
            colMax
                .map((len, c) => {
                    const w = Math.min(maxW, Math.max(minW, Math.ceil(len + 2)));
                    return `<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`;
                })
                .join("") +
            "</cols>";
    }

    const frozenRows = headerRowNo;
    const sheetView =
        '<sheetViews><sheetView workbookViewId="0" tabSelected="1">' +
        (o.freezeHeader
            ? `<pane ySplit="${frozenRows}" topLeftCell="A${frozenRows + 1}" activePane="bottomLeft" state="frozen"/>` +
              `<selection pane="bottomLeft" activeCell="A${frozenRows + 1}" sqref="A${frozenRows + 1}"/>`
            : '<selection activeCell="A1" sqref="A1"/>') +
        "</sheetView></sheetViews>";

    const sheetXml =
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
        `<dimension ref="A1:${lastCol}${lastRow}"/>` +
        sheetView +
        '<sheetFormatPr defaultRowHeight="15"/>' +
        colsXml +
        "<sheetData>" +
        rowsXml.join("") +
        headerXml +
        dataXml.join("") +
        "</sheetData>" +
        (o.autoFilter ? `<autoFilter ref="${filterRef}"/>` : "") +
        (title && colCount > 1 ? `<mergeCells count="1"><mergeCell ref="A1:${lastCol}1"/></mergeCells>` : "") +
        '<pageMargins left="0.5" right="0.5" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>' +
        '<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>' +
        "</worksheet>";

    const sstXml =
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
        `<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${stringRefs}" uniqueCount="${strings.length}">` +
        strings.map(s => `<si><t xml:space="preserve">${xmlEscape(s)}</t></si>`).join("") +
        "</sst>";

    const definedNames =
        (o.autoFilter
            ? `<definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">${xmlEscape(
                  quotedSheet
              )}!$A$${headerRowNo}:$${lastCol}$${lastRow}</definedName>`
            : "") +
        `<definedName name="_xlnm.Print_Titles" localSheetId="0">${xmlEscape(
            quotedSheet
        )}!$${headerRowNo}:$${headerRowNo}</definedName>`;

    const workbookXml =
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        '<bookViews><workbookView xWindow="0" yWindow="0" windowWidth="24000" windowHeight="12000"/></bookViews>' +
        `<sheets><sheet name="${xmlEscape(sheetName)}" sheetId="1" r:id="rId1"/></sheets>` +
        `<definedNames>${definedNames}</definedNames>` +
        '<calcPr calcId="191029"/></workbook>';

    const iso = o.now.toISOString().replace(/\.\d{3}Z$/, "Z");
    const coreXml =
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
        '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
        `<dc:title>${xmlEscape(title || sheetName)}</dc:title>` +
        `<dc:creator>${xmlEscape(o.creator)}</dc:creator>` +
        `<cp:lastModifiedBy>${xmlEscape(o.creator)}</cp:lastModifiedBy>` +
        `<dcterms:created xsi:type="dcterms:W3CDTF">${iso}</dcterms:created>` +
        `<dcterms:modified xsi:type="dcterms:W3CDTF">${iso}</dcterms:modified>` +
        "</cp:coreProperties>";
    const appXml =
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
        '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">' +
        `<Application>${xmlEscape(o.creator)}</Application><DocSecurity>0</DocSecurity><ScaleCrop>false</ScaleCrop>` +
        `<TitlesOfParts><vt:vector size="1" baseType="lpstr"><vt:lpstr>${xmlEscape(
            sheetName
        )}</vt:lpstr></vt:vector></TitlesOfParts>` +
        "</Properties>";

    const contentTypes =
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        '<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>' +
        '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
        '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>' +
        "</Types>";
    const rootRels =
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
        '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>' +
        "</Relationships>";
    const wbRels =
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
        '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>' +
        "</Relationships>";

    const enc = new TextEncoder();
    const file = (name, text) => ({ name, data: enc.encode(text) });
    return createZip(
        [
            file("[Content_Types].xml", contentTypes),
            file("_rels/.rels", rootRels),
            file("docProps/core.xml", coreXml),
            file("docProps/app.xml", appXml),
            file("xl/workbook.xml", workbookXml),
            file("xl/_rels/workbook.xml.rels", wbRels),
            file("xl/styles.xml", styles.toXml()),
            file("xl/sharedStrings.xml", sstXml),
            file("xl/worksheets/sheet1.xml", sheetXml)
        ],
        o.now
    );
}
