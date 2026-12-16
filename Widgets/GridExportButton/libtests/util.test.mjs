import test from "node:test";
import assert from "node:assert/strict";
import { Big } from "./big-stub.mjs";
import { projectTable, sanitizeFileName, selectColumns, toInt, parseNameList } from "../src/lib/util.js";

const H = ["Name", "Amount", "Date", "Notes"].map(name => ({ name }));

test("selectColumns: include/exclude by header, case-insensitive, grid order kept", () => {
    assert.deepEqual(selectColumns(H, "", ""), [0, 1, 2, 3]);
    assert.deepEqual(selectColumns(H, "notes, NAME", ""), [0, 3]);
    assert.deepEqual(selectColumns(H, "", " date ,notes"), [0, 1]);
    assert.deepEqual(selectColumns(H, "name,amount,date", "date"), [0, 1]);
    assert.deepEqual(selectColumns(H, "name,unknown", ""), [0]);
});

test("selectColumns: empty result throws with the available headers", () => {
    assert.throws(() => selectColumns(H, "zzz", ""), /No columns left.*"Name", "Amount"/);
    assert.throws(() => selectColumns(H, "", "name,amount,date,notes"), /No columns left/);
});

test("projectTable keeps selected columns in headers and rows", () => {
    const t = projectTable({ headers: H, rows: [[1, 2, 3, 4]] }, [1, 3]);
    assert.deepEqual(t.headers.map(h => h.name), ["Amount", "Notes"]);
    assert.deepEqual(t.rows, [[2, 4]]);
});

test("toInt handles Big, null, strings", () => {
    assert.equal(toInt(new Big(5)), 5);
    assert.equal(toInt(null), 0);
    assert.equal(toInt(undefined, 7), 7);
    assert.equal(toInt("12"), 12);
    assert.equal(toInt("abc", 3), 3);
});

test("parseNameList", () => {
    assert.deepEqual(parseNameList(" A, ,b ,"), ["a", "b"]);
});

test("sanitizeFileName", () => {
    assert.equal(sanitizeFileName("Raport 2024", "csv"), "Raport 2024.csv");
    assert.equal(sanitizeFileName("a/b\\c:d*e?.CSV", "csv"), "a_b_c_d_e_.csv");
    assert.equal(sanitizeFileName("", "xlsx"), "export.xlsx");
    assert.equal(sanitizeFileName("   ...", "xlsx"), "export.xlsx");
    assert.equal(sanitizeFileName("x.xlsx", "xlsx"), "x.xlsx");
});
