// The export library has one source: ../DataGridExport/src/lib (tests: ../DataGridExport/test).
// This script copies it here, because the widget build only reads files inside this folder.
//   node scripts/sync-lib.mjs           copy
//   node scripts/sync-lib.mjs --check   fail when a copy differs (runs before the tests and the build)
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(root, "..", "DataGridExport");
const check = process.argv.includes("--check");
const read = file => (existsSync(file) ? readFileSync(file, "utf8").replace(/\r\n/g, "\n") : undefined);

if (!existsSync(source)) {
    console.log("sync-lib: ../DataGridExport is not here, using the copies as they are.");
    process.exit(0);
}

const pairs = [
    ["src/lib", "src/lib", name => name.endsWith(".js")],
    // dist.test.mjs checks the generated JavaScript actions, which only the source folder has.
    ["test", "libtests", name => name.endsWith(".mjs") && name !== "dist.test.mjs"]
];
const changed = [];
for (const [from, to, wanted] of pairs) {
    const names = readdirSync(join(source, from)).filter(wanted);
    for (const name of names) {
        const text = read(join(source, from, name));
        if (text !== read(join(root, to, name))) {
            changed.push(`${to}/${name}`);
            if (!check) writeFileSync(join(root, to, name), text);
        }
    }
    for (const name of readdirSync(join(root, to)).filter(wanted)) {
        if (!names.includes(name)) throw new Error(`sync-lib: ${to}/${name} has no source in DataGridExport/${from}.`);
    }
}
if (check && changed.length > 0) {
    console.error(`sync-lib: these copies differ from DataGridExport: ${changed.join(", ")}`);
    console.error("Change the file in Widgets/DataGridExport, then run: npm run sync:lib");
    process.exit(1);
}
console.log(changed.length > 0 ? `sync-lib: updated ${changed.join(", ")}` : "sync-lib: the copies are up to date.");
