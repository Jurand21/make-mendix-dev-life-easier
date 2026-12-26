// Small local web server for the demo. Set PORT to use another port.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT) || 5180;
const types = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".map": "application/json"
};

createServer(async (req, res) => {
    try {
        const url = new URL(req.url ?? "/", "http://localhost");
        let rel = decodeURIComponent(url.pathname);
        if (rel.endsWith("/")) {
            rel += "index.html";
        }
        const file = normalize(join(root, rel));
        // Never serve files outside the demo folder.
        if (file !== root && !file.startsWith(root + sep)) {
            res.writeHead(403).end("Forbidden");
            return;
        }
        const data = await readFile(file);
        res.writeHead(200, { "Content-Type": types[extname(file)] ?? "application/octet-stream" }).end(data);
    } catch {
        res.writeHead(404).end("Not found");
    }
}).listen(port, () => console.log(`Demo on http://localhost:${port}`));
