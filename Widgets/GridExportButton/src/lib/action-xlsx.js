import { buildXlsx } from "./xlsx.js";
import { downloadBytes } from "./download.js";
import { loadTable, requireName } from "./action-common.js";
import { sanitizeFileName, toBool, toInt, toStr } from "./util.js";

/** Core of the Export_Grid_To_Excel JavaScript action. */
export async function exportGridToExcel(p, deps = {}) {
    requireName(p.datagridName, "datagridName");
    const table = await loadTable(p, deps);
    if (table === null) return false;
    const bytes = buildXlsx(table, {
        sheetName: toStr(p.sheetName).trim(),
        title: toStr(p.title),
        boldHeader: toBool(p.boldHeader, true),
        headerFillColor: toStr(p.headerFillColor),
        freezeHeader: toBool(p.freezeHeader, true),
        autoFilter: toBool(p.autoFilter, true),
        autoColumnWidth: toBool(p.autoColumnWidth, true),
        minColumnWidth: toInt(p.minColumnWidth, 8),
        maxColumnWidth: toInt(p.maxColumnWidth, 60),
        zebraRows: toBool(p.zebraRows, true),
        dateFormat: toStr(p.dateFormat),
        numberFormat: toStr(p.numberFormat),
        now: deps.now || new Date()
    });
    const download = deps.downloadBytes || downloadBytes;
    download(
        bytes,
        sanitizeFileName(p.fileName, "xlsx"),
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    return true;
}
