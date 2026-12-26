// Builds the browser demo into demo/dist. It runs without Mendix.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { rollup } from "rollup";
import { nodeResolve } from "@rollup/plugin-node-resolve";
import commonjs from "@rollup/plugin-commonjs";
import replace from "rollup-plugin-re";
import { transform } from "@swc/core";
import * as sass from "sass";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "demo", "dist");
mkdirSync(dist, { recursive: true });

/** Minimal TypeScript/JSX transform with the swc that ships with the widget tools. */
function swc() {
    return {
        name: "swc",
        async transform(code, id) {
            if (!/\.(ts|tsx)$/.test(id)) {
                return null;
            }
            const out = await transform(code, {
                filename: id,
                sourceMaps: false,
                jsc: {
                    parser: { syntax: "typescript", tsx: id.endsWith(".tsx") },
                    transform: { react: { runtime: "automatic" } },
                    target: "es2020"
                }
            });
            return { code: out.code, map: null };
        }
    };
}

const bundle = await rollup({
    input: join(root, "demo", "demo.tsx"),
    plugins: [
        replace({ patterns: [{ test: /process\.env\.NODE_ENV/g, replace: '"production"' }] }),
        nodeResolve({ extensions: [".js", ".jsx", ".ts", ".tsx"] }),
        commonjs(),
        swc()
    ],
    onwarn(w, warn) {
        if (w.code !== "MODULE_LEVEL_DIRECTIVE") {
            warn(w);
        }
    }
});
await bundle.write({ file: join(dist, "demo.js"), format: "iife", name: "RelatedListDemo" });
await bundle.close();

const css = sass.compile(join(root, "src", "ui", "RelatedList.scss")).css;
writeFileSync(join(dist, "widget.css"), css);
console.log("Demo built: demo/dist/demo.js, demo/dist/widget.css");
