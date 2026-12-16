// Writes samples/sample.csv and samples/sample.xlsx from fake grid data (Polish characters, numbers, dates, empty values).
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildCsv, encodeCsv } from "../src/lib/csv.js";
import { buildXlsx } from "../src/lib/xlsx.js";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "samples");
mkdirSync(out, { recursive: true });

const S = (v, z) => ({ t: "s", v, ...(z ? { z } : {}) });
const N = (v, z) => ({ t: "n", v, z });
const B = v => ({ t: "b", v });
const D = (iso, z) => ({ t: "d", v: new Date(iso + "Z"), z }); // wall clock in UTC fields, like the grid delivers
const E = () => ({ t: "s", v: "" });

const headers = ["Nr zamówienia", "Klient", "Miasto", "Kwota netto", "Rabat", "Data zamówienia", "Zrealizowano", "Opłacone", "Uwagi"].map(name => ({ name }));
const clients = [
    ["Zakłady Mięsne Łukasz Żółć", "Łódź"],
    ["Gżegżółka Sp. z o.o.", "Gdańsk"],
    ["Świętokrzyska Piekarnia „Ząbek”", "Kielce"],
    ["Ośrodek Wypoczynkowy Źródło", "Zakopane"],
    ["Księgarnia Pod Jaźnią", "Wrocław"],
    ["Paweł & Synowie", "Poznań"]
];
const notes = ["", "Pilne; dostawa do 12:00", 'Klient prosi o "fakturę VAT"', "", "Pierwsza linia\nDruga linia", "=SUM(A1:A2)"];
const rows = [];
for (let i = 0; i < 24; i++) {
    const [client, city] = clients[i % clients.length];
    const day = 1 + (i % 28);
    rows.push([
        S("ZAM/2026/" + String(1001 + i).padStart(5, "0")),
        S(client),
        S(city),
        N(Math.round((120 + i * 173.37) * 100) / 100, "#,##0.00"),
        i % 3 === 0 ? E() : N((i % 5) / 100, "0.00%"),
        D(`2026-03-${String(day).padStart(2, "0")}`, "dd.mm.yyyy"),
        i % 4 === 0 ? E() : D(`2026-04-${String(day).padStart(2, "0")}T${String(8 + (i % 9)).padStart(2, "0")}:${i % 2 ? "30" : "05"}:00`, "dd.mm.yyyy hh:mm"),
        B(i % 2 === 0),
        i % 7 === 0 ? E() : S(notes[i % notes.length])
    ]);
}
const table = { headers, rows };

writeFileSync(
    join(out, "sample.csv"),
    encodeCsv(buildCsv(table, { separator: ";", decimalSeparator: ",", includeHeader: true, quoteMode: "minimal", dateFormat: "dd.MM.yyyy HH:mm" }), "utf-8-bom")
);
writeFileSync(
    join(out, "sample.xlsx"),
    buildXlsx(table, { sheetName: "Zamówienia", title: "Zamówienia – marzec 2026", now: new Date() })
);
console.log("wrote", join(out, "sample.csv"), "and", join(out, "sample.xlsx"));
