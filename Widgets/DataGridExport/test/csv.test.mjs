import test from "node:test";
import assert from "node:assert/strict";
import { buildCsv, encodeCsv, formatDate, neutralizeFormula, resolveDecimalSeparator, resolveSeparator, resolveQuoteMode } from "../src/lib/csv.js";
import { S, N, B, D, E } from "./helpers.mjs";

const headers = [{ name: "Imię i nazwisko" }, { name: "Kwota" }, { name: "Data" }, { name: "Aktywny" }];
const table = {
    headers,
    rows: [
        [S("Zażółć gęślą jaźń"), N(1234.5), D("2024-03-05"), B(true)],
        [S('Say "hi"; ok'), N(-0.25), D("2024-03-05T14:07:09"), B(false)],
        [S("line1\nline2"), E(), E(), E()]
    ]
};

test("default options: semicolon, header, minimal quoting, CRLF", () => {
    const csv = buildCsv(table, {});
    const lines = csv.split("\r\n");
    assert.equal(lines[0], "Imię i nazwisko;Kwota;Data;Aktywny");
    assert.equal(lines[1], "Zażółć gęślą jaźń;1234.5;2024-03-05;TRUE");
    assert.equal(lines[2], '"Say ""hi""; ok";-0.25;2024-03-05 14:07:09;FALSE');
    assert.equal(lines[3], '"line1\nline2";;;');
    assert.equal(lines[4], "");
    assert.ok(csv.endsWith("\r\n"));
});

test("separators: comma, tab, pipe change what needs quoting", () => {
    const t = { headers: [{ name: "a;b" }, { name: "c,d" }], rows: [[S("x\ty"), S("p|q")]] };
    assert.equal(buildCsv(t, { separator: "," }), 'a;b,"c,d"\r\nx\ty,p|q\r\n');
    assert.equal(buildCsv(t, { separator: "\t" }), 'a;b\tc,d\r\n"x\ty"\tp|q\r\n');
    assert.equal(buildCsv(t, { separator: "|" }), 'a;b|c,d\r\nx\ty|"p|q"\r\n');
});

test("quote mode all quotes every field including empty ones", () => {
    const csv = buildCsv(table, { quoteMode: "all" });
    assert.equal(csv.split("\r\n")[1], '"Zażółć gęślą jaźń";"1234.5";"2024-03-05";"TRUE"');
    assert.equal(csv.split("\r\n")[3], '"line1\nline2";"";"";""');
});

test("includeHeader false drops the header line", () => {
    const csv = buildCsv(table, { includeHeader: false });
    assert.ok(csv.startsWith("Zażółć"));
    assert.equal(csv.split("\r\n").length, 4);
});

test("decimal separator comma; large and tiny numbers never use exponent", () => {
    const t = { headers: [{ name: "n" }], rows: [[N(1234.5)], [N(1e21)], [N(1e-7)], [N(NaN)]] };
    const lines = buildCsv(t, { decimalSeparator: ",", includeHeader: false }).split("\r\n");
    assert.equal(lines[0], "1234,5");
    assert.equal(lines[1], "1000000000000000000000");
    assert.match(lines[2], /^0,0000001$/);
    assert.equal(lines[3], "");
});

test("date format patterns", () => {
    const d = new Date(Date.UTC(2024, 0, 9, 7, 4, 3));
    assert.equal(formatDate(d, "yyyy-MM-dd HH:mm:ss"), "2024-01-09 07:04:03");
    assert.equal(formatDate(d, "d.M.yy H:m:s"), "9.1.24 7:4:3");
    assert.equal(formatDate(d, "dd/MM/yyyy 'godz.' HH:mm"), "09/01/2024 godz. 07:04");
    const t = { headers: [{ name: "d" }], rows: [[D("2024-01-09T07:04:03")]] };
    assert.equal(buildCsv(t, { includeHeader: false, dateFormat: "dd.MM.yyyy" }), "09.01.2024\r\n");
});

test("date without time stays date-only, with grid format containing time keeps time", () => {
    const t = { headers: [{ name: "d" }], rows: [[D("2024-01-09")], [D("2024-01-09", "dd-mm-yyyy hh:mm")]] };
    assert.equal(buildCsv(t, { includeHeader: false }), "2024-01-09\r\n2024-01-09 00:00:00\r\n");
});

test("first field starting with ID is quoted (Excel SYLK guard)", () => {
    assert.equal(buildCsv({ headers: [{ name: "ID" }, { name: "x" }], rows: [] }, {}), '"ID";x\r\n');
    assert.equal(buildCsv({ headers: [{ name: "Name" }, { name: "ID" }], rows: [] }, {}), "Name;ID\r\n");
});

test("formula injection is neutralised for text but not for numbers", () => {
    assert.equal(neutralizeFormula("=SUM(A1)"), "'=SUM(A1)");
    assert.equal(neutralizeFormula("@cmd"), "'@cmd");
    assert.equal(neutralizeFormula("-12,5"), "-12,5");
    assert.equal(neutralizeFormula("+48 600"), "+48 600");
    assert.equal(neutralizeFormula("normal"), "normal");
    const t = { headers: [{ name: "a" }], rows: [[S("=1+1")], [N(-5)]] };
    assert.equal(buildCsv(t, { includeHeader: false }), "'=1+1\r\n-5\r\n");
    assert.equal(buildCsv(t, { includeHeader: false, neutralizeFormulas: false }), "=1+1\r\n-5\r\n");
});

test("empty table yields empty string, header-only works", () => {
    assert.equal(buildCsv({ headers: [], rows: [] }, {}), "");
    assert.equal(buildCsv({ headers, rows: [] }, {}), "Imię i nazwisko;Kwota;Data;Aktywny\r\n");
});

test("encoding: BOM default, none, utf-16le", () => {
    const bom = encodeCsv("ąę", "utf-8-bom");
    assert.deepEqual(Array.from(bom.slice(0, 3)), [0xef, 0xbb, 0xbf]);
    assert.equal(Buffer.from(bom.slice(3)).toString("utf8"), "ąę");
    assert.deepEqual(Array.from(encodeCsv("ąę", "")).slice(0, 3), [0xef, 0xbb, 0xbf]);
    const plain = encodeCsv("ąę", "utf-8");
    assert.equal(Buffer.from(plain).toString("utf8"), "ąę");
    assert.notEqual(plain[0], 0xef);
    const u16 = encodeCsv("ąb", "utf-16le");
    assert.deepEqual(Array.from(u16.slice(0, 2)), [0xff, 0xfe]);
    assert.equal(Buffer.from(u16.slice(2)).toString("utf16le"), "ąb");
    assert.throws(() => encodeCsv("x", "latin2"), /unsupported encoding/);
});

test("option resolution and validation", () => {
    assert.equal(resolveSeparator(""), ";");
    assert.equal(resolveSeparator("tab"), "\t");
    assert.equal(resolveSeparator("\\t"), "\t");
    assert.equal(resolveSeparator(","), ",");
    assert.throws(() => resolveSeparator("::"), /unsupported separator/);
    assert.equal(resolveDecimalSeparator("", ";"), ",");
    assert.equal(resolveDecimalSeparator("", ","), ".");
    assert.equal(resolveDecimalSeparator(".", ";"), ".");
    assert.throws(() => resolveDecimalSeparator(",", ","), /corrupt/);
    assert.throws(() => resolveDecimalSeparator("x", ";"), /must be/);
    assert.equal(resolveQuoteMode(""), "minimal");
    assert.equal(resolveQuoteMode("ALL"), "all");
    assert.throws(() => resolveQuoteMode("some"), /unsupported quoteMode/);
});

test("phone numbers and numbers stay unchanged, real formulas are still neutralised", () => {
    for (const plain of ["+48 600 100 200", "+48600100200", "+48 (22) 123-45-67", "+1-202-555-0100", "-12,5", "- 1 234,50", "+3.14", "+48 22/123 45 67"]) {
        assert.equal(neutralizeFormula(plain), plain);
    }
    for (const risky of ["=1+1", "+SUM(A1:A2)", "-A1", "+1+A1", "-2+3+cmd|' /C calc'!A0", "+48 600 ext. 5", "@SUM(1)", "\t=1", "\r=1", "+", "-", "+ ", "-()", "+1*2", "+1E5", "=HYPERLINK(\"http://x\")"]) {
        assert.equal(neutralizeFormula(risky), "'" + risky);
    }
    const t = { headers: [{ name: "Phone" }], rows: [[S("+48 600 100 200")], [S("+48 (22) 123-45-67")]] };
    assert.equal(buildCsv(t, { includeHeader: false }), "+48 600 100 200\r\n+48 (22) 123-45-67\r\n");
});

test("headers get the same formula protection as cells", () => {
    const t = { headers: [{ name: "=HYPERLINK(\"http://x\")" }, { name: "+cmd" }, { name: "Name" }, { name: "-5" }], rows: [] };
    assert.equal(buildCsv(t, {}), "\"'=HYPERLINK(\"\"http://x\"\")\";'+cmd;Name;-5\r\n");
    assert.equal(buildCsv(t, { neutralizeFormulas: false }), "\"=HYPERLINK(\"\"http://x\"\")\";+cmd;Name;-5\r\n");
});
