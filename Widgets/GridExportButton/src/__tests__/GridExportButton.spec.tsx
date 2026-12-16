import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ReactElement } from "react";
import { GridExportButton } from "../GridExportButton";
import { preview } from "../GridExportButton.editorPreview";
import type { GridExportButtonContainerProps } from "../../typings/GridExportButtonProps";

const REGISTRY = "com.mendix.widgets.web.datagrid.export";
const S = (v: string): { t: string; v: string } => ({ t: "s", v });
const N = (v: number, z?: string): { t: string; v: number; z?: string } => ({ t: "n", v, z });

const headers = [
    { name: "Name", type: "String" },
    { name: "Amount", type: "Decimal" },
    { name: "Actions", type: "String" }
];
const rows = [
    [S("Alpha"), N(1.5), S("x")],
    [S("Beta"), N(2), S("y")]
];

/** A Data Grid 2 export controller that can be held back to observe the busy state. */
function controller(
    gate?: Promise<void>,
    fail?: Error
): { exportData: (handler: (req: unknown) => void) => Promise<void> } {
    return {
        async exportData(handler: (req: unknown) => void) {
            const listeners: Record<string, Array<(arg?: unknown) => void>> = {};
            handler({
                on: (ev: string, cb: (arg?: unknown) => void) => (listeners[ev] ||= []).push(cb),
                abort: jest.fn()
            });
            if (gate) {
                await gate;
            }
            if (fail) {
                throw fail;
            }
            listeners.headers.forEach(f => f(headers));
            listeners.data.forEach(f => f(rows));
            listeners.end.forEach(f => f());
        }
    };
}

function install(grids: Record<string, ReturnType<typeof controller>>): void {
    (window as unknown as Record<string, unknown>)[REGISTRY] = new Map(Object.entries(grids));
}

const value = <T,>(v: T): never => ({ status: "available", value: v } as never);
const action = (canExecute = true): { canExecute: boolean; isExecuting: boolean; execute: jest.Mock } => ({
    canExecute,
    isExecuting: false,
    execute: jest.fn()
});

function makeProps(
    extra: Partial<Record<keyof GridExportButtonContainerProps, unknown>> = {}
): GridExportButtonContainerProps {
    return {
        name: "btn",
        class: "my-class",
        style: { margin: 1 },
        tabIndex: 3,
        datagridName: "dgOrders",
        caption: value("Export"),
        format: "csv",
        buttonStyle: "primary",
        fileName: value("orders"),
        separator: "semicolon",
        includeHeader: true,
        encoding: "utf8bom",
        quoteMode: "minimal",
        csvDateFormat: "",
        decimalSeparator: "auto",
        sheetName: value("Orders"),
        title: undefined,
        freezeHeader: true,
        autoFilter: true,
        zebraRows: true,
        boldHeader: true,
        headerFillColor: "1F4E78",
        autoColumnWidth: true,
        minColumnWidth: 8,
        maxColumnWidth: 60,
        xlsxDateFormat: "",
        numberFormat: "",
        includeColumns: "",
        excludeColumns: "Actions",
        maxRows: 0,
        busyText: value("Exporting…"),
        ...extra
    } as unknown as GridExportButtonContainerProps;
}

interface Download {
    fileName: string;
    type: string;
    bytes: Uint8Array;
}
let downloads: Download[];
let blobs: Blob[];

function readBlob(blob: Blob): Promise<Uint8Array> {
    return new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
        reader.readAsArrayBuffer(blob);
    });
}

beforeEach(() => {
    downloads = [];
    blobs = [];
    URL.createObjectURL = jest.fn((blob: Blob) => {
        blobs.push(blob);
        return `blob:${blobs.length}`;
    }) as never;
    URL.revokeObjectURL = jest.fn();
    jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
        downloads.push({ fileName: this.download, type: blobs[blobs.length - 1].type, bytes: new Uint8Array() });
    });
});

afterEach(() => {
    delete (window as unknown as Record<string, unknown>)[REGISTRY];
    jest.restoreAllMocks();
});

const button = (): HTMLButtonElement => screen.getByRole("button") as HTMLButtonElement;

function ui(props: GridExportButtonContainerProps): ReactElement {
    return <GridExportButton {...props} />;
}

describe("GridExportButton rendering", () => {
    it("renders an Atlas button with class, style, tabIndex and caption", () => {
        render(ui(makeProps()));
        expect(button().className).toBe("btn mx-button btn-primary my-class");
        expect(button().style.margin).toBe("1px");
        expect(button().tabIndex).toBe(3);
        expect(button().textContent).toBe("Export");
        expect(button().disabled).toBe(false);
        expect(button().getAttribute("aria-busy")).toBe("false");
    });

    it("uses the aria label and renders a glyph icon", () => {
        render(
            ui(
                makeProps({
                    ariaLabel: value("Export orders"),
                    icon: value({ type: "glyph", iconClass: "glyphicon-download" })
                })
            )
        );
        expect(button().getAttribute("aria-label")).toBe("Export orders");
        expect(button().querySelector("span")?.className).toContain("glyphicon-download");
    });

    it("editor preview shows a button with the caption", () => {
        const { container } = render(
            preview({ caption: "Download", buttonStyle: "success", icon: undefined } as never)
        );
        expect(container.querySelector("button")?.textContent).toBe("Download");
        expect(container.querySelector("button")?.className).toContain("btn-success");
    });
});

describe("GridExportButton click flow", () => {
    it("exports CSV from the grid with the BOM, separator, excluded column, file name and onSuccess", async () => {
        install({ dgOrders: controller() });
        const onSuccess = action();
        const onError = action();
        render(ui(makeProps({ onSuccess, onError })));
        fireEvent.click(button());
        await waitFor(() => expect(onSuccess.execute).toHaveBeenCalledTimes(1));
        expect(onError.execute).not.toHaveBeenCalled();
        expect(downloads).toHaveLength(1);
        expect(downloads[0].fileName).toBe("orders.csv");
        expect(downloads[0].type).toContain("text/csv");
        const bytes = await readBlob(blobs[0]);
        expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
        expect(new TextDecoder().decode(bytes.slice(3))).toBe("Name;Amount\r\nAlpha;1,5\r\nBeta;2\r\n");
        expect(button().disabled).toBe(false);
    });

    it("exports a real xlsx (zip) with the sheet name when the format is xlsx", async () => {
        install({ dgOrders: controller() });
        const onSuccess = action();
        render(ui(makeProps({ format: "xlsx", onSuccess })));
        fireEvent.click(button());
        await waitFor(() => expect(onSuccess.execute).toHaveBeenCalled());
        expect(downloads[0].fileName).toBe("orders.xlsx");
        expect(downloads[0].type).toBe("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        const bytes = await readBlob(blobs[0]);
        expect(Array.from(bytes.slice(0, 4))).toEqual([0x50, 0x4b, 0x03, 0x04]);
        const raw = new TextDecoder("latin1").decode(bytes);
        expect(raw).toContain("xl/worksheets/sheet1.xml");
        expect(raw).toContain("Orders");
        expect(raw).toContain("Alpha");
        expect(raw).not.toContain("Actions");
    });

    it("is disabled and aria-busy with the busy text while exporting, then recovers", async () => {
        let open!: () => void;
        install({ dgOrders: controller(new Promise<void>(r => (open = r))) });
        render(ui(makeProps()));
        fireEvent.click(button());
        await waitFor(() => expect(button().disabled).toBe(true));
        expect(button().getAttribute("aria-busy")).toBe("true");
        expect(button().textContent).toBe("Exporting…");
        fireEvent.click(button());
        await act(async () => open());
        await waitFor(() => expect(button().disabled).toBe(false));
        expect(button().textContent).toBe("Export");
        expect(downloads).toHaveLength(1);
    });

    it("shows an alert and runs onError when the grid is not on the page", async () => {
        install({});
        const onSuccess = action();
        const onError = action();
        render(ui(makeProps({ onSuccess, onError })));
        fireEvent.click(button());
        const alert = await screen.findByRole("alert");
        expect(alert.textContent).toContain('no Data Grid 2 named "dgOrders"');
        expect(onError.execute).toHaveBeenCalledTimes(1);
        expect(onSuccess.execute).not.toHaveBeenCalled();
        expect(button().disabled).toBe(false);
        expect(downloads).toHaveLength(0);
    });

    it("shows the error when the grid throws and clears it on the next successful export", async () => {
        install({ dgOrders: controller(undefined, new Error("boom")) });
        render(ui(makeProps()));
        fireEvent.click(button());
        expect((await screen.findByRole("alert")).textContent).toBe("boom");
        install({ dgOrders: controller() });
        fireEvent.click(button());
        await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
        await waitFor(() => expect(downloads).toHaveLength(1));
    });

    it("does not execute actions that cannot execute", async () => {
        install({ dgOrders: controller() });
        const onSuccess = action(false);
        render(ui(makeProps({ onSuccess })));
        fireEvent.click(button());
        await waitFor(() => expect(downloads).toHaveLength(1));
        expect(onSuccess.execute).not.toHaveBeenCalled();
        install({});
        const onError = action(false);
        render(ui(makeProps({ onError })));
        fireEvent.click(screen.getAllByRole("button")[1]);
        await screen.findByRole("alert");
        expect(onError.execute).not.toHaveBeenCalled();
    });

    it("limits the rows with maxRows", async () => {
        install({ dgOrders: controller() });
        render(ui(makeProps({ maxRows: 1 })));
        fireEvent.click(button());
        await waitFor(() => expect(blobs).toHaveLength(1));
        const text = new TextDecoder().decode((await readBlob(blobs[0])).slice(3));
        expect(text).toBe("Name;Amount\r\nAlpha;1,5\r\n");
    });
});
