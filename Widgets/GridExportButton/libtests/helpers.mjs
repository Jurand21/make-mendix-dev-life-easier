import { crc32 as zlibCrc32, inflateRawSync } from "node:zlib";

/** Independent ZIP reader used only in tests. Returns Map(name -> {data: Buffer, crcOk, method}). */
export function readZip(bytes) {
    const buf = Buffer.from(bytes);
    // EOCD
    let eocd = -1;
    for (let i = buf.length - 22; i >= 0; i--) {
        if (buf.readUInt32LE(i) === 0x06054b50) {
            eocd = i;
            break;
        }
    }
    if (eocd < 0) throw new Error("no EOCD");
    const count = buf.readUInt16LE(eocd + 10);
    const cdSize = buf.readUInt32LE(eocd + 12);
    const cdOffset = buf.readUInt32LE(eocd + 16);
    if (cdOffset + cdSize !== eocd) throw new Error("central directory size/offset mismatch");
    const files = new Map();
    let p = cdOffset;
    for (let i = 0; i < count; i++) {
        if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("bad central header");
        const method = buf.readUInt16LE(p + 10);
        const crc = buf.readUInt32LE(p + 16);
        const csize = buf.readUInt32LE(p + 20);
        const usize = buf.readUInt32LE(p + 24);
        const nlen = buf.readUInt16LE(p + 28);
        const xlen = buf.readUInt16LE(p + 30);
        const clen = buf.readUInt16LE(p + 32);
        const lho = buf.readUInt32LE(p + 42);
        const name = buf.toString("utf8", p + 46, p + 46 + nlen);
        if (buf.readUInt32LE(lho) !== 0x04034b50) throw new Error("bad local header for " + name);
        const lnlen = buf.readUInt16LE(lho + 26);
        const lxlen = buf.readUInt16LE(lho + 28);
        const start = lho + 30 + lnlen + lxlen;
        let data = buf.subarray(start, start + csize);
        if (method === 8) data = inflateRawSync(data);
        else if (method !== 0) throw new Error("unsupported method " + method);
        if (data.length !== usize) throw new Error("size mismatch for " + name);
        files.set(name, { data, crcOk: zlibCrc32(data) === crc, method });
        p += 46 + nlen + xlen + clen;
    }
    return files;
}

/** Minimal XML well-formedness check: balanced tags, one root, attributes quoted. Throws on error. */
export function assertWellFormed(xml, label = "xml") {
    const body = xml.replace(/^<\?xml[^>]*\?>\s*/, "");
    const re = /<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[\w:.-]+="[^"]*")*)\s*(\/?)>/g;
    const stack = [];
    let last = 0;
    let roots = 0;
    let m;
    while ((m = re.exec(body))) {
        const between = body.slice(last, m.index);
        if (/[<>]/.test(between)) throw new Error(`${label}: stray angle bracket near ${m.index}`);
        if (/&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);)/i.test(between)) throw new Error(`${label}: bad entity in text`);
        last = re.lastIndex;
        const [, close, name, , self] = m;
        if (close) {
            const open = stack.pop();
            if (open !== name) throw new Error(`${label}: expected </${open}> got </${name}>`);
        } else if (!self) {
            if (stack.length === 0) roots++;
            stack.push(name);
        } else if (stack.length === 0) roots++;
    }
    if (body.slice(last).trim() !== "") throw new Error(`${label}: trailing garbage`);
    if (stack.length) throw new Error(`${label}: unclosed <${stack.pop()}>`);
    if (roots !== 1) throw new Error(`${label}: ${roots} roots`);
    // control chars not allowed in XML 1.0
    if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(xml)) throw new Error(`${label}: control character`);
}

export const text = f => f.data.toString("utf8");

// Cell factories matching Data Grid 2 cell-readers.
export const S = (v, z) => ({ t: "s", v, ...(z ? { z } : {}) });
export const N = (v, z) => ({ t: "n", v, z });
export const B = v => ({ t: "b", v });
/** Date as the grid delivers it: wall clock in the UTC fields. */
export const D = (iso, z) => ({ t: "d", v: new Date(iso.endsWith("Z") ? iso : iso + "Z"), z });
export const E = () => ({ t: "s", v: "" });

/** Fake ExportController mimicking Data Grid 2 (headers, chunked data, end/abort events). */
export function fakeController({ headers, rows, hasDatasource = true }) {
    return {
        async exportData(handler, options = {}) {
            if (!hasDatasource) return; // real controller logs an error and returns
            const limit = Math.max(options.limit || 10, 10);
            const listeners = {};
            const req = {
                status: "idle",
                on(ev, cb) {
                    (listeners[ev] ||= []).push(cb);
                },
                abort() {
                    this.status = "aborted";
                    (listeners.abort || []).forEach(f => f());
                    for (const k of Object.keys(listeners)) delete listeners[k];
                }
            };
            req.options = options;
            handler(req);
            req.status = "awaiting";
            if (options.withHeaders) (listeners.headers || []).forEach(f => f(headers));
            let offset = 0;
            while (req.status !== "aborted") {
                await Promise.resolve();
                await new Promise(r => setTimeout(r, 1));
                if (req.status === "aborted") break;
                const chunk = rows.slice(offset, offset + limit);
                (listeners.data || []).forEach(f => f(chunk));
                offset += limit;
                if (offset >= rows.length) {
                    req.status = "end";
                    (listeners.end || []).forEach(f => f());
                    break;
                }
            }
        }
    };
}

export function fakeWindow(controllers) {
    return { "com.mendix.widgets.web.datagrid.export": new Map(Object.entries(controllers)) };
}
