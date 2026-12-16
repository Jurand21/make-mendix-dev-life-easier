import { collectGridData } from "./grid.js";
import { projectTable, selectColumns, toInt, toStr } from "./util.js";

export function requireName(value, what) {
    if (toStr(value).trim() === "") throw new Error(`GridExport: parameter ${what} is empty.`);
}

export async function loadTable(p, deps) {
    const maxRows = Math.max(0, toInt(p.maxRows, 0));
    const collect = deps.collectGridData || collectGridData;
    const table = await collect(p.datagridName, { maxRows, fileName: p.fileName, sheetName: p.sheetName }, deps.win);
    if (table.aborted) return null;
    const indexes = selectColumns(table.headers, p.includeColumns, p.excludeColumns);
    return projectTable(table, indexes);
}

