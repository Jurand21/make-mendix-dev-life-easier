export interface ExportDeps {
    win?: unknown;
    now?: Date;
    collectGridData?: (...args: unknown[]) => Promise<unknown>;
    downloadBytes?: (bytes: Uint8Array, fileName: string, mimeType: string) => void;
}
/** Resolves true on success and false when the grid export was cancelled. */
export function exportGridToCsv(params: Record<string, unknown>, deps?: ExportDeps): Promise<boolean>;
