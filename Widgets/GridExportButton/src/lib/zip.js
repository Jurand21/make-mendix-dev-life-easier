// Minimal ZIP writer: "store" method (no compression), CRC-32, UTF-8 names. Enough for an .xlsx package.

let crcTable = null;

/** The checksum that the ZIP format needs for every file. */
export function crc32(bytes) {
    if (!crcTable) {
        crcTable = new Uint32Array(256);
        for (let n = 0; n < 256; n++) {
            let c = n;
            for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
            crcTable[n] = c >>> 0;
        }
    }
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
}

/** ZIP files store the date and time in the old MS-DOS format. It starts in 1980. */
function dosDateTime(d) {
    const year = Math.max(1980, d.getUTCFullYear());
    const time = (d.getUTCHours() << 11) | (d.getUTCMinutes() << 5) | (d.getUTCSeconds() >> 1);
    const date = ((year - 1980) << 9) | ((d.getUTCMonth() + 1) << 5) | d.getUTCDate();
    return { time, date };
}

/** @param {Array<{name:string, data:Uint8Array}>} files @param {Date} [when] @returns {Uint8Array} */
export function createZip(files, when = new Date()) {
    const enc = new TextEncoder();
    const { time, date } = dosDateTime(when);
    const entries = files.map(f => ({
        name: enc.encode(f.name),
        data: f.data,
        crc: crc32(f.data),
        offset: 0
    }));
    let total = 22;
    for (const e of entries) total += 30 + e.name.length + e.data.length + 46 + e.name.length;
    if (total > 0xfffffff0 || entries.length > 0xffff)
        throw new Error("GridExport: the export is too large for a ZIP/XLSX file (4 GB limit).");

    const out = new Uint8Array(total);
    const view = new DataView(out.buffer);
    let p = 0;
    for (const e of entries) {
        e.offset = p;
        view.setUint32(p, 0x04034b50, true);
        view.setUint16(p + 4, 20, true);
        view.setUint16(p + 6, 0x0800, true); // UTF-8 names
        view.setUint16(p + 8, 0, true); // store
        view.setUint16(p + 10, time, true);
        view.setUint16(p + 12, date, true);
        view.setUint32(p + 14, e.crc, true);
        view.setUint32(p + 18, e.data.length, true);
        view.setUint32(p + 22, e.data.length, true);
        view.setUint16(p + 26, e.name.length, true);
        view.setUint16(p + 28, 0, true);
        out.set(e.name, p + 30);
        out.set(e.data, p + 30 + e.name.length);
        p += 30 + e.name.length + e.data.length;
    }
    const cdStart = p;
    for (const e of entries) {
        view.setUint32(p, 0x02014b50, true);
        view.setUint16(p + 4, 20, true);
        view.setUint16(p + 6, 20, true);
        view.setUint16(p + 8, 0x0800, true);
        view.setUint16(p + 10, 0, true);
        view.setUint16(p + 12, time, true);
        view.setUint16(p + 14, date, true);
        view.setUint32(p + 16, e.crc, true);
        view.setUint32(p + 20, e.data.length, true);
        view.setUint32(p + 24, e.data.length, true);
        view.setUint16(p + 28, e.name.length, true);
        view.setUint16(p + 30, 0, true);
        view.setUint16(p + 32, 0, true);
        view.setUint16(p + 34, 0, true);
        view.setUint16(p + 36, 0, true);
        view.setUint32(p + 38, 0, true);
        view.setUint32(p + 42, e.offset, true);
        out.set(e.name, p + 46);
        p += 46 + e.name.length;
    }
    const cdSize = p - cdStart;
    view.setUint32(p, 0x06054b50, true);
    view.setUint16(p + 4, 0, true);
    view.setUint16(p + 6, 0, true);
    view.setUint16(p + 8, entries.length, true);
    view.setUint16(p + 10, entries.length, true);
    view.setUint32(p + 12, cdSize, true);
    view.setUint32(p + 16, cdStart, true);
    view.setUint16(p + 20, 0, true);
    return out;
}
