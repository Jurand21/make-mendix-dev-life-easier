import * as fs from "fs";
import * as path from "path";
import { check, getProperties, Properties } from "../GridExportButton.editorConfig";
import type { GridExportButtonPreviewProps } from "../../typings/GridExportButtonProps";

// eslint-disable-next-line no-undef
const root = path.resolve(__dirname, "../..");
const doc = new DOMParser().parseFromString(
    fs.readFileSync(path.join(root, "src", "GridExportButton.xml"), "utf8"),
    "application/xml"
);

function fromXml(el: Element): Properties {
    return Array.from(el.children)
        .filter(c => c.localName === "propertyGroup")
        .map(g => ({
            caption: g.getAttribute("caption") ?? "",
            propertyGroups: fromXml(g),
            properties: Array.from(g.children)
                .filter(c => c.localName === "property" || c.localName === "systemProperty")
                .map(p => ({ key: p.getAttribute("key") ?? "", caption: p.getAttribute("key") ?? "" }))
        }))
        .map(g => ({ ...g, propertyGroups: g.propertyGroups.length ? g.propertyGroups : undefined }));
}

function defaults(): Properties {
    return fromXml(Array.from(doc.getElementsByTagName("properties"))[0]);
}

function keysOf(groups: Properties): string[] {
    return groups.flatMap(g => [...(g.properties ?? []).map(p => p.key), ...keysOf(g.propertyGroups ?? [])]);
}

const base = {
    datagridName: "dgOrders",
    format: "csv",
    separator: "semicolon",
    decimalSeparator: "auto",
    headerFillColor: "1F4E78",
    minColumnWidth: 8,
    maxColumnWidth: 60,
    autoColumnWidth: true,
    maxRows: 0
} as unknown as GridExportButtonPreviewProps;

const props = (extra: Record<string, unknown>): GridExportButtonPreviewProps =>
    ({ ...base, ...extra } as GridExportButtonPreviewProps);

describe("editorConfig getProperties", () => {
    it("shows the CSV properties and hides the Excel tab for csv", () => {
        const result = getProperties(props({ format: "csv" }), defaults());
        const keys = keysOf(result);
        expect(keys).toContain("separator");
        expect(keys).not.toContain("headerFillColor");
        expect(keys).not.toContain("sheetName");
        expect(result.map(t => t.caption)).toEqual(["General", "CSV", "Columns", "Events", "Accessibility"]);
    });

    it("shows the Excel properties and hides the CSV tab for xlsx", () => {
        const result = getProperties(props({ format: "xlsx" }), defaults());
        const keys = keysOf(result);
        expect(keys).toContain("headerFillColor");
        expect(keys).not.toContain("separator");
        expect(keys).not.toContain("decimalSeparator");
        expect(result.map(t => t.caption)).toEqual(["General", "Excel", "Columns", "Events", "Accessibility"]);
    });

    it("hides the column widths when auto column width is off", () => {
        const keys = keysOf(getProperties(props({ format: "xlsx", autoColumnWidth: false }), defaults()));
        expect(keys).not.toContain("minColumnWidth");
        expect(keys).not.toContain("maxColumnWidth");
        expect(keys).toContain("autoColumnWidth");
    });
});

describe("editorConfig check", () => {
    it("is clean for valid csv and xlsx settings", () => {
        expect(check(base)).toEqual([]);
        expect(check(props({ format: "xlsx" }))).toEqual([]);
    });

    it("reports an empty data grid name", () => {
        for (const name of ["", "   "]) {
            expect(check(props({ datagridName: name }))).toEqual([
                expect.objectContaining({ property: "datagridName", severity: "error" })
            ]);
        }
    });

    it("reports an invalid hex colour only for xlsx and accepts valid ones", () => {
        expect(check(props({ headerFillColor: "zzz" }))).toEqual([]);
        expect(check(props({ format: "xlsx", headerFillColor: "zzz" }))).toEqual([
            expect.objectContaining({ property: "headerFillColor", severity: "error" })
        ]);
        for (const ok of ["1F4E78", "#1f4e78", "abc", "none", ""]) {
            expect(check(props({ format: "xlsx", headerFillColor: ok }))).toEqual([]);
        }
    });

    it("reports a separator clash, negative rows and min above max width", () => {
        expect(check(props({ separator: "comma", decimalSeparator: "comma" }))).toEqual([
            expect.objectContaining({ property: "decimalSeparator" })
        ]);
        expect(check(props({ maxRows: -1 }))).toEqual([expect.objectContaining({ property: "maxRows" })]);
        expect(check(props({ format: "xlsx", minColumnWidth: 70 }))).toEqual([
            expect.objectContaining({ property: "minColumnWidth" })
        ]);
    });
});
