import { ExportDeps } from "./action-csv";
/** Resolves true on success and false when the grid export was cancelled. */
export function exportGridToExcel(params: Record<string, unknown>, deps?: ExportDeps): Promise<boolean>;
