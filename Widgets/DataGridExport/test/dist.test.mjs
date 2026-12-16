// Runs the real files from dist/ (as Studio Pro would load them), with the two Mendix imports stripped
// and a fake browser (window registry, document, Blob, URL.createObjectURL).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolveObjectURL } from "node:buffer";
import { Big } from "./big-stub.mjs";
import { fakeController, readZip, text, assertWellFormed, S, N, B, D, E } from "./helpers.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const actionsDir = join(root, "dist", "javascriptsource", "gridexport", "actions");
const tmp = mkdtempSync(join(tmpdir(), "gridexport-"));

async function load(name) {
    const src = readFileSync(join(actionsDir, name + ".js"), "utf8");
    assert.match(src, /^import "mx-global";\nimport \{ Big \} from "big\.js";$/m);
    assert.match(src, /\/\/ BEGIN EXTRA CODE[\s\S]*\/\/ END EXTRA CODE/);
    assert.match(src, /\/\/ BEGIN USER CODE[\s\S]*\/\/ END USER CODE/);
    const stripped = src.replace(/^import .*$/gm, "");
    const file = join(tmp, name + ".mjs");
    writeFileSync(file, stripped);
    return (await import(pathToFileURL(file).href))[name];
}

const headers = [{ name: "Imię", type: "String" }, { name: "Kwota", type: "Decimal" }, { name: "Data", type: "DateTime" }, { name: "Aktywny", type: "Boolean" }];
const rows = [
    [S("Łukasz"), N(1234.5, "#,##0.00"), D("2024-03-05", "dd/mm/yyyy"), B(true)],
    [S("Zażółć; \"x\""), N(7), D("2024-03-06T14:30:00", "yyyy-mm-dd hh:mm"), B(false)],
    [S("Ola"), E(), E(), E()]
];

function installBrowser() {
    const downloads = [];
    globalThis.window = { "com.mendix.widgets.web.datagrid.export": new Map([["grid1", fakeController({ headers, rows })]]) };
    globalThis.document = {
        body: { appendChild() {} },
        createElement: () => ({ style: {}, click() { downloads.push({ href: this.href, name: this.download }); }, parentNode: null })
    };
    return downloads;
}

test("dist Export_Grid_To_CSV downloads a BOM + semicolon CSV", async () => {
    const downloads = installBrowser();
    const fn = await load("Export_Grid_To_CSV");
    const ok = await fn("grid1", "klienci", "", true, "", "", "", "", "", "", new Big(0));
    assert.equal(ok, true);
    assert.equal(downloads.length, 1);
    assert.equal(downloads[0].name, "klienci.csv");
    const blob = resolveObjectURL(downloads[0].href);
    const bytes = Buffer.from(await blob.arrayBuffer());
    assert.deepEqual([...bytes.subarray(0, 3)], [0xef, 0xbb, 0xbf]);
    assert.equal(
        bytes.subarray(3).toString("utf8"),
        'Imię;Kwota;Data;Aktywny\r\nŁukasz;1234,5;2024-03-05;TRUE\r\n"Zażółć; ""x""";7;2024-03-06 14:30:00;FALSE\r\nOla;;;\r\n'
    );
});

test("dist Export_Grid_To_Excel downloads a valid xlsx", async () => {
    const downloads = installBrowser();
    const fn = await load("Export_Grid_To_Excel");
    const ok = await fn("grid1", "zestawienie", "Klienci", "Lista klientów", true, "", true, true, true, new Big(0), new Big(0), true, "", "", "", "", new Big(0));
    assert.equal(ok, true);
    assert.equal(downloads[0].name, "zestawienie.xlsx");
    const bytes = Buffer.from(await resolveObjectURL(downloads[0].href).arrayBuffer());
    const files = readZip(bytes);
    for (const [n, f] of files) {
        assert.ok(f.crcOk, n);
        if (n.endsWith(".xml") || n.endsWith(".rels")) assertWellFormed(text(f), n);
    }
    const sheet = text(files.get("xl/worksheets/sheet1.xml"));
    assert.match(sheet, /<pane ySplit="3"/);
    assert.match(sheet, /<autoFilter ref="A3:D6"\/>/);
    assert.match(text(files.get("xl/workbook.xml")), /name="Klienci"/);
    assert.match(text(files.get("xl/sharedStrings.xml")), /Lista klientów/);
    writeFileSync(join(tmp, "last.xlsx"), bytes);
});

test("dist actions throw clear errors", async () => {
    installBrowser();
    const csv = await load("Export_Grid_To_CSV");
    await assert.rejects(csv("missing", "a", "", true, "", "", "", "", "", "", new Big(0)), /no Data Grid 2 named "missing".*grid1/);
    await assert.rejects(csv("", "a", "", true, "", "", "", "", "", "", new Big(0)), /datagridName is empty/);
    const xl = await load("Export_Grid_To_Excel");
    await assert.rejects(xl("grid1", "a", "", "", true, "zzz", true, true, true, null, null, true, "", "", "", "", null), /invalid color/);
});

test("dist files declare the documented signatures", () => {
    for (const [name, count] of [["Export_Grid_To_CSV", 11], ["Export_Grid_To_Excel", 17]]) {
        const src = readFileSync(join(actionsDir, name + ".js"), "utf8");
        const sig = new RegExp(`export async function ${name}\\(([^)]*)\\)`).exec(src);
        assert.ok(sig, name);
        assert.equal(sig[1].split(",").length, count);
        assert.equal((src.slice(src.indexOf("// END EXTRA CODE")).match(/^ \* @param /gm) || []).length, count);
        assert.match(src, /@returns \{Promise\.<boolean>\}/);
    }
});
