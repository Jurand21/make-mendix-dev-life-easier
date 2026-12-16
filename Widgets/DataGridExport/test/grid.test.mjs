import test from "node:test";
import assert from "node:assert/strict";
import { collectGridData } from "../src/lib/grid.js";
import { exportGridToCsv } from "../src/lib/action-csv.js";
import { exportGridToExcel } from "../src/lib/action-xlsx.js";
import { Big } from "./big-stub.mjs";
import { fakeController, fakeWindow, readZip, text, S, N, E } from "./helpers.mjs";

const headers = [
    { name: "Nazwa", type: "String" },
    { name: "Ilość", type: "Decimal" },
    { name: "Uwagi", type: "String" }
];
const makeRows = n => Array.from({ length: n }, (_, i) => [S("Pozycja " + i), N(i), i % 2 ? E() : S("ok")]);

test("collectGridData reads all chunks", async () => {
    const win = fakeWindow({ grid1: fakeController({ headers, rows: makeRows(35) }) });
    const t = await collectGridData("grid1", { chunkSize: 10 }, win);
    assert.equal(t.rows.length, 35);
    assert.equal(t.headers.length, 3);
    assert.equal(t.truncated, false);
    assert.equal(t.aborted, false);
});

test("maxRows stops early, trims rows and marks truncated", async () => {
    const win = fakeWindow({ g: fakeController({ headers, rows: makeRows(100) }) });
    const t = await collectGridData("g", { maxRows: 25, chunkSize: 10 }, win);
    assert.equal(t.rows.length, 25);
    assert.equal(t.rows[24][0].v, "Pozycja 24");
    assert.equal(t.truncated, true);
    assert.equal(t.aborted, false);
});

test("maxRows equal to total is not truncated", async () => {
    const win = fakeWindow({ g: fakeController({ headers, rows: makeRows(20) }) });
    const t = await collectGridData("g", { maxRows: 20, chunkSize: 10 }, win);
    assert.equal(t.rows.length, 20);
    assert.equal(t.truncated, false);
});

test("empty grid still returns headers", async () => {
    const win = fakeWindow({ g: fakeController({ headers, rows: [] }) });
    const t = await collectGridData("g", {}, win);
    assert.equal(t.rows.length, 0);
    assert.equal(t.headers.length, 3);
});

test("errors: empty name, no registry, unknown grid (lists known), datasource not ready", async () => {
    assert.throws(() => collectGridData("  ", {}, fakeWindow({})), /datagridName is empty/);
    assert.throws(() => collectGridData("x", {}, {}), /registry was not found/);
    assert.throws(() => collectGridData("nope", {}, fakeWindow({ a: {}, b: {} })), /no Data Grid 2 named "nope".*Grids found: a, b/);
    await assert.rejects(collectGridData("g", {}, fakeWindow({ g: fakeController({ headers, rows: [], hasDatasource: false }) })), /did not deliver data/);
});

test("user abort (grid cancelled) is reported as aborted", async () => {
    const ctl = {
        async exportData(handler) {
            handler({ on(ev, cb) { if (ev === "abort") setTimeout(cb, 0); }, abort() {} });
            await new Promise(r => setTimeout(r, 5));
        }
    };
    const t = await collectGridData("g", {}, fakeWindow({ g: ctl }));
    assert.equal(t.aborted, true);
});

test("exportGridToCsv end to end with fake grid: include/exclude, header, download name and bytes", async () => {
    const win = fakeWindow({ g: fakeController({ headers, rows: makeRows(3) }) });
    let got;
    const ok = await exportGridToCsv(
        { datagridName: "g", fileName: "Raport:1.csv", separator: "", includeHeader: true, encoding: "", quoteMode: "", dateFormat: "", decimalSeparator: "", includeColumns: "", excludeColumns: "uwagi", maxRows: new Big(2) },
        { win, downloadBytes: (bytes, name, mime) => (got = { bytes, name, mime }) }
    );
    assert.equal(ok, true);
    assert.equal(got.name, "Raport_1.csv");
    assert.equal(got.mime, "text/csv;charset=utf-8");
    assert.deepEqual(Array.from(got.bytes.slice(0, 3)), [0xef, 0xbb, 0xbf]);
    assert.equal(Buffer.from(got.bytes.slice(3)).toString("utf8"), "Nazwa;Ilość\r\nPozycja 0;0\r\nPozycja 1;1\r\n");
});

test("exportGridToCsv validates parameters before touching the grid", async () => {
    const deps = { win: fakeWindow({}), downloadBytes: () => assert.fail("must not download") };
    await assert.rejects(exportGridToCsv({ datagridName: "", fileName: "a" }, deps), /datagridName is empty/);
    await assert.rejects(exportGridToCsv({ datagridName: "g", separator: ";", decimalSeparator: ";" }, deps), /decimalSeparator must be/);
    await assert.rejects(exportGridToCsv({ datagridName: "g", separator: ",", decimalSeparator: "," }, deps), /corrupt/);
    await assert.rejects(exportGridToCsv({ datagridName: "g", encoding: "koi8" }, { ...deps, win: fakeWindow({ g: fakeController({ headers, rows: [] }) }) }), /unsupported encoding/);
});

test("exportGridToExcel end to end with fake grid", async () => {
    const win = fakeWindow({ g: fakeController({ headers, rows: makeRows(12) }) });
    let got;
    const ok = await exportGridToExcel(
        { datagridName: "g", fileName: "plik", sheetName: "Zestawienie", title: "Tytuł", boldHeader: true, headerFillColor: "", freezeHeader: true, autoFilter: true, autoColumnWidth: true, minColumnWidth: new Big(0), maxColumnWidth: null, zebraRows: true, dateFormat: "", numberFormat: "", includeColumns: "nazwa, ilość", excludeColumns: "", maxRows: null },
        { win, now: new Date("2026-01-02T03:04:05Z"), downloadBytes: (bytes, name, mime) => (got = { bytes, name, mime }) }
    );
    assert.equal(ok, true);
    assert.equal(got.name, "plik.xlsx");
    assert.match(got.mime, /spreadsheetml\.sheet$/);
    const files = readZip(got.bytes);
    const sheet = text(files.get("xl/worksheets/sheet1.xml"));
    assert.match(sheet, /<autoFilter ref="A3:B15"\/>/);
    assert.match(text(files.get("xl/workbook.xml")), /name="Zestawienie"/);
    assert.doesNotMatch(sheet, /r="C\d+"/);
});

test("grid cancelled returns false and downloads nothing", async () => {
    const ctl = { async exportData(h) { h({ on(ev, cb) { if (ev === "abort") setTimeout(cb, 0); }, abort() {} }); await new Promise(r => setTimeout(r, 5)); } };
    const r = await exportGridToExcel({ datagridName: "g" }, { win: fakeWindow({ g: ctl }), downloadBytes: () => assert.fail("no download") });
    assert.equal(r, false);
});
