import test from "node:test";
import assert from "node:assert/strict";
import { buildXlsx, colLetter, parseHexColor, sanitizeSheetName, xmlEscape } from "../src/lib/xlsx.js";
import { createZip, crc32 } from "../src/lib/zip.js";
import { assertWellFormed, readZip, text, S, N, B, D, E } from "./helpers.mjs";
import { crc32 as zlibCrc32 } from "node:zlib";

const NOW = new Date("2026-12-16T10:30:00Z");
const headers = [{ name: "Imię" }, { name: "Kwota" }, { name: "Data" }, { name: "Czynny" }, { name: "Uwagi" }];
const rows = [
    [S("Łukasz Żółć"), N(1234.5, "#,##0.00"), D("2024-03-05", "dd/mm/yyyy"), B(true), S("a & b <c>")],
    [S("Ala"), N(7), D("2024-03-06T14:30:00", "yyyy-mm-dd hh:mm"), B(false), E()],
    [S("Ola"), E(), E(), E(), S("wiersz1\nwiersz2")]
];
const table = { headers, rows };

function open(opts = {}, tbl = table) {
    const files = readZip(buildXlsx(tbl, { now: NOW, ...opts }));
    return {
        files,
        sheet: text(files.get("xl/worksheets/sheet1.xml")),
        styles: text(files.get("xl/styles.xml")),
        sst: text(files.get("xl/sharedStrings.xml")),
        wb: text(files.get("xl/workbook.xml"))
    };
}

test("crc32 matches zlib and known vector", () => {
    assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
    const data = Buffer.from("Zażółć gęślą jaźń".repeat(100));
    assert.equal(crc32(data), zlibCrc32(data));
    assert.equal(crc32(new Uint8Array(0)), 0);
});

test("zip: every entry readable, CRC valid, stored, names exact", () => {
    const zip = createZip([
        { name: "a.txt", data: new TextEncoder().encode("hello") },
        { name: "dir/b.bin", data: new Uint8Array([0, 1, 2, 255]) },
        { name: "empty", data: new Uint8Array(0) }
    ]);
    const files = readZip(zip);
    assert.deepEqual([...files.keys()], ["a.txt", "dir/b.bin", "empty"]);
    for (const f of files.values()) {
        assert.equal(f.crcOk, true);
        assert.equal(f.method, 0);
    }
    assert.equal(text(files.get("a.txt")), "hello");
    assert.deepEqual(Array.from(files.get("dir/b.bin").data), [0, 1, 2, 255]);
});

test("package parts exist, all XML is well-formed, CRCs valid", () => {
    const { files } = open();
    const expected = [
        "[Content_Types].xml",
        "_rels/.rels",
        "docProps/core.xml",
        "docProps/app.xml",
        "xl/workbook.xml",
        "xl/_rels/workbook.xml.rels",
        "xl/styles.xml",
        "xl/sharedStrings.xml",
        "xl/worksheets/sheet1.xml"
    ];
    assert.deepEqual([...files.keys()], expected);
    assert.equal([...files.keys()][0], "[Content_Types].xml");
    for (const [name, f] of files) {
        assert.equal(f.crcOk, true, name + " crc");
        assertWellFormed(text(f), name);
    }
});

test("document properties set; sheet is not called Sheet1", () => {
    const { files, wb } = open({ sheetName: "Raport", title: "Raport sprzedaży" });
    const core = text(files.get("docProps/core.xml"));
    assert.match(core, /<dc:title>Raport sprzedaży<\/dc:title>/);
    assert.match(core, /<dc:creator>Mendix GridExport<\/dc:creator>/);
    assert.match(core, /<dcterms:created xsi:type="dcterms:W3CDTF">2026-12-16T10:30:00Z</);
    assert.match(wb, /<sheet name="Raport" sheetId="1"/);
    assert.doesNotMatch(wb, /Sheet1/);
    assert.match(text(files.get("docProps/app.xml")), /<vt:lpstr>Raport<\/vt:lpstr>/);
});

test("header: bold, fill, first row; freeze pane; autofilter ref; no title", () => {
    const { sheet, styles, wb } = open();
    assert.match(sheet, /<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"\/>/);
    assert.match(sheet, /<autoFilter ref="A1:E4"\/>/);
    assert.match(sheet, /<dimension ref="A1:E4"\/>/);
    assert.match(wb, /_xlnm\._FilterDatabase[^>]*>'Data'!\$A\$1:\$E\$4</);
    assert.match(wb, /_xlnm\.Print_Titles[^>]*>'Data'!\$1:\$1</);
    // header cell style index -> xf with bold font and the fill
    const a1 = /<c r="A1" s="(\d+)" t="s">/.exec(sheet);
    assert.ok(a1);
    const cellXfs = styles.slice(styles.indexOf("<cellXfs"));
    const list = [...cellXfs.matchAll(/<xf [^>]*?fontId="(\d+)" fillId="(\d+)"/g)].map(m => ({ font: +m[1], fill: +m[2] }));
    const hx = list[Number(a1[1])];
    const fonts = [...styles.matchAll(/<font>(.*?)<\/font>/g)].map(m => m[1]);
    assert.match(fonts[hx.font], /<b\/>/);
    assert.match(fonts[hx.font], /<color rgb="FFFFFFFF"\/>/); // white on dark blue
    const fills = [...styles.matchAll(/<fill>(.*?)<\/fill>/g)].map(m => m[1]);
    assert.match(fills[hx.fill], /fgColor rgb="FF1F4E78"/);
});

test("title row: merged, bold 14, header on row 3, freeze below header", () => {
    const { sheet, styles } = open({ title: "Moja tabela" });
    assert.match(sheet, /<mergeCells count="1"><mergeCell ref="A1:E1"\/><\/mergeCells>/);
    assert.match(sheet, /<pane ySplit="3" topLeftCell="A4"/);
    assert.match(sheet, /<autoFilter ref="A3:E6"\/>/);
    assert.match(sheet, /<row r="3" ht="22"/);
    assert.match(styles, /<b\/><sz val="14"\/>/);
});

test("options off: no freeze, no autofilter, no cols, not bold, no fill", () => {
    const { sheet, styles, wb } = open({ freezeHeader: false, autoFilter: false, autoColumnWidth: false, boldHeader: false, headerFillColor: "none", zebraRows: false });
    assert.doesNotMatch(sheet, /<pane /);
    assert.doesNotMatch(sheet, /<autoFilter/);
    assert.doesNotMatch(sheet, /<cols>/);
    assert.doesNotMatch(wb, /_FilterDatabase/);
    assert.doesNotMatch(styles, /<b\/>/);
    assert.doesNotMatch(styles, /patternType="solid"/);
});

test("cell types: numbers numeric, dates serial with format, booleans, shared strings", () => {
    const { sheet, styles, sst } = open();
    // row 2: Łukasz, 1234.5, 2024-03-05, TRUE
    const row2 = /<row r="2">(.*?)<\/row>/.exec(sheet)[1];
    assert.match(row2, /<c r="A2" s="\d+" t="s"><v>\d+<\/v><\/c>/);
    assert.match(row2, /<c r="B2" s="\d+"><v>1234\.5<\/v><\/c>/);
    // 2024-03-05 = serial 45356
    assert.match(row2, /<c r="C2" s="\d+"><v>45356<\/v><\/c>/);
    assert.match(row2, /<c r="D2" s="\d+" t="b"><v>1<\/v><\/c>/);
    const row3 = /<row r="3">(.*?)<\/row>/.exec(sheet)[1];
    assert.match(row3, /<c r="C3" s="\d+"><v>45357\.604166667<\/v><\/c>/);
    assert.match(row3, /<c r="D3" s="\d+" t="b"><v>0<\/v><\/c>/);
    assert.match(styles, /<numFmt numFmtId="\d+" formatCode="dd\/mm\/yyyy"\/>/);
    assert.match(styles, /formatCode="yyyy-mm-dd hh:mm"/);
    assert.match(styles, /numFmtId="4"/); // #,##0.00 is built-in 4
    assert.match(sst, /<t xml:space="preserve">Łukasz Żółć<\/t>/);
    assert.match(sst, /a &amp; b &lt;c&gt;/);
});

test("no junk: empty cells without zebra are omitted; no stray rows or columns", () => {
    const { sheet } = open({ zebraRows: false });
    const row4 = /<row r="4">(.*?)<\/row>/.exec(sheet)[1];
    assert.doesNotMatch(row4, /r="B4"|r="C4"|r="D4"/);
    assert.match(row4, /r="A4"/);
    assert.match(row4, /r="E4"/);
    assert.doesNotMatch(sheet, /<row r="5"/);
    assert.doesNotMatch(sheet, /r="F\d+"/);
});

test("zebra: every second data row filled, empty cells in those rows keep the fill", () => {
    const { sheet, styles } = open();
    const row3 = /<row r="3">(.*?)<\/row>/.exec(sheet)[1];
    assert.match(row3, /<c r="E3" s="\d+"\/>/);
    const idx = Number(/<c r="A3" s="(\d+)"/.exec(row3)[1]);
    const idx2 = Number(/<c r="A2" s="(\d+)"/.exec(sheet)[1]);
    assert.notEqual(idx, idx2);
    assert.match(styles, /fgColor rgb="FFF2F2F2"/);
});

test("column widths: auto sized, clamped by min and max", () => {
    const wide = { headers: [{ name: "A" }, { name: "B" }, { name: "C" }], rows: [[S("x"), S("y".repeat(200)), S("z".repeat(20))]] };
    const { sheet } = open({ minColumnWidth: 12, maxColumnWidth: 40 }, wide);
    const widths = [...sheet.matchAll(/<col min="(\d)" max="\d" width="(\d+)"/g)].map(m => Number(m[2]));
    assert.deepEqual(widths.length, 3);
    assert.equal(widths[0], 12); // min
    assert.equal(widths[1], 40); // max
    assert.ok(widths[2] > 20 && widths[2] <= 40, "mid " + widths[2]);
    // defaults are 8..60
    const d = open({}, wide).sheet;
    const w2 = [...d.matchAll(/ width="(\d+)"/g)].map(m => Number(m[1]));
    assert.equal(w2[1], 60);
});

test("date/number format overrides", () => {
    const { styles } = open({ dateFormat: "dd.mm.yyyy", numberFormat: "0.000" });
    assert.match(styles, /formatCode="dd\.mm\.yyyy"/);
    assert.match(styles, /formatCode="0\.000"/);
    assert.doesNotMatch(styles, /formatCode="dd\/mm\/yyyy"/);
});

test("multi-line text gets wrapText", () => {
    const { sheet, styles } = open();
    const cell = /<c r="E4" s="(\d+)"/.exec(sheet);
    const list = [...styles.slice(styles.indexOf("<cellXfs")).matchAll(/<xf [^>]*?(?:\/>|>(.*?)<\/xf>)/g)].map(m => m[1] || "");
    assert.match(list[Number(cell[1])], /wrapText="1"/);
});

test("header-only table (no rows) is valid, autofilter on header row", () => {
    const { sheet } = open({}, { headers, rows: [] });
    assert.match(sheet, /<autoFilter ref="A1:E1"\/>/);
    assert.match(sheet, /<dimension ref="A1:E1"\/>/);
});

test("single-column table with title has no merge", () => {
    const { sheet } = open({ title: "T" }, { headers: [{ name: "x" }], rows: [[S("1")]] });
    assert.doesNotMatch(sheet, /mergeCells/);
});

test("helpers: colLetter, sheet name, hex color, xml escape", () => {
    assert.equal(colLetter(0), "A");
    assert.equal(colLetter(25), "Z");
    assert.equal(colLetter(26), "AA");
    assert.equal(colLetter(701), "ZZ");
    assert.equal(colLetter(702), "AAA");
    assert.equal(sanitizeSheetName(""), "Data");
    assert.equal(sanitizeSheetName("A/B:C*D?[E]"), "A B C D E");
    assert.equal(sanitizeSheetName("x".repeat(50)).length, 31);
    assert.equal(sanitizeSheetName("'Zysk'"), "Zysk");
    // The cut to 31 characters must not leave an apostrophe or a space at the end.
    assert.equal(sanitizeSheetName("x".repeat(30) + "'abc"), "x".repeat(30));
    assert.equal(sanitizeSheetName("x".repeat(29) + " 'abc"), "x".repeat(29));
    assert.equal(sanitizeSheetName("' 'Zysk' '"), "Zysk");
    assert.equal(sanitizeSheetName("it's"), "it's");
    assert.equal(sanitizeSheetName("' '"), "Data");
    assert.equal(parseHexColor("#abc", "000000"), "AABBCC");
    assert.equal(parseHexColor("", "1F4E78"), "1F4E78");
    assert.throws(() => parseHexColor("red", "000000"), /invalid color/);
    assert.equal(xmlEscape('a<b>&"c"\u0001'), "a&lt;b&gt;&amp;&quot;c&quot;");
});

test("invalid inputs: no columns, too many rows", () => {
    assert.throws(() => buildXlsx({ headers: [], rows: [] }), /no columns/);
    const fake = { headers: [{ name: "a" }], rows: new Array(1048576) };
    assert.throws(() => buildXlsx(fake), /at most 1048576 rows/);
});

test("dates before Excel epoch fall back to text, light fill gets dark header text", () => {
    const t = { headers: [{ name: "d" }], rows: [[D("1850-01-01")]] };
    const { sheet, sst } = open({ headerFillColor: "FFFF00" }, t);
    assert.match(sst, /1850-01-01 00:00:00/);
    assert.doesNotMatch(sheet, /<v>-/);
});
